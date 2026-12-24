# zip-handler

## Purpose

Download a starter ZIP, extract and flatten it safely, detect its build tool, validate the extracted project's required files and coordinates, and clean temporary directories.

## Requirements

### Requirement: Download the starter ZIP

`downloadZip(url)` SHALL fetch the URL, create a temporary directory, write the response body to `<tempdir>/project.zip`, and return that path. A non-ok HTTP response SHALL throw `Failed to download ZIP: <status> <statusText>`; a network rejection SHALL propagate. The helper performs the fetch before creating the temp directory, so HTTP/network failures have no temp file to clean; a failure after the temp directory is created (for example writing the body) can leave that directory behind.

#### Scenario: Successful download
- **WHEN** `downloadZip` is called with a valid URL
- **THEN** the ZIP body is written to a temp `project.zip` and its path is returned

#### Scenario: HTTP error
- **WHEN** the endpoint returns a non-ok response
- **THEN** it rejects with the status/statusText message and no temp directory is created

#### Scenario: Network error
- **WHEN** the fetch rejects
- **THEN** it rejects with the original error and no temp directory is created

### Requirement: Extract and flatten a single root directory

`extractAndFlatten(zipPath)` SHALL create a temporary extraction directory, reject any entry that resolves outside it (zip-slip) before extracting (cleaning the extraction directory in that case), extract the archive, and determine the project root. It SHALL flatten only when the extraction root's sole entry is a directory; if the root has files alongside a directory, multiple roots, or no directory, the extraction root itself is the project root. It SHALL detect Maven (`pom.xml`) or Gradle (`build.gradle`/`build.gradle.kts`) and throw `Unrecognised project ZIP at <projectRoot>: no pom.xml, build.gradle or build.gradle.kts found` when no build file exists. It SHALL return `{ projectRoot, extractDir, buildTool, files }`, where `extractDir` is the temporary root (possibly above `projectRoot` when flattened) and `files` are paths relative to `projectRoot`.

#### Scenario: Single root directory flattened
- **WHEN** the archive root contains only one directory (for example `demo/`)
- **THEN** `projectRoot` is `<extractDir>/demo` and `files` are relative to it

#### Scenario: Flat ZIP preserved
- **WHEN** the archive root contains files directly (for example `pom.xml`, `src/...`)
- **THEN** `projectRoot` is the extraction root and the structure is preserved

#### Scenario: Multiple root directories preserved
- **WHEN** the archive root contains multiple directories
- **THEN** `projectRoot` is the extraction root and all entries are preserved

#### Scenario: Files alongside a directory are not flattened
- **WHEN** the archive root contains a file and a directory
- **THEN** `projectRoot` is the extraction root; the lone directory is not treated as a wrapper

#### Scenario: Gradle detection
- **WHEN** the project root contains `build.gradle` or `build.gradle.kts`
- **THEN** `buildTool` is `gradle`

#### Scenario: Unrecognized project
- **WHEN** the project root contains no recognized build file
- **THEN** extraction rejects with the unrecognized-ZIP error

#### Scenario: Zip-slip entry
- **WHEN** an entry path escapes the extraction directory
- **THEN** it rejects before extracting and cleans the extraction directory

### Requirement: Validate the extracted project

`validateExtractedProject(extracted, expectedGroupId, expectedArtifactId)` SHALL return `{ valid: true, buildTool }` or `{ valid: false, buildTool, errors }`. It SHALL reject an empty file list with `ZIP is empty`. For Maven it SHALL require both `mvnw` and `mvnw.cmd`, `pom.xml`, and one source root (`src/main/java`, `src/main/kotlin`, or `src/main/groovy`); it SHALL read the project coordinates from `pom.xml` after removing any `<parent>` block and require groupId/artifactId to match, reporting missing coordinates separately. For Gradle it SHALL require both `gradlew` and `gradlew.bat`, a build file (`build.gradle.kts` or `build.gradle`), and a source root (`src/main/kotlin`, `src/main/java`, or `src/main/groovy`); it SHALL require the `group` assignment and, only when a `name` assignment is present, require it to match the expected artifactId. A missing `name` is accepted because Initializr omits it and Gradle derives the project name from the root directory. Packaging (`jar`/`war`) is not part of this validation.

#### Scenario: Maven project validation
- **WHEN** a Maven extraction has both wrappers, `pom.xml`, a source root, and matching coordinates
- **THEN** the result is valid with `buildTool: "maven"`

#### Scenario: Missing Maven files or source root
- **WHEN** `mvnw`, `mvnw.cmd`, `pom.xml`, or a source root is missing
- **THEN** the result is invalid with the corresponding missing-item error

#### Scenario: Maven coordinates
- **WHEN** `pom.xml` has a mismatched groupId/artifactId
- **THEN** the result is invalid with the mismatch message; missing groupId/artifactId produce separate missing-coordinate errors

#### Scenario: Gradle project validation
- **WHEN** a Gradle extraction has both wrappers, a build file, a source root, and a matching `group`
- **THEN** the result is valid with `buildTool: "gradle"`

#### Scenario: Gradle optional name
- **WHEN** the build file has a matching `group` and no `name`
- **THEN** the result is valid; a present `name` that differs from the expected artifactId produces an artifactId mismatch error

#### Scenario: Missing Gradle files or group
- **WHEN** `gradlew`, `gradlew.bat`, a build file, a source root, or the `group` assignment is missing
- **THEN** the result is invalid with the corresponding error

#### Scenario: Empty extraction
- **WHEN** the extracted file list is empty
- **THEN** the result is invalid with `ZIP is empty`

### Requirement: Temporary-directory lifecycle

`cleanupTempDir(dir)` SHALL remove the directory recursively/force when it exists and do nothing without throwing when it does not. The generator SHALL clean the ZIP temp directory (the parent of the downloaded ZIP) in a `finally` after download/extract/validation, including validation failure, and SHALL clean the extraction directory in a `finally` after copying, including copy failure. If extraction fails before `extractAndFlatten` returns the result, the generator cannot clean that directory; the helper cleans it only for zip-slip. A validation failure before the copy therefore leaves the extraction directory in place.

#### Scenario: Cleanup existing directory
- **WHEN** `cleanupTempDir` is called on an existing directory
- **THEN** it removes it recursively/force

#### Scenario: Cleanup missing directory
- **WHEN** `cleanupTempDir` is called on a directory that does not exist
- **THEN** it does not throw

#### Scenario: Success cleanup
- **WHEN** generation succeeds
- **THEN** both the ZIP temp directory and the extraction directory are cleaned

#### Scenario: Validation-failure cleanup scope
- **WHEN** ZIP validation fails before the copy
- **THEN** the ZIP temp directory is cleaned and the extraction directory remains (known cleanup limitation)