# Git-JIRA Workflow

## Purpose

Automated GitLab CI jobs that link Git operations (commits, merge requests) to JIRA issues via MCP server integration. Enables traceability from code changes to project management tasks.

## Requirements

### Requirement: Git commit messages must include JIRA issue key
The system SHALL enforce commit message convention requiring a JIRA issue key in the Conventional Commits scope, in the format `<type>(<JIRA-KEY>): <description>` (e.g., `feat(NSB-7): add user authentication`). The key SHALL match `[A-Z][A-Z0-9]*-\d+`.

Enforcement SHALL be provided by a commitlint configuration using a `scope-pattern` rule, invoked from a husky `commit-msg` hook.

#### Scenario: Valid commit message
- **WHEN** a commit message follows the convention with a valid JIRA key
- **THEN** the commit is accepted

#### Scenario: Invalid commit message
- **WHEN** a commit message lacks a JIRA key, has a non-JIRA scope, or is otherwise malformed
- **THEN** the commit is rejected with a message naming the expected format and showing an example

#### Scenario: Non-JIRA scope is rejected
- **WHEN** a commit message uses a conventional scope that is not a JIRA key (e.g. `feat(api): ...`)
- **THEN** the commit is rejected

#### Scenario: Enforcement is bypassable in emergencies
- **WHEN** a commit is made with `HUSKY=0` or `--no-verify`
- **THEN** the commit proceeds without validation

### Requirement: GitLab CI job triggers on merge request merge
The system SHALL provide a GitLab CI job that triggers when a merge request is merged into the main branch.

#### Scenario: MR merged to main
- **WHEN** a merge request is merged into the main branch
- **THEN** the job executes and produces a JIRA transition plan artifact

#### Scenario: MR merged to non-main branch
- **WHEN** a merge request is merged into a feature branch
- **THEN** the job does not execute

#### Scenario: MR closed without merging
- **WHEN** a merge request is closed without being merged
- **THEN** the job does not execute

#### Scenario: Manual planning run
- **WHEN** the job is run manually with a merge request IID
- **THEN** the job plans the transition for that merge request

### Requirement: Job extracts JIRA keys from MR title, body, and commits
The system SHALL extract all unique JIRA issue keys from the merge request title, the merge request body, and the merge request's commit messages, preserving first-seen order and processing each unique key once.

The merge request pipeline does not carry commit messages in its job variables, so the job SHALL fetch them explicitly from the GitLab API and SHALL continue with title and body alone if that fetch fails.

#### Scenario: Single JIRA key in MR title
- **WHEN** the merge request title contains "NSB-123: Add feature"
- **THEN** the job extracts "NSB-123"

#### Scenario: Multiple JIRA keys in commits
- **WHEN** a merge request has commits with "feat(NSB-123)" and "fix(NSB-456)"
- **THEN** the job extracts both "NSB-123" and "NSB-456"

#### Scenario: Keys are gathered across all three sources
- **WHEN** a key appears in the merge request body and different keys appear in the commits
- **THEN** the job extracts the union of all keys from title, body, and commits

#### Scenario: Duplicate keys deduplicated
- **WHEN** multiple commits reference the same JIRA key
- **THEN** the job processes each unique key only once

#### Scenario: Commit fetch failure
- **WHEN** the commit list cannot be retrieved from the GitLab API
- **THEN** the job emits a warning and continues using title and body only

### Requirement: Transition planning resolves the target status
The system SHALL resolve, without performing any mutation, which JIRA transition would be applied to an issue. The plan SHALL be one of:

- `transition` — the target status is available, returning the exact transition name JIRA offered (trimmed), because JIRA resolves transitions by that literal string;
- `skip` — the issue is already in the target status;
- `fallback` — the target status is unavailable, listing the available transitions as deterministically sorted candidates.

Status and transition comparisons SHALL be case-insensitive and whitespace-tolerant. The target status SHALL be configurable, defaulting to `Done`. Because the available transitions originate from an HTTP response, non-string entries SHALL be discarded.

#### Scenario: Successful transition is planned
- **WHEN** the target status is among the available transitions
- **THEN** the plan is `transition` and carries the transition name JIRA offered

#### Scenario: Offered transition name is used verbatim
- **WHEN** the available transitions are `["  done  "]` and the configured target status is `Done`
- **THEN** the plan carries the trimmed transition name `Done`

#### Scenario: Issue already in target status
- **WHEN** the issue's current status equals the target status ignoring case and padding
- **THEN** the plan is `skip` and states why

#### Scenario: Transition not available
- **WHEN** the target status is not among the available transitions
- **THEN** the plan is `fallback` with the available transitions as sorted candidates and a reason

#### Scenario: No transitions available
- **WHEN** the issue offers no transitions at all
- **THEN** the plan is `fallback` with an empty candidate list

#### Scenario: Configured target status is honoured
- **WHEN** `JIRA_TARGET_STATUS` is configured to a status other than `Done`
- **THEN** the plan is computed against that configured status

#### Scenario: Untrusted transition list is sanitised
- **WHEN** the available transitions array contains non-string entries
- **THEN** those entries are excluded from the plan

#### Scenario: Candidate ordering is deterministic
- **WHEN** the same transitions are supplied in different orders
- **THEN** the plan is identical every time, independent of locale collation

### Requirement: MR link comment content
The system SHALL build the comment body posted to a processed JIRA issue, containing the merge request URL, the merge commit SHA when available, and an ISO-8601 timestamp.

The comment builder SHALL accept an explicit timestamp so its output is deterministic under test, and SHALL omit the merge commit line entirely when no SHA is supplied.

#### Scenario: Comment contains all three fields
- **WHEN** a comment is built with a merge request URL, a merge SHA, and a timestamp
- **THEN** the output contains the merge request URL, the merge commit SHA, and the timestamp

#### Scenario: Merge SHA is omitted when absent
- **WHEN** a comment is built without a merge commit SHA
- **THEN** the output omits the merge commit line but retains the URL and timestamp

### Requirement: Merge request template includes JIRA issue field
The system SHALL provide a merge request template that prompts for related JIRA issue keys.

#### Scenario: Template used
- **WHEN** a user creates a new merge request
- **THEN** the template includes a "Related JIRA Issues:" field for manual entry

### Requirement: Configuration is centralised, scoped, and fails safe
The system SHALL read all JIRA and Confluence configuration from environment variables only. Secrets SHALL have no fallback value. Non-secret settings SHALL have conservative defaults, with dry-run defaulting to on unless explicitly set to `false`, so that a typo or missing variable can never enable a live mutation.

Configuration completeness SHALL be evaluated per capability: a JIRA-only deployment SHALL NOT be reported as misconfigured for lacking Confluence credentials. Redacted configuration summaries SHALL reduce every secret to a boolean.

#### Scenario: Secrets are never defaulted
- **WHEN** a required secret is unset or blank
- **THEN** the loaded value is `undefined` rather than a fallback

#### Scenario: Blank values count as unset
- **WHEN** a variable is set to whitespace only
- **THEN** it is treated as unset and reported as missing

#### Scenario: Dry-run fails safe
- **WHEN** `DRY_RUN` is unset, malformed, or set to anything other than `false`
- **THEN** dry-run remains enabled

#### Scenario: JIRA-only setup is not flagged for missing Confluence
- **WHEN** JIRA credentials are present but Confluence credentials are absent
- **THEN** JIRA configuration validates as complete

#### Scenario: Redacted summary exposes no secret material
- **WHEN** a configuration summary is produced
- **THEN** secrets and account identifiers appear only as booleans

### Requirement: Jobs run plan-only and fail safe
Until live JIRA and Confluence writes are implemented, the jobs SHALL compute and publish a plan only, and SHALL never mutate JIRA or Confluence.

Both jobs SHALL run with least-privilege credentials. Missing variables SHALL produce a clear skip message and exit 0, so that forks and unconfigured checkouts never fail an unrelated pipeline. A malformed payload SHALL also exit 0 with a valid skip document rather than failing the job.

#### Scenario: Missing variables do not fail the job
- **WHEN** a job runs without the required variables
- **THEN** it logs which configuration is missing and succeeds

#### Scenario: Malformed payload does not fail the job
- **WHEN** the merge request payload cannot be parsed
- **THEN** a valid skip document is emitted and the job exits 0

#### Scenario: Published artifact is valid JSON
- **WHEN** the plan artifact is uploaded
- **THEN** its contents parse as JSON, with human-readable messages routed to stderr

#### Scenario: No write scopes are granted
- **WHEN** the jobs run
- **THEN** they hold only a read-only `GITLAB_TOKEN`

#### Scenario: Dry-run cannot be cleared by a push event
- **WHEN** the docs job runs on a push pipeline
- **THEN** dry-run stays enabled, because the job resolves the write path from an explicit manual trigger and never from an unset input
