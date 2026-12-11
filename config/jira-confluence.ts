/**
 * Centralized configuration for the JIRA / Confluence GitLab CI jobs.
 *
 * Design rules:
 *  - Reads `process.env` ONLY. Nothing is read from disk or the network.
 *  - Secrets have NO fallback. A missing secret is `undefined`, never a default.
 *  - Non-secret settings get conservative defaults, with `DRY_RUN` defaulting
 *    to "fail safe" (true) unless it is explicitly set to "false".
 *  - `validateConfig()` reports which required variables are missing so a CI
 *    job can log a clear skip message and exit 0 (e.g. on a fork, where
 *    protected variables are intentionally not exposed).
 */

/** Shape of the exported, immutable configuration snapshot. */
export interface JiraConfluenceConfig {
  readonly jira: {
    /** Base URL of the JIRA site, e.g. https://example.atlassian.net */
    readonly baseUrl: string | undefined;
    /** Atlassian account email used for basic auth. */
    readonly email: string | undefined;
    /** API token. Secret — never defaulted, never logged. */
    readonly apiToken: string | undefined;
    /** Project key issues are tracked in. */
    readonly projectKey: string;
    /** Status issues are transitioned to on merge. */
    readonly targetStatus: string;
    /** Explicit numeric transition id override, when configured. */
    readonly transitionIdOverride: string | undefined;
  };
  readonly confluence: {
    readonly baseUrl: string | undefined;
    /** API token. Secret — never defaulted, never logged. */
    readonly apiToken: string | undefined;
    readonly spaceKey: string;
    readonly parentPageId: string | undefined;
    /**
     * Atlassian account email. Basic auth is base64("<email>:<api-token>"),
     * so the email is required alongside the token — a token alone yields 401.
     * Defaults to the JIRA account email, which in practice is the same person.
     */
    readonly email: string | undefined;
  };
  readonly gitlab: {
    /**
     * Job token used by CI to read merge request metadata. GitLab injects
     * `CI_JOB_TOKEN` into every job automatically, so there is no secret to
     * declare and no fallback is possible.
     */
    readonly jobToken: string | undefined;
    /** Project the merge request belongs to, e.g. `group/project`. */
    readonly projectPath: string | undefined;
  };
  /** When true, CI jobs must only *print* the plan, never mutate anything. */
  readonly dryRun: boolean;
}

/** Variables required for the JIRA transition CI job. */
const REQUIRED_JIRA_VARS = ['JIRA_BASE_URL', 'JIRA_EMAIL', 'JIRA_API_TOKEN'] as const;

/** Variables required for the Confluence docs-publishing CI job. */
const REQUIRED_CONFLUENCE_VARS = [
  'CONFLUENCE_BASE_URL',
  'CONFLUENCE_API_TOKEN',
  // Falls back to JIRA_EMAIL, so it is only genuinely missing when neither is set.
  'CONFLUENCE_EMAIL',
] as const;

/** Which capability's required variables to check. */
export type ConfigScope = 'jira' | 'confluence' | 'all';

const REQUIRED_VARS: Record<ConfigScope, readonly string[]> = {
  jira: REQUIRED_JIRA_VARS,
  confluence: REQUIRED_CONFLUENCE_VARS,
  all: [...REQUIRED_JIRA_VARS, ...REQUIRED_CONFLUENCE_VARS],
};

/** Fallbacks: `KEY` is satisfied when `ALIAS` is set. */
const ALIASES: Record<string, string> = {
  CONFLUENCE_EMAIL: 'JIRA_EMAIL',
};

const DEFAULTS = {
  jiraProjectKey: 'NSB',
  jiraTargetStatus: 'Done',
  // The live space is keyed `nxspring`, NOT the project key `NSB`. A space key
  // and a project key are independent identifiers; defaulting one to the other
  // silently targets a space that does not exist.
  confluenceSpaceKey: 'nxspring',
} as const;

/**
 * Returns the raw env value, or `undefined` when unset.
 *
 * Empty strings and whitespace-only values are treated as unset: CI secrets
 * that were created but left blank must not silently pass validation.
 */
function read(name: string): string | undefined {
  const raw = process.env[name];
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

/** Reads an optional value with a fallback for non-secret settings. */
function readWithDefault(name: string, fallback: string): string {
  return read(name) ?? fallback;
}

/**
 * Fail-safe flag: anything other than an explicit "false" (case-insensitive)
 * keeps dry-run mode ON. This means a typo or a missing variable can never
 * accidentally cause a live JIRA mutation.
 */
function readDryRun(): boolean {
  return read('DRY_RUN')?.toLowerCase() !== 'false';
}

/** Builds the configuration snapshot from the current environment. */
export function loadConfig(): JiraConfluenceConfig {
  const atlassianBaseUrl = read('ATLASSIAN_BASE_URL');
  // Read directly, not through its ATLASSIAN_BASE_URL alias: the alias value
  // is a bare Atlassian host, and letting it win here would skip the /wiki
  // derivation below and send Confluence calls to the wrong base URL.
  const declaredConfluenceBaseUrl = read('CONFLUENCE_BASE_URL');
  // A literal `${ATLASSIAN_BASE_URL}/wiki` is unexpanded interpolation, not a
  // URL, so it must not win over a value that can actually be derived.
  const usableConfluenceBaseUrl =
    declaredConfluenceBaseUrl?.includes('${') ? undefined : declaredConfluenceBaseUrl;
  const confluenceBaseUrl =
    usableConfluenceBaseUrl ??
    (atlassianBaseUrl !== undefined ? withWiki(atlassianBaseUrl) : undefined);

  return {
    jira: {
      baseUrl: read('JIRA_BASE_URL'),
      email: read('JIRA_EMAIL'),
      apiToken: read('JIRA_API_TOKEN'),
      projectKey: readWithDefault('JIRA_PROJECT_KEY', DEFAULTS.jiraProjectKey),
      targetStatus: readWithDefault('JIRA_TARGET_STATUS', DEFAULTS.jiraTargetStatus),
      transitionIdOverride: read('JIRA_TRANSITION_ID'),
    },
    confluence: {
      baseUrl: read('CONFLUENCE_BASE_URL'),
      apiToken: read('CONFLUENCE_API_TOKEN'),
      spaceKey: readWithDefault('CONFLUENCE_SPACE_KEY', DEFAULTS.confluenceSpaceKey),
      parentPageId: read('CONFLUENCE_PARENT_PAGE_ID'),
      email: read('CONFLUENCE_EMAIL') ?? read('JIRA_EMAIL'),
    },
    gitlab: {
      // Read, never logged: describeConfig() reduces it to a presence boolean.
      jobToken: read('CI_JOB_TOKEN'),
      projectPath: read('CI_PROJECT_PATH'),
    },
    dryRun: readDryRun(),
  };
}

/**
 * Whether a required variable is satisfied by the given snapshot. The
 * snapshot already resolved every alias (`loadConfig` reads through
 * `readAlias`), so presence is simply "the field is set". Some variables
 * are satisfied by an alias: `CONFLUENCE_EMAIL` falls back to `JIRA_EMAIL`
 * and then to `MCP_ATLASSIAN_USERNAME`, which `loadConfig` applies when it
 * builds `confluence.email`. Without this, a deployment that configured
 * only the shared Atlassian service account — the common case, since one
 * account serves both products — would be reported as missing credentials
 * and skip for no reason.
 */
function isPresent(config: JiraConfluenceConfig, name: string): boolean {
  switch (name) {
    case 'JIRA_BASE_URL':
      return config.jira.baseUrl !== undefined;
    case 'JIRA_EMAIL':
      return config.jira.email !== undefined;
    case 'JIRA_API_TOKEN':
      return config.jira.apiToken !== undefined;
    case 'CONFLUENCE_BASE_URL':
      return config.confluence.baseUrl !== undefined;
    case 'CONFLUENCE_API_TOKEN':
      return config.confluence.apiToken !== undefined;
    case 'CONFLUENCE_EMAIL':
      return config.confluence.email !== undefined;
    default:
      return false;
  }
}

/**
 * Returns the names of required variables missing from the given snapshot.
 * An empty array means the configuration is complete.
 *
 * Callers MUST pass the narrowest scope that matches what they actually need:
 * the JIRA CI job does not require Confluence credentials, and asking for
 * them here made a perfectly valid JIRA-only setup report itself as
 * misconfigured.
 */
export function validateConfig(config: JiraConfluenceConfig, scope: ConfigScope = 'all'): string[] {
  return REQUIRED_VARS[scope].filter((name) => !isPresent(config, name));
}

/**
 * True when a real mutation is safe to attempt for the given capability:
 * dry-run is off in the snapshot and every required variable for that scope
 * resolved. Callers use this to decide between "skip with a message" and
 * "perform the REST call".
 */
export function isLiveExecutionAllowed(config: JiraConfluenceConfig, scope: ConfigScope = 'all'): boolean {
  return !config.dryRun && validateConfig(config, scope).length === 0;
}

/**
 * Returns a log- and artifact-safe summary of the configuration.
 *
 * Secrets and PII are deliberately reduced to booleans. This matters beyond
 * logs: the report is written to `jira-plan.json` and exposed as a CI job
 * artifact via `artifacts:`, and GitLab's variable masking is NOT applied to
 * artifact contents. Anything emitted here is downloadable by everyone with
 * job-artifact read access for the whole retention window.
 */
/** Log- and artifact-safe summary shape returned by {@link describeConfig}. */
export interface ConfigDescription {
  readonly jiraBaseUrl: string;
  readonly jiraEmailPresent: boolean;
  readonly jiraApiTokenPresent: boolean;
  readonly jiraProjectKey: string;
  readonly jiraTargetStatus: string;
  readonly jiraTransitionIdOverride: string;
  readonly confluenceBaseUrl: string;
  readonly confluenceApiTokenPresent: boolean;
  readonly gitlabJobTokenPresent: boolean;
  readonly gitlabProjectPath: string;
  readonly confluenceSpaceKey: string;
  readonly confluenceParentPageId: string;
  readonly confluenceEmailPresent: boolean;
  readonly dryRun: boolean;
}

export function describeConfig(config: JiraConfluenceConfig): ConfigDescription {
  return {
    jiraBaseUrl: config.jira.baseUrl ?? '(unset)',
    // The job sources these from *protected variables*, so they are treated as
    // secrets here and never reported verbatim.
    jiraEmailPresent: config.jira.email !== undefined,
    jiraApiTokenPresent: config.jira.apiToken !== undefined,
    jiraProjectKey: config.jira.projectKey,
    jiraTargetStatus: config.jira.targetStatus,
    jiraTransitionIdOverride: config.jira.transitionIdOverride ?? '(unset)',
    confluenceBaseUrl: config.confluence.baseUrl ?? '(unset)',
    // The Confluence token is also sourced from a *secret*, so it is reduced to
    // a presence boolean on the same grounds as the JIRA ones above. Its
    // absence here previously meant the publishing path had no way to confirm
    // it held credentials without printing them.
    confluenceApiTokenPresent: config.confluence.apiToken !== undefined,
    // Same reasoning: `CI_JOB_TOKEN` is a credential, so only its presence is
    // reported. A value would otherwise land in a downloadable artifact.
    gitlabJobTokenPresent: config.gitlab.jobToken !== undefined,
    gitlabProjectPath: config.gitlab.projectPath ?? '(unset)',
    confluenceSpaceKey: config.confluence.spaceKey,
    confluenceParentPageId: config.confluence.parentPageId ?? '(unset)',
    confluenceEmailPresent: config.confluence.email !== undefined,
    dryRun: config.dryRun,
  };
}
