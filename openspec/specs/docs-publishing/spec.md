# Documentation Publishing

## Purpose

Automated publishing of technical documentation from markdown specifications to Confluence via MCP server integration. Maintains synchronized documentation that reflects the current state of specs and code.

## Requirements

### Requirement: Capability is derived from the spec path
The system SHALL derive a specification's capability name from the path segment immediately preceding `spec.md`, supporting both the main layout `openspec/specs/<capability>/spec.md` and the delta layout `openspec/changes/<change>/specs/<capability>/spec.md`. Non-spec documentation maps to the `docs` capability.

The push path and the manual path SHALL use one shared derivation function so the same file cannot be reported under two different capabilities depending on how the job was triggered.

#### Scenario: Capability derived from the main layout
- **WHEN** the plan covers `openspec/specs/git-jira-workflow/spec.md`
- **THEN** the capability is `git-jira-workflow`

#### Scenario: Capability derived from the delta layout
- **WHEN** the plan covers `openspec/changes/<change>/specs/git-jira-workflow/spec.md`
- **THEN** the capability is `git-jira-workflow`

#### Scenario: Non-spec documentation maps to docs
- **WHEN** the plan covers a markdown file under `docs/`
- **THEN** the capability is `docs`

#### Scenario: Both trigger modes agree
- **WHEN** the same spec file is planned on a push and on a manual job run
- **THEN** both runs report an identical capability and title for that file

### Requirement: Page title is derived from the specification heading
The system SHALL derive a page title from the specification's first level-one heading, falling back to the filename when no heading is present.

#### Scenario: Heading present
- **WHEN** a spec file begins with `# Git-JIRA Workflow`
- **THEN** the planned page title is `Git-JIRA Workflow`

#### Scenario: No heading present
- **WHEN** a spec file has no level-one heading
- **THEN** the planned title falls back to an informative filename-derived value

### Requirement: Publishing plan is scoped to actually changed specs
The system SHALL publish only the specifications changed by the push under inspection, and SHALL publish all specifications only on an explicit manual run.

The manual-versus-push mode SHALL be determined from the pipeline trigger, never inferred from an empty changed-file list. A failure to determine the changed files SHALL be reported as an error and SHALL plan nothing; it SHALL NOT be reinterpreted as a manual run, since that would widen the blast radius to the entire documentation set.

#### Scenario: Push publishes only changed specs
- **WHEN** a push modifies specific spec files
- **THEN** only those files appear in the publish plan

#### Scenario: Manual run publishes all specs
- **WHEN** the job is run manually
- **THEN** every spec in the repository appears in the publish plan

#### Scenario: Changed files cannot be determined
- **WHEN** the changed-file set cannot be determined, for example on the first commit of a branch
- **THEN** the plan reports an error and lists no pages to publish

### Requirement: Documentation publishing fails safe and honours dry-run
The publishing job SHALL create or update a Confluence page for each specification it covers.

Dry-run SHALL default to enabled and SHALL only be cleared by an explicit manual job run. The write path SHALL be gated on that manual trigger rather than on the value of an unset input, so a push can never take publishing live without anyone opting in.

Publishing SHALL be idempotent: a page is matched by title within its space and updated by incrementing its version, so repeated runs never create duplicates. Because a page's identity is its title, renaming a specification's level-one heading produces a new page rather than updating the previous one.

The job SHALL run with a read-only `GITLAB_TOKEN`. Missing variables SHALL skip the publishing step with a clear message and still succeed. A configuration-completeness stage SHALL gate the publishing stage via `needs` and an `artifacts` output, because an `exit 0` inside a `script:` block ends only that command block and does not skip subsequent stages.

#### Scenario: Missing variables skip publishing
- **WHEN** the job runs without Confluence credentials
- **THEN** the publishing stage is skipped with a message and the job succeeds

#### Scenario: Publishing creates a page for each capability
- **WHEN** a live publish runs against a space with no matching pages
- **THEN** one page per capability is created under the configured parent page

#### Scenario: Re-running updates instead of duplicating
- **WHEN** a live publish runs a second time against the same specifications
- **THEN** the existing pages are updated to the next version and no new page is created

#### Scenario: Dry run performs no mutation
- **WHEN** the job runs with dry-run enabled
- **THEN** the pages that would be published are reported and no Confluence page is created or updated

#### Scenario: Dry-run cannot be cleared by a push event
- **WHEN** the job runs on a push pipeline
- **THEN** dry-run stays enabled regardless of any input value

#### Scenario: Least-privilege permissions
- **WHEN** the job runs
- **THEN** it holds only a read-only `GITLAB_TOKEN`

### Requirement: Job triggers on merged specification changes
The system SHALL provide a GitLab CI job that runs when specification files change on the main branch, and SHALL additionally support a manual run.

#### Scenario: Spec changed on main
- **WHEN** a push to the main branch modifies files matching `openspec/**/specs/**/*.md`
- **THEN** the job runs and produces a publishing plan

#### Scenario: Manual trigger
- **WHEN** the job is run manually
- **THEN** the job plans a full publish of every specification

#### Scenario: Non-spec files do not trigger publishing
- **WHEN** a push modifies files that match no spec path
- **THEN** the job does not run
