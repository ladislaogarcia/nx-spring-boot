/**
 * Publishes the markdown specs under `openspec/` to Confluence as real pages.
 *
 * This is the live counterpart to `docs-publish-plan.ts`, which stays a
 * plan-only, no-network script. The plan script remains the single source of
 * truth for page identity: this script consumes its JSON stdout rather than
 * re-deriving capability or title, because two derivations of the same concept
 * are exactly how Confluence ends up with duplicate pages under two keys.
 *
 * Design rules:
 *  - Fail safe. `isLiveExecutionAllowed('confluence')` gates every mutation;
 *    dry-run prints the plan and touches nothing.
 *  - Idempotent. An existing page with the same title in the same space is
 *    updated at version+1 instead of created again, so running twice never
 *    duplicates.
 *  - stdout is pure JSON (the CI job tees it to an artifact); every
 *    human-readable message goes to stderr.
 *  - Missing credentials exit 0, so forks and unconfigured repositories never
 *    fail an unrelated CI run.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// Relative, matching how `jira-transition-plan.ts` imports `jira-workflow`.
// These scripts run under `tsx` with no tsconfig path mapping in scope, so the
// `@libs/*` alias would not resolve at runtime.
import {
  buildPagePayload,
  buildUpdatePayload,
  contentCollectionPath,
  contentItemPath,
  toConfluenceStorage,
} from '../../libs/confluence-publisher/src/index';
import {
  describeConfig,
  isLiveExecutionAllowed,
  loadConfig,
  validateConfig,
} from '../../config/jira-confluence';
import type { ConfigDescription } from '../../config/jira-confluence';

/** The plan script that owns capability and title derivation. */
const PLAN_SCRIPT = 'docs-publish-plan.ts';

/** A page as described by the plan script. */
interface PlannedPage {
  readonly capability: string;
  readonly path: string;
  readonly title: string;
  readonly sizeBytes: number;
}

interface Plan {
  readonly status: string;
  readonly pagesThatWouldBePublished: readonly PlannedPage[];
  readonly mode?: string;
  readonly error?: string;
}

/** What happened to one page during this run. */
type PageOutcome =
  | { readonly action: 'created' | 'updated'; readonly pageId: string; readonly version: number }
  | { readonly action: 'skipped'; readonly reason: string }
  | { readonly action: 'failed'; readonly reason: string };

interface PublishReport {
  readonly status: 'ok' | 'error';
  readonly dryRun: boolean;
  readonly spaceKey: string;
  readonly confluenceBaseUrl: string;
  readonly parentPageId: string;
  readonly mode: string;
  readonly config: ConfigDescription;
  readonly pages: {
    readonly capability: string;
    readonly path: string;
    readonly title: string;
    readonly outcome: PageOutcome;
  }[];
  readonly created: number;
  readonly updated: number;
  readonly skipped: number;
  readonly failed: number;
}

/** Narrowing guard for untrusted JSON values (the plan script's stdout). */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPlannedPage(value: unknown): value is PlannedPage {
  return (
    isRecord(value) &&
    typeof value.capability === 'string' &&
    typeof value.path === 'string' &&
    typeof value.title === 'string' &&
    typeof value.sizeBytes === 'number'
  );
}

type PlanMode = 'push' | 'manual';

function isPlanMode(value: unknown): value is PlanMode {
  return value === 'push' || value === 'manual';
}

/**
 * Runs the plan script and parses its JSON stdout.
 *
 * Reusing the script rather than reimplementing its git scoping keeps the
 * push/manual decision in exactly one place. A plan that could not be
 * determined is reported as an error and publishes nothing, mirroring the
 * fail-closed rule the plan script itself documents.
 */
function readPlan(): { ok: true; plan: Plan } | { ok: false; reason: string } {
  const tsxCli = join('node_modules', 'tsx', 'dist', 'cli.mjs');
  try {
    const stdout = execFileSync(process.execPath, [tsxCli, join('tools', 'scripts', PLAN_SCRIPT)], {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    });

    // The plan script prints a bare skip line (not JSON) when Confluence is not
    // configured at all. Treat that as "nothing to do" rather than a parse error.
    if (!stdout.trimStart().startsWith('{')) {
      return { ok: false, reason: `The plan script did not emit JSON: ${stdout.trim()}` };
    }

    const parsed: unknown = JSON.parse(stdout);
    if (!isRecord(parsed) || typeof parsed.status !== 'string') {
      return { ok: false, reason: 'The plan script emitted JSON without a status field.' };
    }
    if (parsed.status !== 'ok') {
      return {
        ok: false,
        reason: typeof parsed.error === 'string' ? parsed.error : 'The plan script reported a non-ok status.',
      };
    }
    if (!Array.isArray(parsed.pagesThatWouldBePublished) || !parsed.pagesThatWouldBePublished.every(isPlannedPage)) {
      return { ok: false, reason: 'The plan script emitted an ok status without a valid page list.' };
    }
    const plan: Plan = {
      status: 'ok',
      pagesThatWouldBePublished: parsed.pagesThatWouldBePublished,
      mode: isPlanMode(parsed.mode) ? parsed.mode : undefined,
    };
    return { ok: true, plan };
  } catch (error) {
    const detail = error instanceof Error ? error.message.split('\n')[0] : String(error);
    return { ok: false, reason: `Failed to run ${PLAN_SCRIPT}: ${detail}` };
  }
}

/** Minimal REST client. Kept inline so the library stays free of network code. */
class ConfluenceClient {
  private readonly base: string;
  private readonly authorization: string;

  constructor(baseUrl: string, email: string, apiToken: string) {
    this.base = baseUrl.replace(/\/+$/, '');
    // Atlassian Cloud basic auth is base64("<account-email>:<api-token>").
    // Using the token as the username with an empty password returns 401 —
    // verified against the live site, so this is not a theoretical detail.
    // Neither value ever appears in a log line.
    this.authorization = `Basic ${Buffer.from(`${email}:${apiToken}`).toString('base64')}`;
  }

  async request(
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    body?: unknown,
  ): Promise<{ status: number; json: unknown }> {
    const response = await fetch(`${this.base}${path}`, {
      method,
      headers: {
        Authorization: this.authorization,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

    const text = await response.text();
    let json: unknown = text;
    try {
      json = text.length > 0 ? JSON.parse(text) : null;
    } catch {
      // A non-JSON error body is preserved verbatim: the Confluence validation
      // message is the only thing that explains a 400, so it must not be lost.
    }
    return { status: response.status, json };
  }

  /**
   * Finds an existing page by space and title.
   *
   * Title lookup rather than a stored id is what makes the publisher
   * idempotent across runs: nothing records the mapping between a spec file and
   * a Confluence page id, so the title is the only stable key available.
   */
  async findPage(spaceKey: string, title: string): Promise<{ id: string; version: number } | undefined> {
    const query = new URLSearchParams({ spaceKey, title, expand: 'version', limit: '1' });
    const { status, json } = await this.request('GET', `${contentCollectionPath()}?${query.toString()}`);

    if (status !== 200) {
      throw new Error(`Confluence page lookup failed with HTTP ${status}.`);
    }

    const results = (json as { results?: unknown })?.results;
    if (!Array.isArray(results) || results.length === 0) return undefined;

    const first = results[0] as { id?: unknown; version?: { number?: unknown } };
    const id = typeof first.id === 'string' ? first.id : undefined;
    const version = typeof first.version?.number === 'number' ? first.version.number : undefined;
    if (id === undefined || version === undefined) return undefined;

    return { id, version };
  }

  async createPage(payload: unknown): Promise<{ id: string; version: number }> {
    const { status, json } = await this.request('POST', contentCollectionPath(), payload);
    if (status !== 200 && status !== 201) {
      throw new Error(describeFailure('create', status, json));
    }
    const created = json as { id?: unknown; version?: { number?: unknown } };
    if (typeof created.id !== 'string' || created.id === '') {
      throw new Error('Confluence create response did not include a page id');
    }
    return {
      id: created.id,
      version: typeof created.version?.number === 'number' ? created.version.number : 1,
    };
  }

  async updatePage(pageId: string, payload: unknown): Promise<{ id: string; version: number }> {
    const { status, json } = await this.request('PUT', contentItemPath(pageId), payload);
    if (status !== 200 && status !== 201) {
      throw new Error(describeFailure('update', status, json));
    }
    const updated = json as { id?: unknown; version?: { number?: unknown } };
    if (typeof updated.id !== 'string' || updated.id === '') {
      throw new Error('Confluence update response did not include a page id');
    }
    return {
      id: updated.id,
      version: typeof updated.version?.number === 'number' ? updated.version.number : 0,
    };
  }
}

/**
 * Turns a Confluence error response into an actionable message.
 *
 * The `com.atlassian.confluence.api.service.exceptions.BadRequestException`
 * text is deliberately included verbatim: it names the offending field, which
 * is the difference between a five-minute fix and a guess.
 */
function describeFailure(operation: string, status: number, json: unknown): string {
  const body = typeof json === 'string' ? json : JSON.stringify(json);
  return `Confluence ${operation} failed with HTTP ${status}: ${body}`;
}

async function main(): Promise<void> {
  const config = loadConfig();

  // Missing credentials: a clear skip and a zero exit, never a failure.
  const missing = validateConfig(config, 'confluence');
  if (config.confluence.baseUrl === undefined || missing.length > 0) {
    console.error(
      `SKIPPING docs publish: missing configuration (${(missing.length > 0 ? missing : ['CONFLUENCE_BASE_URL']).join(', ')}).`,
    );
    print({
      status: 'skipped',
      reason: 'Confluence credentials are not configured.',
      missing,
      dryRun: config.dryRun,
      pages: [],
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
    });
    return;
  }

  const baseUrl = config.confluence.baseUrl;
  const spaceKey = config.confluence.spaceKey;
  const parentPageId = config.confluence.parentPageId;

  const planResult = readPlan();
  if (!planResult.ok) {
    // Fail closed: an indeterminate plan publishes nothing.
    console.error(`SKIPPING docs publish: ${planResult.reason}`);
    print({
      status: 'error',
      reason: planResult.reason,
      dryRun: config.dryRun,
      spaceKey,
      confluenceBaseUrl: baseUrl,
      pages: [],
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
    });
    return;
  }

  const pages = planResult.plan.pagesThatWouldBePublished;

  if (!isLiveExecutionAllowed(config, 'confluence')) {
    // Dry run: report exactly what would happen and mutate nothing.
    console.error(
      `DRY RUN: ${pages.length} page(s) would be published to space "${spaceKey}". No Confluence REST call was made.`,
    );
    print({
      status: 'ok',
      dryRun: true,
      spaceKey,
      confluenceBaseUrl: baseUrl,
      parentPageId: parentPageId ?? '(space root)',
      mode: planResult.plan.mode ?? 'unknown',
      config: describeConfig(config),
      pages: pages.map((page) => ({
        capability: page.capability,
        path: page.path,
        title: page.title,
        outcome: { action: 'skipped', reason: 'dry run' } as PageOutcome,
      })),
      created: 0,
      updated: 0,
      skipped: pages.length,
      failed: 0,
    });
    return;
  }

  const token = config.confluence.apiToken;
  if (token === undefined) {
    // validateConfig already guarantees this; the branch keeps the client
    // constructor honest without a non-null assertion.
    console.error('SKIPPING docs publish: CONFLUENCE_API_TOKEN is not configured.');
    print({
      status: 'skipped',
      reason: 'Confluence API token is not configured.',
      dryRun: false,
      pages: [],
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
    });
    return;
  }

  const client = new ConfluenceClient(baseUrl, config.confluence.email ?? '', token);
  const results: PublishReport['pages'] = [];
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;

  for (const page of pages) {
    const entry = { capability: page.capability, path: page.path, title: page.title };
    try {
      const markdown = readFileSync(page.path, 'utf8');
      const storageValue = toConfluenceStorage(markdown);
      const existing = await client.findPage(spaceKey, page.title);

      if (existing === undefined) {
        const payload = buildPagePayload({
          title: page.title,
          spaceKey,
          storageValue,
          ...(parentPageId === undefined ? {} : { parentPageId }),
        });
        const result = await client.createPage(payload);
        created += 1;
        results.push({
          ...entry,
          outcome: { action: 'created', pageId: result.id, version: result.version },
        });
        console.error(`CREATED "${page.title}" (id ${result.id}) in space ${spaceKey}.`);
      } else {
        const payload = buildUpdatePayload(
          {
            title: page.title,
            spaceKey,
            storageValue,
            currentVersion: existing.version,
            ...(parentPageId === undefined ? {} : { parentPageId }),
          },
          existing.id,
        );
        const result = await client.updatePage(existing.id, payload);
        updated += 1;
        results.push({
          ...entry,
          outcome: { action: 'updated', pageId: result.id, version: result.version },
        });
        console.error(`UPDATED "${page.title}" (id ${result.id}) to version ${result.version}.`);
      }
    } catch (error) {
      failed += 1;
      const reason = error instanceof Error ? error.message : String(error);
      results.push({ ...entry, outcome: { action: 'failed', reason } });
      console.error(`FAILED "${page.title}": ${reason}`);
    }
  }

  print({
    status: failed > 0 ? 'error' : 'ok',
    dryRun: false,
    spaceKey,
    confluenceBaseUrl: baseUrl,
    parentPageId: parentPageId ?? '(space root)',
    mode: planResult.plan.mode ?? 'unknown',
    config: describeConfig(config),
    pages: results,
    created,
    updated,
    skipped,
    failed,
  });
}

/**
 * Writes the machine-readable report to stdout.
 *
 * stdout is reserved for JSON because the CI job pipes it into an artifact;
 * GitLab's variable masking does not apply to artifact contents, so nothing
 * secret may appear here. `describeConfig()` reduces every secret to a boolean.
 */
function print(report: unknown): void {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

main().catch((error: unknown) => {
  console.error(`docs publish failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
