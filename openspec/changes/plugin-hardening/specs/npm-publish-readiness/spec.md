## ADDED Requirements

### Requirement: Pre-publication checks

Before publishing either package, the publish workflow SHALL verify that both packages build, lint, typecheck and pass contract checks, and SHALL verify the tarball contents and the equality of the plugin and creator versions. Any failed check SHALL prevent publication.

#### Scenario: Checks fail before publish

- **WHEN** lint, typecheck, contract or a tarball/version validation fails
- **THEN** the publish job fails and `npm publish` is not executed

#### Scenario: Tarball contents

- **WHEN** the tarballs are inspected
- **THEN** they contain no `src/`, test, Jest configuration or tsconfig files, and each published file is a valid build output or manifest

#### Scenario: Version consistency

- **WHEN** the plugin and creator package versions are compared
- **THEN** they are equal and match the checked-in manifests before publication

### Requirement: Provenance and permissions

The publish workflow SHALL request `id-token: write` and publish with `npm publish --provenance`, so the published packages carry build provenance through OIDC. The workflow SHALL continue to support a manual release trigger and SHALL NOT require a long-lived `NODE_AUTH_TOKEN` when OIDC trusted publishing is configured.

#### Scenario: Provenance publication

- **WHEN** the publish job runs on a public repository with trusted publishing configured
- **THEN** npm publishes with provenance and no token is needed for the npmjs.org upload

#### Scenario: Manual release preserved

- **WHEN** a release event is published
- **THEN** the workflow builds, verifies and publishes both packages on that event

### Requirement: Release trigger and versioning

The workflow SHALL continue to trigger on GitHub release creation. Version bumping and changelog generation SHALL remain available through the existing Nx release configuration unless a separate `nx release` migration change is applied.

#### Scenario: Release event publishes

- **WHEN** a release is created with a new version
- **THEN** the workflow builds, verifies and publishes both packages without requiring a separate dispatch