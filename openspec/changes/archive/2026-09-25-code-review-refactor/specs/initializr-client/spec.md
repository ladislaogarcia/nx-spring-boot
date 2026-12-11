## Requirements

### Requirement: ResolveSelectionsOptions type is exported
The `ResolveSelectionsOptions` type SHALL be exported from the initializr client for consumers to use when calling `resolveSelections`.

#### Scenario: Type available for import
- **WHEN** consumer imports `{ ResolveSelectionsOptions } from '@libs/initializr/client'`
- **THEN** TypeScript compiles without "has no exported member named 'ResolveSelectionsOptions'" error

#### Scenario: Type matches resolveSelections parameter
- **WHEN** resolveSelections() called with ResolveSelectionsOptions object
- **THEN** all option fields (projectPath, projectType, buildTool, language, bootVersion, packaging, javaVersion, propertiesFormat, dependencies, groupId, artifactId, packageName) accepted

## Requirements

### Requirement: clearMetadataCache function is exported
The `clearMetadataCache` function SHALL be exported to allow manual cache invalidation.

#### Scenario: Cache can be cleared
- **WHEN** clearMetadataCache() called
- **THEN** subsequent fetchInitializrMetadata() makes new network request