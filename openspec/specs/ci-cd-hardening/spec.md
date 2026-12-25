# ci-cd-hardening

## Purpose

Defines the CI and publishing hardening: reproducible installs with Node 20 and `npm ci`, a smoke matrix covering all six preset combinations, and pre-publication verification before packages are published.

## Requirements

### Requirement: Reproducible CI installs and Node version

CI jobs SHALL use `npm ci` and Node.js 20 explicitly (with npm caching) for lint, test, build, install-smoke and publication jobs. A lockfile mismatch or unsupported Node version SHALL fail the job.

#### Scenario: CI install is reproducible

- **WHEN** a CI job installs dependencies
- **THEN** it runs `npm ci` and uses Node.js 20, failing if the lockfile is invalid or the Node version is unavailable

### Requirement: Preset smoke matrix

The `install-smoke` job SHALL run a matrix of the six supported combinations (`maven-build`/`gradle-build` × `java`/`groovy`/`kotlin`). Each matrix entry SHALL create a clean Nx workspace, install the packed plugin tarball, generate the preset with that combination's options, and build the generated application.

#### Scenario: Every combination builds

- **WHEN** the smoke matrix runs for a supported combination
- **THEN** the preset generates the application and `nx build demo` succeeds

#### Scenario: Matrix covers all combinations

- **WHEN** the workflow configuration is inspected
- **THEN** the matrix includes all six build-tool/language combinations and passes the corresponding preset options

### Requirement: Pre-publication verification

The publish workflow build job SHALL run lint, typecheck and contract after building both packages, and the publish job SHALL rerun or verify those checks before publishing. Any failure SHALL prevent publication. The publish job SHALL also verify that the tarballs contain no forbidden source/test/config files and that the plugin and creator package versions are equal.

#### Scenario: Checks gate publication

- **WHEN** lint, typecheck or contract fails in the publish workflow
- **THEN** the publish job fails and no package is published

#### Scenario: Tarball and version verification

- **WHEN** a tarball contains forbidden files or the two package versions differ
- **THEN** publication fails before `npm publish` runs

#### Scenario: Successful verification

- **WHEN** all pre-publication checks and tarball/version validations pass
- **THEN** the job proceeds to publish both packages