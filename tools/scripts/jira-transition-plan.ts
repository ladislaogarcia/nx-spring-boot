/**
 * Plan-only runner for the JIRA transition CI job.
 *
 * Reads the merge request payload from stdin (the GitLab CI job writes it with
 * `tools/scripts/mr-payload.jq`), extracts JIRA keys and prints the transition
 * plan as JSON. It NEVER performs a JIRA REST mutation: the transition POST
 * is intentionally deferred to the follow-up tasks (2.10 / 4.4) which require
 * live credentials and a reviewed end-to-end path.
 *
 * Invoked with `npx tsx` because the workspace lib is TypeScript source with
 * extensionless imports, which plain `node` cannot resolve.
 */
import { extractJiraKeys } from '../../libs/jira-workflow/src/index';
import { resolveTransition } from '../../libs/jira-workflow/src/lib/transition';
import {
  describeConfig,
  isLiveExecutionAllowed,
  loadConfig,
  validateConfig,
} from '../../config/jira-confluence';

/**
 * stdout is piped into `jira-plan.json` and published as a CI job artifact,
 * so it must stay pure JSON. Everything human-readable goes to stderr;
 * `console.log` here would corrupt the artifact for any consumer that calls
 * `JSON.parse` on it.
 */
function note(message: string): void {
  console.error(message);
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function main(): Promise<void> {
  const config = loadConfig();
  const missing = validateConfig(config, 'jira');

  // The payload arrives from the GitLab merge request API / webhook, whose shape
  // this script does not control. A malformed payload must not turn into a red
  // CI run: emit a valid skip document and exit 0, matching the fail-safe
  // contract documented in `config/jira-confluence.ts`.
  let mr: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse((await readStdin()) || '{}');
    if (!isRecord(parsed)) {
      throw new Error('merge request payload is not a JSON object');
    }
    mr = parsed;
  } catch {
    console.log(
      JSON.stringify(
        {
          skipped: true,
          reason: 'malformed merge request payload; nothing to plan',
          missingRequiredEnvVars: missing,
        },
        null,
        2,
      ),
    );
    note('SKIPPING JIRA transition — could not parse the merge request payload.');
    return;
  }

  const title = typeof mr.title === 'string' ? mr.title : '';
  // GitLab names the merge request body `description`; `tools/scripts/mr-payload.jq`
  // is what guarantees that key is present on stdin.
  const description = typeof mr.description === 'string' ? mr.description : '';

  const keys = extractJiraKeys({
    title,
    body: description,
    // A single merge request object carries no commit list. The manual
    // pipeline run path fetches commits via the GitLab API; until that lands,
    // the commit-message source of the spec is exercised only in unit tests.
    commitMessages: Array.isArray(mr.commits)
      ? mr.commits.filter((c): c is string => typeof c === 'string')
      : [],
  });

  // No live calls yet, so the "available transitions" list is unknown. Passing an
  // empty list makes resolveTransition produce a `fallback` plan, which is the
  // honest answer until tasks 2.10/4.4 wire up the real transitions lookup.
  const plan = resolveTransition({
    currentStatus: 'Unknown (not fetched)',
    availableTransitions: [],
    targetStatus: config.jira.targetStatus,
  });

  const report = {
    mr: {
      // `iid`, not `id`: GitLab's global `id` is an instance-wide sequence the
      // user never sees, so reporting it as "the number" would be wrong.
      iid: mr.iid,
      title,
      merged: mr.merged,
      targetBranch: typeof mr.target_branch === 'string' ? mr.target_branch : undefined,
      url: typeof mr.web_url === 'string' ? mr.web_url : undefined,
    },
    extractedJiraKeys: keys,
    plannedAction: plan,
    missingRequiredEnvVars: missing,
    liveExecutionAllowed: isLiveExecutionAllowed(config, 'jira'),
    config: describeConfig(config),
    note:
      'DRY-RUN plan only — no JIRA REST call was made. Transition POST is deferred to OpenSpec tasks 2.10 / 4.4.',
  };

  console.log(JSON.stringify(report, null, 2));

  if (keys.length === 0) {
    note(
      'No JIRA keys found. Add a "Related JIRA Issues" entry to the merge request description or reference one in the title.',
    );
  }

  if (missing.length > 0) {
    // Forks and unconfigured projects legitimately lack protected variables:
    // skip loudly but exit 0 so we never fail an unrelated CI run over this.
    note(`SKIPPING JIRA transition — missing required config: ${missing.join(', ')}`);
  } else {
    note(
      'Config complete. Still no mutation performed: this step is plan-only by design (tasks 2.10 / 4.4).',
    );
  }
}

main().catch((error: unknown) => {
  // JSON.parse embeds a snippet of the offending input in its message, which is
  // attacker-controlled merge request content — keep the log short and
  // unambiguous.
  const message = error instanceof Error ? error.message.slice(0, 200) : 'unknown error';
  console.error(`jira-plan failed: ${message}`);
  process.exitCode = 1;
});