# test-coverage

## Purpose

TBD - specification derived from archived change.

## Requirements

### Requirement: Unit tests cover Initializr client and metadata parsing
The test suite SHALL include unit tests for fetchInitializrMetadata, resolveSelections, getProjectZipUrl, and metadata parsing functions.

#### Scenario: fetchInitializrMetadata returns typed metadata
- **WHEN** fetchInitializrMetadata() called with mocked HTTP response
- **THEN** returns InitializrMetadata with types, buildTools, languages, packagings, javaVersions, dependencies

#### Scenario: resolveSelections resolves all options correctly
- **WHEN** resolveSelections() called with partial options
- **THEN** returns ResolvedSelections with all fields populated using Initializr defaults

#### Scenario: getProjectZipUrl returns correct project link
- **WHEN** getProjectZipUrl() called with Maven project selections
- **THEN** returns URL from maven-project link

### Requirement: Unit tests cover naming utilities
The test suite SHALL include unit tests for normalizeArtifactId, derivePackageName, validatePackageName, and legalizePackageComponent.

#### Scenario: normalizeArtifactId handles various inputs
- **WHEN** normalizeArtifactId() called with "Customer_Service", "MyProject", "my__project--name", "-my-project-"
- **THEN** returns "customer-service", "my-project", "my-project-name", "my-project" respectively

#### Scenario: derivePackageName combines groupId and artifactId
- **WHEN** derivePackageName("com.acme", "orders-api") called
- **THEN** returns "com.acme.ordersapi"

#### Scenario: validatePackageName rejects invalid packages
- **WHEN** validatePackageName("com.acme.123invalid") called
- **THEN** returns { valid: false, error: "Invalid package name segment: 123invalid..." }

#### Scenario: validatePackageName accepts valid packages
- **WHEN** validatePackageName("com.acme.orders") called
- **THEN** returns { valid: true }

### Requirement: Unit tests cover ZIP handler
The test suite SHALL include unit tests for downloadZip, extractAndFlatten, cleanupTempDir, validateExtractedProject.

#### Scenario: extractAndFlatten flattens single root directory
- **WHEN** extractAndFlatten() called with ZIP containing "demo/pom.xml"
- **THEN** extracted files at root level without "demo/" prefix

#### Scenario: validateExtractedProject validates Maven projects
- **WHEN** validateExtractedProject() called with Maven project extraction
- **THEN** returns { valid: true, buildTool: "maven", errors: [] }

#### Scenario: validateExtractedProject validates Gradle projects
- **WHEN** validateExtractedProject() called with Gradle project extraction
- **THEN** returns { valid: true, buildTool: "gradle", errors: [] }

### Requirement: Unit tests cover Nx target generator
The test suite SHALL include unit tests for getTargetsForBuildTool for both Maven and Gradle.

#### Scenario: getTargetsForBuildTool returns Maven targets
- **WHEN** getTargetsForBuildTool("maven") called
- **THEN** returns run, serve, start, stop, build, test, clean, install-dependencies with correct commands

#### Scenario: getTargetsForBuildTool returns Gradle targets
- **WHEN** getTargetsForBuildTool("gradle") called
- **THEN** returns run, serve, build, test, clean (no start/stop/install-dependencies)

#### Scenario: serve target delegates to run
- **WHEN** getTargetsForBuildTool() called for any build tool
- **THEN** serve target has dependsOn: ["run"] and no command

### Requirement: Unit tests cover project generator flow
The test suite SHALL include unit tests for projectGenerator with Tree mock for atomic validation.

#### Scenario: Generator validates inputs before writes
- **WHEN** projectGenerator() called with existing path
- **THEN** throws error before any Tree writes

#### Scenario: Generator creates correct project structure
- **WHEN** projectGenerator() called with valid options (mocked metadata, ZIP)
- **THEN** writes correct files to Tree, adds project configuration


