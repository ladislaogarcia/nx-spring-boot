## Requirements

### Requirement: Generator imports resolve correctly with fixed TypeScript paths
The project generator SHALL import all dependencies from `@libs/*` without module resolution errors.

#### Scenario: All lib imports resolve
- **WHEN** generator.ts imports from `@libs/initializr/client`, `@libs/initializr/types`, `@libs/zip/extractor`, `@libs/zip/validator`, `@libs/nx/targets`, `@libs/naming/naming`
- **THEN** TypeScript compiles without TS2307 errors

### Requirement: Generator handles ResolveSelectionsOptions correctly
The generator SHALL pass correct options to resolveSelections function.

#### Scenario: Non-interactive mode passes all options
- **WHEN** generator runs with explicit CLI flags
- **THEN** resolveSelections called with all provided options, unspecified use Initializr defaults

#### Scenario: Interactive mode resolves selections
- **WHEN** generator runs interactively
- **THEN** prompts user for each option, then calls resolveSelections with user choices

### Requirement: Generator validation runs before Tree writes
The generator SHALL perform all validations (input, conflicts, metadata, ZIP) before writing to Nx Tree.

#### Scenario: No writes on validation failure
- **WHEN** generator input validation fails
- **THEN** no Tree.write() calls made, error thrown

### Requirement: ZIP validation includes Maven/Gradle coordinate checks
The generator SHALL validate extracted project matches expected groupId/artifactId.

#### Scenario: Maven coordinates validated
- **WHEN** Maven project extracted
- **THEN** validator confirms groupId/artifactId in pom.xml match selections

#### Scenario: Gradle coordinates validated
- **WHEN** Gradle project extracted
- **THEN** validator confirms project structure matches selections