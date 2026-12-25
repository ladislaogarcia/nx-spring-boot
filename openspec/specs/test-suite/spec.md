# test-suite

## Purpose

Dedicated test coverage for the full Maven/Gradle target map, file copying, project prompting, schema validation, creator testability, and the E2E project wiring that runs through the standard `nx run-many -t test` sweep.

## Requirements

### Requirement: Full target map coverage

`packages/nx-spring-boot/src/lib/targets.test.ts` SHALL assert the complete map returned by `getTargetsForBuildTool` for Maven and Gradle, including executors, options, cache flags and dependsOn edges.

#### Scenario: Maven target map
- **WHEN** the function is called with `maven`
- **THEN** the map contains `run` with `@nx/maven:maven` and `goals: ['spring-boot:run']` and cache false; `serve` dependsOn `run` with no executor or options; `start` and `stop` use `spring-boot:start` and `spring-boot:stop`; `build` and `test` use the `package` and `test` phases with cache true; `clean` uses the `clean` phase with cache false; and `install-dependencies` uses the `install` phase with cache false.

#### Scenario: Gradle target map
- **WHEN** the function is called with `gradle`
- **THEN** `run` uses `@nx/gradle:gradle` and `tasks: ['bootRun']`; `serve` dependsOn `run`; `build` and `test` use the `build` and `test` tasks with cache true; `clean` uses the `clean` task with cache false; and the Maven-only targets `start`, `stop` and `install-dependencies` are absent.

#### Scenario: Target shape
- **WHEN** any target is inspected
- **THEN** it is either an executor config with `executor`, `options` and `cache`, or a dependsOn config with `dependsOn` and `cache`, and never a mix of both shapes.

### Requirement: File copying coverage

A unit test for `copyProjectToTree` SHALL use a real temporary source directory and an in-memory Nx `Tree`, and SHALL cover nested directories, root files, POSIX target paths and preserved contents.

#### Scenario: Nested tree copied with POSIX paths
- **WHEN** a source tree contains nested directories and files is copied under a project path
- **THEN** every file exists in the target under `/` separators, its contents are preserved, and no generated key contains a backslash.

#### Scenario: Empty source directory
- **WHEN** the source directory contains no files
- **THEN** copying completes without throwing and writes no files.

### Requirement: Project prompting coverage

`packages/nx-spring-boot/src/project-prompter.test.ts` SHALL cover the prompt order, defaults, validators and derivation using a typed fake `Prompter`, including flattened dependencies and package-name fallback.

#### Scenario: Full interactive request
- **WHEN** the prompter supplies answers for every selection
- **THEN** the prompts appear in the order projectType, bootVersion, packaging, propertiesFormat, javaVersion, dependencies, groupId, artifactId and packageName; the request derives `buildTool` and `language` from the selected project type; and groupId, artifactId, packageName and dependencies are returned as answered.

#### Scenario: Defaults and validation
- **WHEN** the caller supplies a blank package name or an invalid groupId, artifactId or package name
- **THEN** a blank package name falls back to the derived package name, and invalid values are rejected by the corresponding validator.

#### Scenario: Dependency flattening
- **WHEN** dependencies are grouped in the metadata
- **THEN** the checkbox receives one choice per dependency with its group in the label and the dependency id as the value.

### Requirement: Schema validation coverage

A schema test SHALL validate `packages/nx-spring-boot/schema.json` with the workspace's JSON Schema validator and SHALL cover missing required fields, additional properties and numeric versions.

#### Scenario: Missing name
- **WHEN** a payload without `name` is validated
- **THEN** validation fails.

#### Scenario: Additional property
- **WHEN** a payload contains a property not declared by the schema
- **THEN** validation fails.

#### Scenario: Valid and numeric payloads
- **WHEN** a complete valid payload is validated, including numeric `bootVersion` and `javaVersion`
- **THEN** validation succeeds.

### Requirement: Creator testability and integration

The creator package SHALL extract workspace-name validation and manifest-version reading into testable functions and SHALL have a test target. Its CLI behavior SHALL also be covered by the E2E installation smoke test.

#### Scenario: Invalid workspace name
- **WHEN** the workspace-name helper receives a blank, whitespace-containing or separator-containing name
- **THEN** it throws the corresponding validation error.

#### Scenario: Valid workspace name
- **WHEN** the helper receives a normal workspace name
- **THEN** it accepts it without throwing.

#### Scenario: Malformed manifest version
- **WHEN** the manifest-version helper reads a package manifest without a string version
- **THEN** it throws an error identifying the manifest.

#### Scenario: Creator installation smoke
- **WHEN** the E2E suite runs the creator in a temporary workspace
- **THEN** the workspace is created and the plugin preset is present, as asserted by the existing installation smoke check.

### Requirement: E2E project wiring

The E2E suite SHALL be an Nx project with a `test` target and SHALL run through `nx run-many -t test`; CI SHALL run that target.

#### Scenario: E2E is a first-class project
- **WHEN** the Nx projects are listed
- **THEN** the E2E package has a project definition and a `test` target.

#### Scenario: E2E runs in the standard test sweep
- **WHEN** `nx run-many -t test` is executed
- **THEN** the E2E tests run alongside the unit tests and the CI job reports their result.