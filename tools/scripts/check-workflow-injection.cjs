// Scans the GitLab CI configuration for script-injection risk: attacker-controlled
// variables interpolated directly into a job's shell body instead of being passed
// through the job's `variables:` map (GitLab's equivalent of a GH Actions `env:`
// indirection).
//
// The hazard is identical to the GitHub Actions one it replaces. A merge request
// author fully controls `CI_MERGE_REQUEST_TITLE` and `CI_MERGE_REQUEST_DESCRIPTION`;
// a branch author controls `CI_COMMIT_REF_NAME` and `CI_COMMIT_MESSAGE`. Interpolating
// any of those into a `script:` line makes the shell re-parse attacker text, so
// `$(...)` / backticks / quotes in the title become commands running with the job's
// `CI_JOB_TOKEN`. Here is the GitLab documentation of the same class of problem:
// https://docs.gitlab.com/ci/variables/#avoid-script-injection
//
// Exit-code contract (unchanged, and relied on by `npm run lint:gitlab-ci`):
//   0 — nothing scanned (no config file) or nothing found
//   1 — at least one injection risk
const yaml = require('js-yaml');
const fs = require('fs');
const path = require('path');

/**
 * CI variables an attacker can put arbitrary text into, matched wherever they
 * appear in a shell body. `$VAR`, `${VAR}` and `"$VAR"` are all covered because
 * the pattern matches the bare name.
 */
const ATTACKER_CONTROLLED = [
  // Merge request title / description: authored by whoever opens the MR.
  'CI_MERGE_REQUEST_TITLE',
  'CI_MERGE_REQUEST_DESCRIPTION',
  // MR source branch name: controlled by the MR author, and used by the
  // dangerous `git checkout $CI_MERGE_REQUEST_SOURCE_BRANCH_NAME` idiom.
  'CI_MERGE_REQUEST_SOURCE_BRANCH_NAME',
  // MR label list: controlled by anyone who can label.
  'CI_MERGE_REQUEST_LABELS',
  // Branch / tag ref and commit message: controlled by whoever pushes.
  'CI_COMMIT_REF_NAME',
  'CI_COMMIT_TAG',
  'CI_COMMIT_MESSAGE',
].join('|');

const PATTERN = new RegExp(`\\$(?:\\{)?(?:${ATTACKER_CONTROLLED})\\b`);

/**
 * Job keys that are reserved by GitLab and can never be jobs, so they are not
 * scanned. `.hidden` jobs are still real jobs, hence not excluded.
 */
const RESERVED_KEYS = new Set([
  'stages',
  'variables',
  'include',
  'default',
  'workflow',
  'image',
  'services',
  'before_script',
  'after_script',
  'cache',
  'pages',
  'spec',
]);

/** Job script keys whose bodies are shell and must therefore be scanned. */
const SCRIPT_KEYS = ['before_script', 'script', 'after_script'];

const configPath = process.argv[2] ?? path.join(__dirname, '..', '..', '.gitlab-ci.yml');

if (!fs.existsSync(configPath)) {
  console.log(`SKIP: no GitLab CI configuration at ${configPath}.`);
  console.log('      Nothing to scan — pass a .gitlab-ci.yml path as argv[2] to scan one explicitly.');
  process.exit(0);
}

/** Yields every line of a `script:`-style value, which may be a string or a list. */
function scriptLines(value) {
  if (typeof value === 'string') return value.split('\n');
  if (Array.isArray(value)) return value.filter((line) => typeof line === 'string').join('\n').split('\n');
  return [];
}

/**
 * Decodes the config file as text.
 *
 * GitLab accepts `.gitlab-ci.yml` in UTF-8, UTF-16BE or UTF-16LE, and this
 * repository's file is UTF-16LE with a BOM. Reading it as UTF-8 yields NUL
 * bytes between characters, which js-yaml rejects outright ("null byte is not
 * allowed in input"), so the encoding has to be resolved before parsing rather
 * than the file being rewritten.
 */
function readConfigText(file) {
  const buf = fs.readFileSync(file);
  if (buf.length >= 2) {
    if (buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString('utf16le');
    if (buf[0] === 0xfe && buf[1] === 0xff) {
      const swapped = Buffer.from(buf.subarray(2));
      swapped.swap16();
      return swapped.toString('utf16le');
    }
  }
  const text = buf.toString('utf8');
  // Strip a UTF-8 BOM: YAML treats U+FEFF inside a document as content, not as
  // an encoding marker, and it would break the very first key.
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

const doc = yaml.load(readConfigText(configPath));
const jobs = {};
if (doc !== null && typeof doc === 'object') {
  for (const [name, job] of Object.entries(doc)) {
    if (RESERVED_KEYS.has(name) || job === null || typeof job !== 'object') continue;
    jobs[name] = job;
  }
}

let findings = 0;
let scannedScripts = 0;

for (const [jobName, job] of Object.entries(jobs)) {
  for (const key of SCRIPT_KEYS) {
    const lines = scriptLines(job[key]);
    if (lines.length === 0) continue;
    scannedScripts += 1;
    const hit = lines.find((line) => PATTERN.test(line));
    if (hit !== undefined) {
      findings += 1;
      console.log(`INJECTION RISK  ${path.basename(configPath)} :: ${jobName} :: ${key}`);
      console.log(`               ${hit.trim()}`);
      console.log('               Pass it through the job `variables:` map and reference the');
      console.log('               variable, or use a file/env indirection, instead of');
      console.log('               interpolating it straight into the shell body.');
    }
  }
}

const jobCount = Object.keys(jobs).length;
console.log(
  findings === 0
    ? `PASS: no attacker-controlled variable inside any CI script body (${scannedScripts} script block(s) across ${jobCount} job(s) in ${path.basename(configPath)})`
    : `FAIL: ${findings} finding(s)`,
);
process.exitCode = findings === 0 ? 0 : 1;