# plugin-generators-and-lint

## Purpose

Defines the plugin's public generator surface (`project` and `preset`, without `ng-add`), the preset factory shim and build outputs, and the plugin lint/dependency declarations that keep `@nx/maven`, `@nx/gradle` and the test tooling coherent.

## Requirements

### Requirement: Generator surface

The plugin package SHALL expose exactly the `project` and `preset` generators in `generators.json`, and SHALL NOT expose an `ng-add` generator. The `preset` factory SHALL resolve to a root-level shim that re-exports the implementation under `src`, and the build SHALL continue to use the `src` implementation and emit the flat `dist/preset.js` entry.

#### Scenario: Generator list

- **WHEN** a user runs `nx list @ladislaogarcia/nx-spring-boot`
- **THEN** the output includes the `project` and `preset` generators with their descriptions and does not include `ng-add`

#### Scenario: Preset path resolves

- **WHEN** lint and plugin checks inspect `generators.json`
- **THEN** the `project` and `preset` factory/schema paths resolve to valid files, and no `ng-add` entry exists

#### Scenario: Build output and package files

- **WHEN** the plugin is built and its `package.json` is inspected
- **THEN** `dist/preset.js` is produced, `ng-add.js` is not produced, and the `files` list matches the published generator entries

### Requirement: Plugin lint and dependency declarations

The plugin lint SHALL pass with no errors. `@nx/maven` and `@nx/gradle` SHALL remain direct dependencies of the plugin and SHALL be listed in the plugin ESLint `dependency-checks` `ignoredDependencies` with a comment explaining that they are referenced by executor name string rather than imported. `ts-jest` SHALL be declared in the plugin package's devDependencies. The removal of `ng-add` SHALL eliminate the unused-parameter warning without needing a broad lint exemption.

#### Scenario: Lint passes

- **WHEN** the plugin lint target runs
- **THEN** it exits successfully with no errors and no new warnings

#### Scenario: Executor dependencies are not reported unused

- **WHEN** `dependency-checks` runs on the plugin
- **THEN** `@nx/maven` and `@nx/gradle` are not reported as unused because they are explicitly ignored with the documented reason

#### Scenario: Test runner dependency is declared

- **WHEN** `dependency-checks` runs on the plugin
- **THEN** `ts-jest` is not reported as missing from the package dependencies

#### Scenario: Build and lint stay coherent after ng-add removal

- **WHEN** the build and lint targets run after removing `ng-add`
- **THEN** the build emits the expected flat entries, lint passes, and no generated file or manifest references `ng-add`