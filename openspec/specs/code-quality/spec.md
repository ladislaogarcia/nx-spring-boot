# code-quality

## Purpose

TBD - specification derived from archived change.

## Requirements

### Requirement: TypeScript configuration uses correct module resolution paths
The project SHALL configure TypeScript paths to resolve `@libs/*` imports from built dist outputs rather than source files.

#### Scenario: Lib imports resolve from dist
- **WHEN** building `@ladislaogarcia/nx-spring-boot` package
- **THEN** `@libs/initializr/*`, `@libs/naming/*`, `@libs/zip/*`, `@libs/nx/*` resolve from `dist/` outputs

#### Scenario: No TS6059 rootDir errors
- **WHEN** compiling the main package
- **THEN** no "File is not under rootDir" errors for lib source files

### Requirement: All libraries build successfully with proper exports
Each library SHALL build and export its public API via index.ts with correct declaration files.

#### Scenario: initializr library builds and exports
- **WHEN** running `nx build initializr`
- **THEN** dist/libs/initializr/src/index.d.ts contains all public exports

#### Scenario: naming library builds and exports
- **WHEN** running `nx build nx-spring-boot-naming`
- **THEN** dist/nx-spring-boot/naming/src/index.d.ts contains naming utilities

#### Scenario: zip library builds and exports
- **WHEN** running `nx build nx-spring-boot-zip`
- **THEN** dist/nx-spring-boot/zip/src/index.d.ts contains zip handler exports

#### Scenario: nx library builds and exports
- **WHEN** running `nx build nx-spring-boot-nx`
- **THEN** dist/nx-spring-boot/nx/src/index.d.ts contains target generator exports

### Requirement: No placeholder test files in libraries
Libraries SHALL NOT contain placeholder test files (nx-spring-boot-*.spec.ts) that test nothing.

#### Scenario: Placeholder tests removed or replaced
- **WHEN** inspecting lib source directories
- **THEN** no nx-spring-boot-*.spec.ts files exist, or they contain meaningful tests


