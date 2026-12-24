# test-coverage

## Purpose

Unit and smoke-test coverage for the Initializr client, naming utilities, ZIP handler, Nx target configuration, and generator, plus generator-config and package-installation checks.

## Requirements

### Requirement: Initializr client tests

`libs/initializr/src/lib/client.test.ts` SHALL cover the `InitializrClient` behavior through its facades: metadata normalization, fetching/caching, selection resolution, ZIP URL construction, and cache clearing.

#### Scenario: Metadata normalization
- **WHEN** a trimmed Initializr payload is normalized
- **THEN** only project entries become types (with build/dialect lifted and defaults marked), build tools are present, dependency groups are unwrapped, and an empty payload yields empty arrays

#### Scenario: Fetch and cache
- **WHEN** metadata is fetched with a mocked HTTP response
- **THEN** it normalizes and caches the result, concurrent callers share one request, and a second call performs no network request

#### Scenario: Fetch errors
- **WHEN** the response is not an object, the network rejects, or HTTP returns an error status
- **THEN** the promise rejects with the corresponding error message

#### Scenario: Resolution defaults and overrides
- **WHEN** resolution is called with partial or complete options
- **THEN** omitted values use Initializr defaults, explicit values override them, the project type is derived from build tool/language, unknown ids and unsupported combinations throw, and artifactId/packageName are derived from the path/group/artifact

#### Scenario: ZIP URL
- **WHEN** a complete selection set is passed
- **THEN** the URL contains every parameter, with comma-encoded dependencies and `configurationFileFormat` for the properties format

#### Scenario: Cache clearing
- **WHEN** the cache is cleared and metadata is fetched again
- **THEN** a new network request is made

### Requirement: Naming utility tests

`libs/naming/src/lib/naming.test.ts` SHALL cover `normalizeArtifactId`, `derivePackageName`, and `validatePackageName`, including the discriminated union result.

#### Scenario: ArtifactId normalization
- **WHEN** a table of inputs is normalized (separators, camelCase, repeated/leading/trailing separators, uppercase, digits, special characters, empty/separator-only input)
- **THEN** each maps to the expected kebab-case and the function is idempotent

#### Scenario: Package derivation
- **WHEN** groupId/artifact pairs are derived
- **THEN** the result is lowercased, every separator in the artifactId (including `_` and `.`) is removed, and the groupId is lowercased

#### Scenario: Package validation
- **WHEN** valid packages (including underscore/digit segments) and invalid packages (empty, one part, leading digit, invalid characters, Java keywords/restricted literals/lone underscore) are validated
- **THEN** valid input returns `{ valid: true }` and invalid input returns `{ valid: false, error }` with the expected message

### Requirement: ZIP handler tests

`libs/zip/src/lib/extractor.test.ts` SHALL cover `downloadZip`, `extractAndFlatten`, and `cleanupTempDir`. `libs/zip/src/lib/validator.test.ts` SHALL cover `validateExtractedProject` for Maven and Gradle, including missing files/coordinates and optional Gradle name.

#### Scenario: ZIP download
- **WHEN** a valid URL is downloaded
- **THEN** the response body is written to a temp file and the path is returned; HTTP and network errors reject

#### Scenario: Extraction and flattening
- **WHEN** an archive has one root directory, multiple roots, a root with files plus a directory, or no build file
- **THEN** it flattens the single root, preserves the other layouts, and throws for an unrecognized ZIP

#### Scenario: Zip-slip protection
- **WHEN** an archive entry escapes the extraction directory
- **THEN** extraction is rejected before writing and the extraction directory is cleaned

#### Scenario: Cleanup
- **WHEN** `cleanupTempDir` is called on an existing or missing directory
- **THEN** it removes the directory recursively/force or does nothing without throwing

#### Scenario: Maven validation
- **WHEN** a Maven extraction has valid wrappers/pom/source root/coordinates or is missing one of them, has mismatched coordinates, or has missing coordinates
- **THEN** the result is valid only when all checks pass, with the expected error messages otherwise

#### Scenario: Gradle validation
- **WHEN** a Gradle extraction uses `.gradle` or `.gradle.kts`, has valid wrappers/build file/source root/group, has a group mismatch, has a missing group, or has only a group (no name)
- **THEN** the result is valid for the valid/optional-name cases and reports the expected error for missing/invalid group; a name/artifact mismatch is not required to fail when `name` is absent

#### Scenario: Empty extraction
- **WHEN** the extracted file list is empty
- **THEN** validation returns the `ZIP is empty` error

### Requirement: Generator and generator-configuration tests

`packages/nx-spring-boot/src/generator.test.ts` SHALL cover input validation, non-interactive resolution, archive/copy/cleanup, project registration, and the interactive prompt order using typed fakes for the generator ports and a real temporary directory for the archive. `packages/nx-spring-boot/generators.spec.ts` SHALL validate `generators.json`.

#### Scenario: Input validation
- **WHEN** the target path or Nx project name already exists, or an explicit packageName/artifactId is invalid
- **THEN** the generator throws before any Tree writes

#### Scenario: Non-interactive mode
- **WHEN** options are provided
- **THEN** they are passed to resolution (numeric versions coerced to strings), no prompts occur when all selections are provided, and omitted values use defaults

#### Scenario: Archive copy and cleanup
- **WHEN** a valid project is generated
- **THEN** the archive URL is downloaded, files are copied into the Tree with POSIX paths, the project configuration is registered with targets, and the ZIP/extraction directories are cleaned on success

#### Scenario: Validation failure cleanup
- **WHEN** ZIP validation fails
- **THEN** the generator throws `ZIP validation failed` and cleans the ZIP temp directory

#### Scenario: Interactive prompts
- **WHEN** the generator runs with only a name
- **THEN** prompts appear in the order projectType, bootVersion, packaging, propertiesFormat, javaVersion, dependencies, groupId, artifactId, packageName, and the build tool/language are derived from the selected project type

#### Scenario: Generators configuration
- **WHEN** `generators.json` is inspected
- **THEN** it exists, is valid JSON, exposes only the `project` generator (no `preset`), and has the expected factory/schema/description

### Requirement: Coverage gaps and smoke tests

The suite SHALL NOT claim coverage that its tests do not provide. The full Maven/Gradle target map, file copying, project prompting and schema validation SHALL be covered by dedicated tests as defined in the `test-suite` capability. E2E tests SHALL remain installation smoke checks and SHALL run as an Nx project.

#### Scenario: E2E installation smoke test
- **WHEN** the e2e suite runs
- **THEN** it installs the built plugin/creator in a temporary workspace and verifies the package is present via `npm ls`, without asserting full generation behavior.

#### Scenario: Dedicated coverage replaces the old gap
- **WHEN** the test target runs
- **THEN** the complete target map, `copyProjectToTree`, project prompting and schema validation are asserted by their dedicated tests, and the old statement that no dedicated target-map test exists is no longer true.