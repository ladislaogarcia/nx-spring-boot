# zip-handler

## Purpose

TBD - specification derived from archived change.

## Requirements

### Requirement: Download starter ZIP to temporary directory
The ZIP handler SHALL download the starter ZIP from the Initializr `*-project` link to a temporary directory.

#### Scenario: Successful download
- **WHEN** downloadZip() called with valid URL
- **THEN** ZIP streamed to temp file; returns temp file path

#### Scenario: Download failure handled
- **WHEN** network error or HTTP error during download
- **THEN** controlled error; temp file cleaned up

#### Scenario: Cleanup on error
- **WHEN** any error occurs during download or extraction
- **THEN** temporary files removed

### Requirement: Extract ZIP and flatten single root directory
The ZIP handler SHALL extract the ZIP and if it contains exactly one root directory, flatten its contents to the destination.

#### Scenario: Single root directory flattened
- **WHEN** ZIP contains `demo/pom.xml`, `demo/src/...`
- **THEN** extracted destination contains `pom.xml`, `src/...` directly

#### Scenario: No root directory (flat ZIP) preserved
- **WHEN** ZIP contains `pom.xml`, `src/...` at root
- **THEN** extracted destination contains same structure

#### Scenario: Multiple root directories preserved as-is
- **WHEN** ZIP contains `project1/`, `project2/`
- **THEN** extracted destination contains both directories

### Requirement: Validate extracted project per SPEC §7
The ZIP handler SHALL validate: ZIP can be opened; Maven has pom.xml + mvnw; Gradle has build.gradle + gradlew; supported source root exists; Maven coordinates match; JAR/WAR supported.

#### Scenario: Maven project validation
- **WHEN** Maven project extracted
- **THEN** validator confirms: pom.xml exists, mvnw/mvnw.cmd exist, src/main/java|kotlin|groovy exists, groupId/artifactId in pom.xml

#### Scenario: Gradle project validation
- **WHEN** Gradle project extracted
- **THEN** validator confirms: build.gradle|build.gradle.kts exists, gradlew/gradlew.bat exist, src/main/java|kotlin|groovy exists

#### Scenario: JAR packaging validated
- **WHEN** JAR packaging selected
- **THEN** validator confirms packaging element in pom.xml or Gradle config

#### Scenario: WAR packaging validated
- **WHEN** WAR packaging selected
- **THEN** validator confirms packaging element is war


