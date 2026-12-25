## MODIFIED Requirements

### Requirement: Target union shape and optional plugins

The plugin SHALL declare `@nx/maven` and `@nx/gradle` as direct dependencies, because generated targets reference their executors by name string (`@nx/maven:maven` and `@nx/gradle:gradle`) and consumers must resolve them without installing optional plugins. Plugin lint SHALL ignore those two packages in `@nx/dependency-checks` with a documented comment explaining the executor-name-string usage. The target map SHALL include the Maven targets `run`, `serve`, `start`, `stop`, `build`, `test`, `clean` and `install-dependencies`, and the Gradle targets `run`, `serve`, `build`, `test` and `clean`; the Gradle map SHALL NOT include `start`, `stop` or `install-dependencies`.

#### Scenario: Maven targets

- **WHEN** the target map for `maven-build` is read
- **THEN** it exposes the eight documented targets with the documented phases or executors

#### Scenario: Gradle targets

- **WHEN** the target map for `gradle-build` is read
- **THEN** it exposes the five documented targets and does not expose `start`, `stop` or `install-dependencies`

#### Scenario: Target shape is consistent

- **WHEN** any target entry is inspected
- **THEN** it exposes a valid executor, and optional properties such as `taskName`, `options` or `dependsOn` follow the documented shape for that executor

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