# nx-target-generator

## Purpose

Build the target map for generated Maven/Gradle projects using Nx executors, with the optional Maven/Gradle Nx plugins and correct caching.

## Requirements

### Requirement: Maven targets

`getTargetsForBuildTool('maven')` SHALL return a `TargetsMap` with the following executor configurations:

- `run`: `@nx/maven:maven` with `{ goals: ['spring-boot:run'] }`, `cache: false`
- `serve`: `{ dependsOn: ['run'], cache: false }` (no command/executor of its own)
- `start`: `@nx/maven:maven` with `{ goals: ['spring-boot:start'] }`, `cache: false`
- `stop`: `@nx/maven:maven` with `{ goals: ['spring-boot:stop'] }`, `cache: false`
- `build`: `@nx/maven:maven` with `{ phase: 'package' }`, `cache: true`
- `test`: `@nx/maven:maven` with `{ phase: 'test' }`, `cache: true`
- `clean`: `@nx/maven:maven` with `{ phase: 'clean' }`, `cache: false`
- `install-dependencies`: `@nx/maven:maven` with `{ phase: 'install' }`, `cache: false`

#### Scenario: Maven run/start/stop goals
- **WHEN** the Maven map is built
- **THEN** run runs `spring-boot:run`, start runs `spring-boot:start`, and stop runs `spring-boot:stop`

#### Scenario: Maven build/test/clean/install phases
- **WHEN** the Maven map is built
- **THEN** build uses the `package` phase, test uses `test`, clean uses `clean`, and install-dependencies uses `install`

#### Scenario: Maven caching
- **WHEN** the Maven map is built
- **THEN** build and test are cached and run/serve/start/stop/clean/install-dependencies are not

#### Scenario: serve delegates to run
- **WHEN** the Maven map is built
- **THEN** serve has `dependsOn: ['run']`, no executor/command, and `cache: false`

### Requirement: Gradle targets

`getTargetsForBuildTool('gradle')` SHALL return a `TargetsMap` with:

- `run`: `@nx/gradle:gradle` with `{ tasks: ['bootRun'] }`, `cache: false`
- `serve`: `{ dependsOn: ['run'], cache: false }`
- `build`: `@nx/gradle:gradle` with `{ tasks: ['build'] }`, `cache: true`
- `test`: `@nx/gradle:gradle` with `{ tasks: ['test'] }`, `cache: true`
- `clean`: `@nx/gradle:gradle` with `{ tasks: ['clean'] }`, `cache: false`

It SHALL NOT include `start`, `stop`, or `install-dependencies`.

#### Scenario: Gradle run/build/test/clean tasks
- **WHEN** the Gradle map is built
- **THEN** run runs `bootRun`, build runs `build`, test runs `test`, and clean runs `clean`

#### Scenario: Gradle caching
- **WHEN** the Gradle map is built
- **THEN** build and test are cached and run/serve/clean are not

#### Scenario: serve delegates to run
- **WHEN** the Gradle map is built
- **THEN** serve has `dependsOn: ['run']`, no executor/command, and `cache: false`

#### Scenario: No Maven-only targets for Gradle
- **WHEN** the Gradle map is built
- **THEN** it contains no start, stop, or install-dependencies target

### Requirement: Target union shape and optional plugins

Every target SHALL be exactly one of an executor config (`executor`, `options`, `cache`) or a depends-on config (`dependsOn`, `cache`); it SHALL NOT mix shapes or omit both. The plugin SHALL declare `@nx/maven` and `@nx/gradle` as direct dependencies, because generated targets reference their executors by name string (`@nx/maven:maven` and `@nx/gradle:gradle`) and consumers must resolve them without installing optional plugins. Plugin lint SHALL ignore those two packages in `@nx/dependency-checks` with a documented comment explaining the executor-name-string usage. The target map SHALL include the Maven targets `run`, `serve`, `start`, `stop`, `build`, `test`, `clean` and `install-dependencies`, and the Gradle targets `run`, `serve`, `build`, `test` and `clean`; the Gradle map SHALL NOT include `start`, `stop` or `install-dependencies`.

#### Scenario: Executor configs carry options and cache
- **WHEN** a target map is built
- **THEN** each executor target has an `executor`, an `options` object, and a boolean `cache`

#### Scenario: Depends-on targets have no command
- **WHEN** the `serve` target is inspected for either build tool
- **THEN** it has only `dependsOn` and `cache`, with no `executor`/`options`/command

#### Scenario: Optional plugins are declared and ignored by dependency-checks
- **WHEN** the plugin's dependencies are inspected
- **THEN** `@nx/maven` and `@nx/gradle` are dependencies, and `@nx/dependency-checks` ignores them with a documented comment for the executor-name-string usage

#### Scenario: No direct wrapper commands
- **WHEN** generated target configurations are inspected
- **THEN** they contain no `./mvnw`, `./gradlew`, or `cd` command; execution goes through the Nx executor in the project root

### Requirement: Target parity coverage

The project SHALL cover Maven and Gradle target parity in tests and documentation. Maven SHALL expose the full set of eight targets and Gradle the five targets, with no Maven-only target present in the Gradle map and no Gradle-only target present in the Maven map beyond the documented additions. The README SHALL document both target sets and the Maven-specific targets explicitly.

#### Scenario: Maven-only targets are not in Gradle

- **WHEN** the Gradle target map is compared with the Maven map
- **THEN** `start`, `stop` and `install-dependencies` are absent from the Gradle map

#### Scenario: README documents the matrix

- **WHEN** the README targets section is read
- **THEN** it lists the common targets, the Maven-only targets and the Gradle-only behavior, and the documentation matrix matches the generated targets

#### Scenario: Generated project targets

- **WHEN** a preset or project generator creates a Maven or Gradle application in a test
- **THEN** the registered project targets match the target map for that build tool