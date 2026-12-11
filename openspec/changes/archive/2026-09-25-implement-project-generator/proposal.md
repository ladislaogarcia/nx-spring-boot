## Why

The `@ladislaogarcia/nx-spring-boot` plugin currently only exposes a `preset` generator that creates empty Nx libraries. The documentation (SPECIFICATION.md, INSTRUCTIONS.md, README.md) describes a `project` generator for creating Spring Boot applications from Spring Initializr metadata, but this generator does not exist in the codebase. This change implements the missing `project` generator to align implementation with documented functionality.

## What Changes

- Add `project` generator to `@ladislaogarcia/nx-spring-boot` package
- Expose `project` in `generators.json` (public), remove `preset` from public exposure (make private/internal)
- Implement Spring Initializr client for metadata fetching and parsing
- Implement interactive prompts for project configuration (path, project type, language, Boot version, groupId, artifactId, packaging, properties format, Java version, dependencies)
- Implement ZIP download, extraction, validation, and flattening
- Generate Nx project configuration with targets for Maven/Gradle (run, serve, start, stop, build, test, clean, install-dependencies)
- Implement naming utilities (artifactId normalization, packageName derivation)
- Add comprehensive unit and integration tests
- Update version to 0.1.0 with v0.1.0 tag

## Capabilities

### New Capabilities

- `spring-boot-project-generator`: Core generator that creates Spring Boot applications from Spring Initializr metadata, including interactive and non-interactive modes
- `initializr-client`: HTTP client and metadata parser for Spring Initializr API (GET / with Accept: application/vnd.initializr.v2.3+json)
- `naming-utilities`: Deterministic artifactId normalization (kebab-case) and packageName derivation (Java conventions) from groupId + artifactId
- `zip-handler`: Starter ZIP download, extraction, validation (per SPEC §7), and single-root-directory flattening
- `nx-target-generator`: Nx target generation for Maven/Gradle projects aligned with SPEC §8 (run, serve, start, stop, build, test, clean, install-dependencies)

### Modified Capabilities

- (none - this is a new generator, no existing capabilities modified)

## Impact

- **packages/nx-spring-boot/src/**: New generator structure under `generators/project/`
- **packages/nx-spring-boot/generators.json**: Add `project` generator, remove `preset` from public exposure
- **packages/nx-spring-boot/src/index.ts**: Export `projectGenerator`
- **packages/nx-spring-boot/project.json**: Build assets include new generator files
- **packages/nx-spring-boot-e2e/**: Add integration test for `project` generator
- **Documentation**: Update README.md, QUICKSTART.md if CLI usage changes
- **Version**: Bump to 0.1.0 in root package.json and both publishable packages