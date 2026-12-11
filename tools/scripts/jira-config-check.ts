/**
 * Prints a redacted view of the resolved JIRA/Confluence configuration and
 * lists any missing required variables. Exits 0 regardless so that a project
 * without configured protected variables (e.g. a fork) does not fail CI — the
 * job simply logs why it is skipping.
 */
import { describeConfig, loadConfig, validateConfig } from '../../config/jira-confluence';

// Scoped to 'jira': this script guards the jira-transition CI job, which never
// touches Confluence. Requiring Confluence credentials here made a valid
// JIRA-only setup report itself as misconfigured.
const config = loadConfig();
const missing = validateConfig(config, 'jira');

console.log('Resolved configuration (secrets redacted):');
console.log(JSON.stringify(describeConfig(config), null, 2));

if (missing.length > 0) {
  console.log(`SKIPPING: missing required config -> ${missing.join(', ')}`);
} else {
  console.log('All required configuration present.');
}