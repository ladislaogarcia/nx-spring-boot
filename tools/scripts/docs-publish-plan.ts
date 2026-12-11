/**
 * Enumerates the markdown spec files that changed and prints the Confluence
 * page hierarchy they WOULD produce. It never calls the Confluence REST API —
 * the actual publish/create/update path is deferred to the docs-publishing
 * follow-up tasks that need live credentials and reviewed storage-format
 * conversion (markdown -> Confluence storage format).
 *
 * Design rules:
 *  - Plan-only. No network, no Confluence credentials are ever used.
 *  - Fail closed. An indeterminate git diff is reported as an error/skip; it is
 *    NEVER reinterpreted as "manual trigger", which would widen the plan from
 *    "the files this commit touched" to "every spec in the repository".
 *  - One source of truth for page identity. `capability` (the Confluence page
 *    key) and `title` are derived by helpers shared by BOTH the push path
 *    (`toSpecDoc`) and the manual path (`allSpecDocs`), so the two can never
 *    disagree and fork Confluence into duplicate pages.
 *
 * Manual vs push: `CI_PIPELINE_SOURCE` is injected by GitLab CI and is `web`
 * for a manual pipeline run (`Run pipeline` in the UI, or the pipelines API),
 * `push` for a branch push, and `merge_request_event` for an MR pipeline. It is
 * absent locally, so a bare local invocation is treated as a push — the
 * narrower, safer plan.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { loadConfig } from '../../config/jira-confluence';

export interface SpecDoc {
  readonly capability: string;
  readonly path: string;
  readonly title: string;
  readonly sizeBytes: number;
}

/**
 * Outcome of asking git which files changed.
 *
 * The distinction matters: "git said nothing changed" (ok, empty) and "git
 * failed / history is insufficient" (not ok) produce completely different
 * plans, and conflating them is what made this script fail open.
 */
type GitDiffResult =
  | { readonly ok: true; readonly files: string[] }
  | { readonly ok: false; readonly reason: string };

// Only markdown under `openspec/[**/]specs/` is a spec page; anything under
// docs/ is a documentation page. The middle segment is optional because the
// real tree has BOTH `openspec/specs/<cap>/spec.md` (no middle segment) and
// `openspec/changes/<change>/specs/<cap>/spec.md`.
const SPEC_PATH_PATTERN = /^openspec\/(?:.*\/)?specs\/.*\.md$/;
const DOCS_PATH_PATTERN = /^docs\/.*\.md$/;

/** Capability used for plain `docs/**` pages, which have no spec directory. */
const DOCS_CAPABILITY = 'docs';

/**
 * True when the run was explicitly triggered by hand (`Run pipeline` in the
 * GitLab UI or a pipelines API call), which GitLab reports as
 * `CI_PIPELINE_SOURCE=web`.
 *
 * Anything else — `push`, `merge_request_event`, `schedule`, `trigger`, `api`,
 * or absent outside CI — takes the changed-files path. Defaulting unknown
 * sources to "manual" would widen the plan to every spec in the repository.
 */
function isManualTrigger(): boolean {
  return process.env.CI_PIPELINE_SOURCE === 'web';
}

/**
 * Lists the files changed by the last commit.
 *
 * Never collapses a git failure into an empty list: callers must be able to
 * tell "nothing changed" apart from "we could not tell".
 */
function gitChangedFiles(): GitDiffResult {
  try {
    const out = execFileSync('git', ['diff', '--name-only', 'HEAD~1', 'HEAD'], {
      encoding: 'utf8',
    });
    return {
      ok: true,
      files: out
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message.split('\n')[0] : String(error);
    return {
      ok: false,
      reason:
        `git diff HEAD~1 HEAD failed, so the changed-file set is unknown: ${detail}. ` +
        'Usually this means a shallow/insufficient clone (GitLab CI checks out ' +
        'with `GIT_DEPTH`, so it defaults to a shallow history) or a ' +
        'single-commit history. Refusing to guess: falling back to a ' +
        'manual-style plan would publish EVERY spec in the repository.',
    };
  }
}

/**
 * The capability (Confluence page key) a markdown file belongs to.
 *
 * Handles both real layouts, using the segment that directly precedes the
 * spec file:
 *   openspec/specs/<capability>/spec.md
 *   openspec/changes/<change>/specs/<capability>/spec.md
 *
 * Any other markdown under docs/ maps to a single `docs` capability. Never
 * returns a path, so a capability can never be mistaken for a page path.
 */
export function deriveCapability(file: string): string {
  const segments = file.replace(/\\/g, '/').split('/');
  const specsIndex = segments.lastIndexOf('specs');
  if (specsIndex !== -1 && specsIndex + 1 < segments.length - 1) {
    return segments[specsIndex + 1];
  }
  return DOCS_CAPABILITY;
}

/**
 * The page title: the first markdown H1, falling back to the filename.
 *
 * `spec.md` alone carries no information, so a spec without a heading falls
 * back to its capability rather than to a page called "spec".
 */
export function deriveTitle(file: string, capability: string): string {
  try {
    const contents = readFileSync(file, 'utf8');
    const heading = contents.split('\n').find((line) => line.startsWith('# '));
    if (heading !== undefined) {
      const text = heading.replace(/^#\s+/, '').trim();
      if (text.length > 0) return text;
    }
  } catch {
    // Unreadable file: fall through to the filename. allSpecDocs/toSpecDoc
    // already check existence, and statSync below will surface a real problem.
  }
  const name = basename(file).replace(/\.md$/, '');
  return name === 'spec' ? capability : name;
}

/** Builds the page descriptor for a single markdown file. */
export function toSpecDoc(file: string): SpecDoc | undefined {
  if (!existsSync(file)) return undefined;
  const capability = deriveCapability(file);
  return {
    capability,
    path: file.replace(/\\/g, '/'),
    title: deriveTitle(file, capability),
    sizeBytes: statSync(file).size,
  };
}

/**
 * Returns every spec document for the manual-trigger case: the canonical
 * specs under `openspec/specs/` plus the specs of changes that are still
 * active under `openspec/changes/<change>/specs/` (archived changes are
 * excluded — they are history, not pages to publish).
 *
 * This mirrors the push path, whose `SPEC_PATH_PATTERN` already matches both
 * layouts; enumerating only `openspec/specs/` here meant a manual run
 * silently skipped every in-flight change spec.
 */
export function allSpecDocs(root = 'openspec'): SpecDoc[] {
  const results: SpecDoc[] = [];

  const specRoot = join(root, 'specs');
  if (existsSync(specRoot)) {
    for (const capability of readdirSafe(specRoot)) {
      // Delegates to toSpecDoc so the manual and push paths cannot diverge.
      const doc = toSpecDoc(join(specRoot, capability, 'spec.md'));
      if (doc !== undefined) results.push(doc);
    }
  }

  const changesRoot = join(root, 'changes');
  if (existsSync(changesRoot)) {
    for (const change of readdirSafe(changesRoot)) {
      if (change === 'archive') continue;
      const changeSpecsRoot = join(changesRoot, change, 'specs');
      if (!existsSync(changeSpecsRoot)) continue;
      for (const capability of readdirSafe(changeSpecsRoot)) {
        const doc = toSpecDoc(join(changeSpecsRoot, capability, 'spec.md'));
        if (doc !== undefined) results.push(doc);
      }
    }
  }

  return results;
}

/**
 * Lists sub-directories, tolerating only a missing directory (ENOENT).
 *
 * Any other failure is a real problem and must propagate: swallowing it here
 * would make an unreadable specs/ tree look like an empty one.
 */
function readdirSafe(dir: string): string[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    if (isEnoent(error)) return [];
    throw error;
  }
}

function isEnoent(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as NodeJS.ErrnoException).code === 'ENOENT'
  );
}

function isDefined<T>(value: T | undefined): value is T {
  return value !== undefined;
}

function main(): void {
  const config = loadConfig();

  if (config.confluence.baseUrl === undefined) {
    console.log('SKIPPING docs publish: CONFLUENCE_BASE_URL is not configured.');
    return;
  }

  const manual = isManualTrigger();
  const parent = config.confluence.parentPageId ?? '(space root)';
  const base = {
    dryRun: config.dryRun,
    confluenceBaseUrl: config.confluence.baseUrl,
    spaceKey: config.confluence.spaceKey,
    parentPageId: parent,
    pipelineSource: process.env.CI_PIPELINE_SOURCE ?? '(local — not GitLab CI)',
    note:
      'DRY-RUN plan only — no Confluence REST call was made. Publishing and markdown->storage conversion are deferred to the docs-publishing follow-up tasks.',
  };

  // A manual run never needs git: it publishes the full set by definition.
  if (manual) {
    const docs = allSpecDocs();
    print({
      ...base,
      status: 'ok',
      mode: 'manual-trigger (all specs)',
      changedFileCount: 0,
      matchingSpecFileCount: docs.length,
      pagesThatWouldBePublished: docs,
    });
    return;
  }

  const changed = gitChangedFiles();
  if (!changed.ok) {
    // Fail closed: report the problem, plan nothing. Exit stays 0 so the
    // CI job is not marked failed by an unconfigured/local run.
    print({
      ...base,
      status: 'error',
      mode: 'push (skipped — changed files unknown)',
      error: changed.reason,
      changedFileCount: 0,
      matchingSpecFileCount: 0,
      pagesThatWouldBePublished: [],
    });
    return;
  }

  const relevant = changed.files.filter(
    (file) => SPEC_PATH_PATTERN.test(file) || DOCS_PATH_PATTERN.test(file),
  );
  print({
    ...base,
    status: 'ok',
    mode: 'push (changed specs only)',
    changedFileCount: changed.files.length,
    matchingSpecFileCount: relevant.length,
    pagesThatWouldBePublished: relevant.map(toSpecDoc).filter(isDefined),
  });
}

function print(plan: unknown): void {
  console.log(JSON.stringify(plan, null, 2));
}

/**
 * True only when this file is the program entry point (as opposed to being
 * imported by `docs-publish-plan.spec.ts`). The helpers above are exported
 * for testing; the embedded `--self-check` mode that used to live here is
 * covered by that spec instead, keeping production code free of test logic.
 *
 * The entry point is matched by script name rather than by comparing
 * `import.meta.url`, so the module also compiles when ts-jest loads it as
 * CommonJS for the spec (`import.meta` is illegal there).
 */
function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  const scriptName = entry.replace(/\\/g, '/').split('/').pop();
  return scriptName === 'docs-publish-plan.ts' || scriptName === 'docs-publish-plan.js';
}

if (isDirectRun()) {
  main();
}