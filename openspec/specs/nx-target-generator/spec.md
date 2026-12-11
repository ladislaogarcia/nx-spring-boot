# nx-target-generator

## Purpose

TBD - specification derived from archived change.

## Requirements

### Requirement: Generate Maven targets per SPEC §8
The target generator SHALL return Maven target configurations for: run, serve, start, stop, build, test, clean, install-dependencies.

#### Scenario: run target uses spring-boot:run
- **WHEN** Maven project generated
- **THEN** run target command = `./mvnw spring-boot:run`

#### Scenario: serve target delegates to run
- **WHEN** Maven project generated
- **THEN** serve target has dependency on run target; no command of its own

#### Scenario: start/stop targets use spring-boot:start/stop
- **WHEN** Maven project generated
- **THEN** start = `./mvnw spring-boot:start`; stop = `./mvnw spring-boot:stop`

#### Scenario: build target uses package
- **WHEN** Maven project generated
- **THEN** build target command = `./mvnw package`

#### Scenario: test target uses test
- **WHEN** Maven project generated
- **THEN** test target command = `./mvnw test`

#### Scenario: clean target uses clean
- **WHEN** Maven project generated
- **THEN** clean target command = `./mvnw clean`

#### Scenario: install-dependencies target uses install
- **WHEN** Maven project generated
- **THEN** install-dependencies target command = `./mvnw install`

### Requirement: Generate Gradle targets per SPEC §8
The target generator SHALL return Gradle target configurations for: run, serve, build, test, clean (no start/stop/install-dependencies).

#### Scenario: run target uses bootRun
- **WHEN** Gradle project generated
- **THEN** run target command = `./gradlew bootRun`

#### Scenario: serve target delegates to run
- **WHEN** Gradle project generated
- **THEN** serve target has dependency on run target; no command of its own

#### Scenario: build target uses build
- **WHEN** Gradle project generated
- **THEN** build target command = `./gradlew build`

#### Scenario: test target uses test
- **WHEN** Gradle project generated
- **THEN** test target command = `./gradlew test`

#### Scenario: clean target uses clean
- **WHEN** Gradle project generated
- **THEN** clean target command = `./gradlew clean`

#### Scenario: No start/stop/install-dependencies for Gradle
- **WHEN** Gradle project generated
- **THEN** no start, stop, or install-dependencies targets created

### Requirement: Cross-platform wrapper commands
The target generator SHALL use wrapper scripts that work on Windows and Unix.

#### Scenario: Maven wrapper commands work on Windows
- **WHEN** target executed on Windows
- **THEN** `mvnw.cmd` used correctly

#### Scenario: Maven wrapper commands work on Unix
- **WHEN** target executed on Unix
- **THEN** `mvnw` (executable) used correctly

#### Scenario: Gradle wrapper commands work on Windows
- **WHEN** target executed on Windows
- **THEN** `gradlew.bat` used correctly

#### Scenario: Gradle wrapper commands work on Unix
- **WHEN** target executed on Unix
- **THEN** `gradlew` (executable) used correctly


