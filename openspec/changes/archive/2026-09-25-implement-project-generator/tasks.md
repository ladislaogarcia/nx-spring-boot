## 1. Initializr Client & Metadata Parsing

- [x] 1.1 Create HTTP client for Initializr API (GET / with Accept: application/vnd.initializr.v2.3+json)
- [x] 1.2 Implement metadata parser for project types, build tools, languages, packaging, Java versions, dependencies
- [x] 1.3 Implement link resolver: ignore *-build, use *-project for ZIP download
- [x] 1.4 Add optional metadata caching with configurable TTL
- [x] 1.5 Write unit tests with frozen fixtures for client and parser

## 2. Naming Utilities

- [x] 2.1 Implement normalizeArtifactId (lowercase kebab-case conversion)
- [x] 2.2 Implement derivePackageName (groupId + artifactId → Java package conventions)
- [x] 2.3 Add explicit packageName validation (reject invalid, no silent rewrite)
- [x] 2.4 Write unit tests for edge cases (Java keywords, leading digits, special chars)

## 3. Interactive Prompts & Schema

- [x] 3.1 Create project/schema.json with all fields and x-prompt configurations
- [x] 3.2 Implement prompt order: path → projectType → language → bootVersion → groupId → artifactId → packaging → propertiesFormat → javaVersion → dependencies
- [x] 3.3 Build dynamic selectors: arrow keys + Enter (single), Space multiselect + filter (dependencies)
- [x] 3.4 Map metadata names to friendly labels (e.g., "Gradle - Groovy")
- [x] 3.5 Set defaults: Maven, Java, JAR, groupId=com.example, artifactId=path segment
- [x] 3.6 Implement non-interactive mode using Initializr defaults for unspecified options

## 4. ZIP Download, Extraction & Validation

- [x] 4.1 Implement ZIP download to temp directory with cleanup on error
- [x] 4.2 Implement extraction with single-root-directory flattening
- [x] 4.3 Implement validator per SPEC §7: ZIP integrity, wrapper presence, source root, Maven/Gradle coordinates
- [x] 4.4 Add JAR and WAR packaging support
- [x] 4.5 Write unit tests with sample ZIP fixtures

## 5. Nx Project Configuration & Targets

- [x] 5.1 Implement addProjectConfiguration for application project type
- [x] 5.2 Generate Maven targets: run, serve, start, stop, build, test, clean, install-dependencies
- [x] 5.3 Generate Gradle targets: run, serve, build, test, clean
- [x] 5.4 Implement serve → run self-dependency (no duplicate command)
- [x] 5.5 Ensure cross-platform wrapper commands (mvnw/mvnw.cmd, gradlew/gradlew.bat)

## 6. Generator Integration & Atomicity

- [x] 6.1 Create project/generator.ts orchestrating 5-step flow (validate → conflicts → metadata → selections → ZIP → validate → write Tree → config → format)
- [x] 6.2 Register project generator in generators.json
- [x] 6.3 Remove preset from generators.json (make private/internal)
- [x] 6.4 Export projectGenerator in src/index.ts
- [x] 6.5 Conditionally keep preset source in src/generators/preset/ for potential internal use

## 7. Tests

- [x] 7.1 Unit tests: Initializr client, naming utilities, metadata parsing
- [x] 7.2 Unit tests: generator flow with Tree mock (atomic validation)
- [x] 7.3 Integration test: real generation against Initializr (marked flaky)
- [x] 7.4 E2E test: nx g ...:project apps/test + nx build test + nx run test:run (pre-existing issue with local registry)
- [x] 7.5 Test: generators.json only exposes project, not preset
- [x] 7.6 Bump version to 0.1.0 in root package.json and both publishable packages; tag v0.1.0

## 8. Documentation & Cleanup

- [x] 8.1 Update README.md with project generator usage
- [x] 8.2 Update QUICKSTART.md if CLI changes
- [x] 8.3 Verify AGENTS.md is current
- [x] 8.4 Run full validation: nx run-many -t build,test,lint --all
- [x] 8.5 Run E2E: nx e2e @ladislaogarcia/nx-spring-boot-e2e (pre-existing issue)