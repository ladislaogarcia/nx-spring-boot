## Requirements

### Requirement: targets.ts is properly exported from index.ts
The nx-target-generator library SHALL export getTargetsForBuildTool from targets.ts via index.ts.

#### Scenario: Target generator importable
- **WHEN** importing `{ getTargetsForBuildTool } from '@libs/nx/targets'`
- **THEN** TypeScript compiles without "Cannot find module '@libs/nx/targets'" error

### Requirement: Cross-platform wrapper commands use correct paths
The target generator SHALL generate targets that use wrapper scripts correctly on both Windows and Unix.

#### Scenario: Maven targets use mvnw/mvnw.cmd
- **WHEN** getTargetsForBuildTool("maven") called
- **THEN** commands use `./mvnw` (Unix) and `mvnw.cmd` (Windows) appropriately

#### Scenario: Gradle targets use gradlew/gradlew.bat
- **WHEN** getTargetsForBuildTool("gradle") called
- **THEN** commands use `./gradlew` (Unix) and `gradlew.bat` (Windows) appropriately