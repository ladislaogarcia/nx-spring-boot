import {
  describeConfig,
  isLiveExecutionAllowed,
  loadConfig,
  validateConfig,
} from './jira-confluence';

/**
 * Drives the snapshot API through `process.env`: each test controls exactly
 * the variables it needs and the environment is restored afterwards.
 */
describe('jira-confluence config', () => {
  const ENV_KEYS = [
    'JIRA_BASE_URL',
    'JIRA_EMAIL',
    'JIRA_API_TOKEN',
    'JIRA_PROJECT_KEY',
    'JIRA_TARGET_STATUS',
    'JIRA_TRANSITION_ID',
    'CONFLUENCE_BASE_URL',
    'CONFLUENCE_API_TOKEN',
    'CONFLUENCE_EMAIL',
    'CONFLUENCE_SPACE_KEY',
    'CONFLUENCE_PARENT_PAGE_ID',
    'ATLASSIAN_BASE_URL',
    'ATLASSIAN_SPACE_KEY',
    'MCP_ATLASSIAN_USERNAME',
    'MCP_ATLASSIAN_TOKEN',
    'CI_JOB_TOKEN',
    'MCP_GITLAB_TOKEN',
    'CI_PROJECT_PATH',
    'DRY_RUN',
  ] as const;

  let savedEnv: Record<string, string | undefined>;

  beforeEach(() => {
    savedEnv = {};
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
  });

  it('defaults dry-run on and applies non-secret defaults', () => {
    const config = loadConfig();

    expect(config.dryRun).toBe(true);
    expect(config.jira.projectKey).toBe('NSB');
    expect(config.jira.targetStatus).toBe('Done');
    expect(config.confluence.spaceKey).toBe('nxspring');
    expect(config.jira.apiToken).toBeUndefined();
  });

  it('treats blank values as unset', () => {
    process.env.JIRA_API_TOKEN = '   ';

    const config = loadConfig();

    expect(config.jira.apiToken).toBeUndefined();
    expect(validateConfig(config, 'jira')).toContain('JIRA_API_TOKEN');
  });

  it('satisfies required vars through aliases on the snapshot', () => {
    process.env.ATLASSIAN_BASE_URL = 'https://example.atlassian.net';
    process.env.MCP_ATLASSIAN_USERNAME = 'svc@example.com';
    process.env.MCP_ATLASSIAN_TOKEN = 'the-token';

    const config = loadConfig();
    const missing = validateConfig(config, 'all');

    // One shared Atlassian service account satisfies both scopes.
    expect(missing).toEqual([]);
    // The confluence URL is derived by appending /wiki.
    expect(config.confluence.baseUrl).toBe('https://example.atlassian.net/wiki');
  });

  it('reports missing vars per scope from the snapshot', () => {
    const config = loadConfig();

    expect(validateConfig(config, 'jira')).toEqual(
      expect.arrayContaining(['JIRA_BASE_URL', 'JIRA_EMAIL', 'JIRA_API_TOKEN']),
    );
    expect(validateConfig(config, 'confluence')).toEqual(
      expect.arrayContaining(['CONFLUENCE_BASE_URL', 'CONFLUENCE_API_TOKEN', 'CONFLUENCE_EMAIL']),
    );
  });

  it('only allows live execution when dry-run is off and the scope is complete', () => {
    process.env.JIRA_BASE_URL = 'https://example.atlassian.net';
    process.env.JIRA_EMAIL = 'svc@example.com';
    process.env.JIRA_API_TOKEN = 'the-token';

    // Dry-run still on by default: never live.
    expect(isLiveExecutionAllowed(loadConfig(), 'jira')).toBe(false);

    process.env.DRY_RUN = 'false';
    expect(isLiveExecutionAllowed(loadConfig(), 'jira')).toBe(true);
    // The confluence scope is still incomplete.
    expect(isLiveExecutionAllowed(loadConfig(), 'confluence')).toBe(false);
  });

  it('redacts every secret in the description', () => {
    process.env.JIRA_BASE_URL = 'https://example.atlassian.net';
    process.env.JIRA_EMAIL = 'svc@example.com';
    process.env.JIRA_API_TOKEN = 'super-secret-token';
    process.env.CONFLUENCE_API_TOKEN = 'confluence-secret';
    process.env.CI_JOB_TOKEN = 'job-token-value';

    const description = describeConfig(loadConfig());
    const serialized = JSON.stringify(description);

    expect(serialized).not.toContain('super-secret-token');
    expect(serialized).not.toContain('confluence-secret');
    expect(serialized).not.toContain('job-token-value');
    expect(serialized).not.toContain('svc@example.com');
    expect(description.jiraApiTokenPresent).toBe(true);
    expect(description.confluenceApiTokenPresent).toBe(true);
    expect(description.gitlabJobTokenPresent).toBe(true);
    expect(description.jiraProjectKey).toBe('NSB');
  });
});
