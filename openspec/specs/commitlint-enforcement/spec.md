# commitlint-enforcement

## Purpose

Defines commit message enforcement: an ESM commitlint configuration extending the conventional-commits preset, a local `.husky/commit-msg` hook installed by husky's prepare script, and a CI job that validates every commit in a pull request range.

## Requirements

### Requirement: Commitlint configuration and local hook

The repository SHALL provide a commitlint configuration that extends `@commitlint/config-conventional` and is compatible with the root package's ES module setting. It SHALL provide a `.husky/commit-msg` hook that runs commitlint on the commit message, and the hook SHALL be installed by the existing husky prepare script.

#### Scenario: Conventional commit passes

- **WHEN** a commit message conforms to Conventional Commits
- **THEN** commitlint succeeds and the commit-msg hook allows the commit

#### Scenario: Invalid commit is blocked

- **WHEN** a commit message does not conform to Conventional Commits
- **THEN** commitlint fails and the commit-msg hook blocks the commit

### Requirement: Commitlint check in pull requests

A CI job for pull requests SHALL validate every commit in the range from the base SHA to the head SHA using commitlint. A non-conventional commit in the range SHALL fail the job.

#### Scenario: PR with only conventional commits

- **WHEN** a pull request contains only Conventional Commits
- **THEN** the commitlint job passes

#### Scenario: PR with a non-conventional commit

- **WHEN** a pull request contains a commit that does not conform to Conventional Commits
- **THEN** the commitlint job fails