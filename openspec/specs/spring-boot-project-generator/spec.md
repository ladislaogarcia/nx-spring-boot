# spring-boot-project-generator

## Purpose

Generate a Spring Boot application into an Nx workspace: resolve selections against Initializr, download/extract/validate the starter ZIP, copy it into the Nx Tree, and register the project with build targets. The implementation is `SpringBootProjectGenerator` with injected ports; the public Nx generator is a bound singleton export.

## Requirements

### Requirement: Public Nx generator

The `@ladislaogarcia/nx-spring-boot` package SHALL expose a `project` generator in `generators.json` (factory `./generator`, schema `./schema.json`, description "Create a Spring Boot application from Spring Initializr", standalone layout) and SHALL NOT expose a `preset` generator. The schema SHALL require `name` and reject additional properties, and SHALL declare the selection options plus optional `packageName`. The runtime interactive flow is implemented by the generator; the schema declares the options.

#### Scenario: Generator appears in Nx generator list
- **WHEN** user runs `nx list @ladislaogarcia/nx-spring-boot`
- **THEN** output includes the `project` generator with its description

#### Scenario: No preset generator
- **WHEN** user runs `nx list @ladislaogarcia/nx-spring-boot`
- **THEN** output does NOT include a `preset` generator

#### Scenario: Generator configuration is valid
- **WHEN** `generators.json` is inspected
- **THEN** it exposes only `project`, with factory `./generator`, schema `./schema.json`, and a description

### Requirement: Injectable generator and bound singleton export

`SpringBootProjectGenerator` SHALL accept `GeneratorDependencies` (`InitializrGateway`, `ArchiveGateway`, `Prompter`) through its constructor and orchestrate input validation, selection resolution, ZIP download/validation, copying to the Tree, temporary-directory cleanup, project registration, and file formatting. The package SHALL export `projectGenerator` as the bound `generate` method of a singleton instance created with production adapters (`InitializrClient.getInstance()`, the `@libs/zip` helpers, and `inquirerPrompter`), and SHALL default-export the same bound function so it can be used directly as an Nx generator without losing `this`.

#### Scenario: Injected dependencies are used
- **WHEN** the generator is constructed with fake ports
- **THEN** those fakes are used and no module mocking is required

#### Scenario: Production uses the singleton client
- **WHEN** the default generator runs
- **THEN** its Initializr gateway is the shared `InitializrClient` singleton, so metadata caching is shared

#### Scenario: Bound export retains `this`
- **WHEN** `projectGenerator` is called as a plain function
- **THEN** it still runs the generator method with the correct instance

### Requirement: Interactive prompts when no selections are provided

When none of the eleven selection options (`projectType`, `buildTool`, `language`, `bootVersion`, `packaging`, `javaVersion`, `propertiesFormat`, `dependencies`, `groupId`, `artifactId`, `packageName`) is provided, the generator SHALL prompt in this order: Project Type, Spring Boot Version, Packaging, Properties Format, Java Version, Dependencies (checkbox, at least one), Group ID, Artifact ID, Package Name (optional, default derived).

- Project Type displays the metadata type `name` values and falls back to `maven-project`.
- Boot Version uses the metadata default (the prompter requires a default).
- Packaging falls back to `jar`; Properties Format to `properties`; Java Version to `17`.
- Build Tool and Language are NOT prompted: they are derived from the selected project type as `<build>-build` and its dialect.
- Group ID defaults to `com.example` and is validated as dot-separated segments starting with a letter and containing letters, digits, or underscores (case-insensitive).
- Artifact ID defaults to `normalizeArtifactId(identity.name)` and must equal its normalized kebab-case form.
- Package Name defaults to `derivePackageName(groupId, artifactId)`; it is optional (empty keeps the default) and is validated with `validatePackageName`.

#### Scenario: Prompt order and derivation
- **WHEN** the generator runs interactively with only a name
- **THEN** prompts appear in the order above and the resolved build tool/language come from the selected project type

#### Scenario: Friendly labels
- **WHEN** the user selects Project Type or a dependency
- **THEN** choices display metadata `name` values, with dependencies labeled `<name> (<group>)`

#### Scenario: Dependency selector
- **WHEN** the user reaches Dependencies
- **THEN** the list is searchable/multiselect, and at least one dependency must be selected

#### Scenario: Input defaults and validation
- **WHEN** the user accepts defaults or edits Artifact ID/Package Name
- **THEN** Artifact ID defaults to the normalized path name and Package Name to the derived groupId/artifactId, with validation errors reported instead of silent rewrites

#### Scenario: Any selection option disables prompts
- **WHEN** at least one selection option is provided (note: an empty `dependencies` array counts as provided)
- **THEN** the generator runs non-interactively and prompts for nothing

### Requirement: Non-interactive resolution

When at least one selection option is provided, the generator SHALL pass the provided options to `InitializrClient.resolve`, coercing numeric `bootVersion`/`javaVersion` to strings, and SHALL use Initializr defaults for omitted values. It SHALL NOT prompt. The path is `options.name` (backslashes normalized to `/`), defaulting to `apps/demo` when called directly without a name; the Nx schema requires `name`.

#### Scenario: Provided options reach resolution
- **WHEN** options are provided and the generator runs
- **THEN** one resolution request contains those values and the project path

#### Scenario: Numeric versions are strings
- **WHEN** `javaVersion` (or `bootVersion`) is a number
- **THEN** resolution receives it as a string

#### Scenario: Defaults fill omitted values
- **WHEN** only some options are provided
- **THEN** omitted selections use the Initializr defaults and explicit values override them

### Requirement: Validation before Tree writes

The generator SHALL validate, before any Tree write: the target path does not exist; no Nx project with the derived name exists; a non-empty explicit `packageName` passes `validatePackageName`; and a non-empty explicit `artifactId` equals `normalizeArtifactId(artifactId)`. It SHALL then download, extract, and validate the extracted project against the resolved groupId/artifactId before copying. Invalid input or an invalid ZIP SHALL throw and leave the Tree unchanged.

#### Scenario: Existing path conflict
- **WHEN** the target path already exists in the workspace
- **THEN** it throws `Path "<path>" already exists in workspace` before writes

#### Scenario: Existing Nx project conflict
- **WHEN** an Nx project with the derived name already exists
- **THEN** it throws `Nx project "<name>" already exists` before writes

#### Scenario: Invalid explicit packageName
- **WHEN** an explicit `packageName` is invalid (including a Java keyword or restricted literal)
- **THEN** it throws `Invalid packageName: <reason>` before writes

#### Scenario: Non-kebab artifactId
- **WHEN** an explicit `artifactId` is not already normalized kebab-case
- **THEN** it throws `artifactId must be lowercase kebab-case` before writes

#### Scenario: Invalid ZIP validation
- **WHEN** the extracted project fails validation
- **THEN** it throws `ZIP validation failed` with the validation errors and writes no project files

#### Scenario: Failure after the first write is not rolled back
- **WHEN** copying succeeds but project registration or formatting fails
- **THEN** the copied files remain in the Tree; the generator does not roll them back

Known gap: an empty-string `packageName` or `artifactId` is falsy, so the generator skips its validation and passes it to resolution; the current tests do not cover that case.

### Requirement: Workspace-relative project path

The generator SHALL validate `name` before any Tree write, prompt, download, or resolution, and SHALL reject a path that is absolute, contains `.` or `..` segments, or contains empty path segments. Backslashes SHALL be normalized to `/` before validation, so Windows separators cannot be used to escape the workspace. A valid path SHALL be POSIX-relative, normalized, and used as the project root and Nx project name source.

#### Scenario: Parent traversal is rejected
- **WHEN** `name` is `../outside` or `apps/../../outside`
- **THEN** it throws an `Invalid project path` error and no resolution, download, or Tree write occurs

#### Scenario: Absolute paths are rejected
- **WHEN** `name` is `/tmp/outside` or `C:\outside`
- **THEN** it throws an `Invalid project path` error and no Tree write occurs

#### Scenario: Non-normalized segments are rejected
- **WHEN** `name` contains a `.` segment, a `..` segment, or an empty segment (for example `apps/./demo` or `apps//demo`)
- **THEN** it throws an `Invalid project path` error before any Tree write

#### Scenario: Valid workspace-relative path is accepted
- **WHEN** `name` is `apps/demo` or `services/orders/api`
- **THEN** the generator uses it as the project path and registers the Nx project there

### Requirement: Copy, cleanup, registration, and formatting

After ZIP validation, the generator SHALL copy all files from the extracted project root into the Nx Tree at the project path using POSIX-relative paths, clean the extraction directory in a `finally`, register the project with `root`, `projectType: application`, `sourceRoot: <path>/src`, and targets from `getTargetsForBuildTool(validation.buildTool)`, and format the Tree.

#### Scenario: Files are copied with POSIX paths
- **WHEN** a valid project is generated
- **THEN** the Tree contains the starter files at the project path and the copied paths use `/`

#### Scenario: Project configuration is registered
- **WHEN** generation succeeds
- **THEN** the project has the derived name, the target root, `projectType: application`, `sourceRoot: <path>/src`, and targets defined

#### Scenario: Cleanup on success
- **WHEN** generation succeeds
- **THEN** both the ZIP temp directory and the extraction directory are cleaned

#### Scenario: Cleanup on validation failure
- **WHEN** ZIP validation fails
- **THEN** the ZIP temp directory is cleaned; the extraction directory is not yet cleaned because the copy never runs (see cleanup scope)

#### Scenario: Cleanup on copy failure
- **WHEN** copying fails after extraction
- **THEN** the extraction directory is cleaned in the `finally`

### Requirement: Temporary-directory cleanup scope

The generator SHALL clean the ZIP temp directory (the parent of the downloaded ZIP) in a `finally` after download/extract/validation, including validation failure. It SHALL clean the extraction directory in a `finally` after copying, including copy failure. If extraction fails before `extractAndFlatten` returns the result, the generator cannot clean that directory; the extraction helper cleans it only when it detects a zip-slip entry before extracting. `cleanupTempDir` removes a directory recursively/force when it exists and does not throw when it does not.

#### Scenario: Idempotent cleanup
- **WHEN** `cleanupTempDir` is called on an existing directory
- **THEN** it removes it recursively/force

#### Scenario: Cleanup of a missing directory
- **WHEN** `cleanupTempDir` is called on a directory that does not exist
- **THEN** it does not throw

### Requirement: Generated structure and targets

The generator SHALL copy the validated starter's contents and register the Nx project; it does not author the starter's build files. For Maven, the generator SHALL also create or update a root POM aggregator that includes the generated module, because the Maven executor resolves the workspace reactor from the root POM. The generated Nx project configuration SHALL use `projectType: application` and the targets for the detected build tool. Maven projects carry run, serve, start, stop, build, test, clean, and install-dependencies; Gradle projects carry run, serve, build, test, and clean; `serve` depends on `run` and has no command of its own. Target details are defined by the Nx target generator.

#### Scenario: Maven project structure
- **WHEN** a Maven JAR starter is generated
- **THEN** the copied project contains the starter's Maven build file, wrappers, and `src` layout, and the generator adds `project.json`

#### Scenario: Gradle project structure
- **WHEN** a Gradle Kotlin starter is generated
- **THEN** the copied project contains the starter's Gradle build file, wrappers, and `src` layout, and the generator adds `project.json`

#### Scenario: Maven targets
- **WHEN** a Maven project is generated
- **THEN** the registered targets are the Maven set, including `install-dependencies`

#### Scenario: Maven root aggregator is created
- **WHEN** a Maven project is generated in a workspace without a root aggregator
- **THEN** the generator creates `pom.xml` with packaging `pom` and a `<module>` pointing to the generated project path

#### Scenario: Existing Maven aggregator is updated
- **WHEN** a Maven project is generated in a workspace whose root POM is an aggregator
- **THEN** the generator adds the module without duplicating an entry that is already present

#### Scenario: Non-aggregator root POM is not modified
- **WHEN** a Maven project is generated and the root POM is not an aggregator
- **THEN** the generator leaves the root POM unchanged

#### Scenario: Gradle targets
- **WHEN** a Gradle project is generated
- **THEN** the registered targets are the Gradle set without start/stop/install-dependencies

#### Scenario: serve delegates to run
- **WHEN** either project type is generated
- **THEN** `serve` depends on `run` and has no command of its own