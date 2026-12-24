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

Every target SHALL be exactly one of an executor config (`executor`, `options`, `cache`) or a depends-on config (`dependsOn`, `cache`); it SHALL NOT mix shapes or omit both. The plugin SHALL reference `@nx/maven:maven` and `@nx/gradle:gradle` by name string and SHALL NOT declare `@nx/maven` or `@nx/gradle` as dependencies; workspace users install those optional Nx plugins separately. Nx executes the executor in the project root, so generated configs SHALL NOT contain `cd` wrappers or direct `./mvnw`/`./gradlew` commands.

#### Scenario: Executor configs carry options and cache
- **WHEN** a target map is built
- **THEN** each executor target has an `executor`, an `options` object, and a boolean `cache`

#### Scenario: Depends-on targets have no command
- **WHEN** the `serve` target is inspected for either build tool
- **THEN** it has only `dependsOn` and `cache`, with no `executor`/`options`/command

#### Scenario: Optional plugins are not declared
- **WHEN** the plugin's dependencies are inspected
- **THEN** `@nx/maven` and `@nx/gradle` are not dependencies; the executors are referenced by name

#### Scenario: No direct wrapper commands
- **WHEN** generated target configurations are inspected
- **THEN** they contain no `./mvnw`, `./gradlew`, or `cd` command; execution goes through the Nx executor in the project root