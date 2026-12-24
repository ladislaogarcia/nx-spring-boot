# code-quality

## Purpose

Build and type-check configuration for the Nx workspace: flat library outputs under `dist/libs/<lib>`, the plugin consuming built declarations, correct build outputs and cache keys, and real tests without placeholders.

## Requirements

### Requirement: Library builds produce flat dist outputs

Each library (`@ladislaogarcia/naming`, `@ladislaogarcia/initializr`, `@ladislaogarcia/zip`) SHALL build with `@nx/js:tsc` using `outputPath: dist/libs/<lib>`, `rootDir: libs/<lib>/src` in both the build options and `tsconfig.lib.json`, and `outputs: ["{options.outputPath}/**/*"]`. The build SHALL produce `dist/libs/<lib>/index.js`, `index.d.ts`, `lib/**`, and a `package.json` whose `main`/`types` point at the flat entry, and SHALL NOT contain a `src/` directory under `dist/libs/<lib>`.

#### Scenario: Flat build output
- **WHEN** a library is built
- **THEN** `dist/libs/<lib>` contains the flat entry, declarations, `lib/` files, and `package.json`, with no `src/` directory

#### Scenario: Initializr consumes built naming declarations
- **WHEN** the initializr library is built
- **THEN** its `tsconfig.lib.json` maps `@libs/naming` to `dist/libs/naming/index.d.ts`, so the build consumes the declaration rather than source

#### Scenario: Cache restore includes the full output
- **WHEN** `dist/libs/<lib>` is deleted and the library is rebuilt without `--skip-nx-cache`
- **THEN** Nx restores the outputs from cache because `outputs` covers `{options.outputPath}/**/*`

### Requirement: Plugin consumes built declarations and depends on libraries

The plugin build SHALL resolve `@libs/initializr`, `@libs/naming`, and `@libs/zip` (including subpaths) to `dist/libs/<lib>/index` and `dist/libs/<lib>/lib/*`; SHALL declare implicit dependencies on the three libraries and `dependsOn: ["^build"]` on its build; and SHALL emit `dist/index.js`, `dist/index.d.ts`, `dist/generator.js`, `dist/schema.json`, `dist/generators.json`, `dist/package.json`, and `dist/README.md`. It SHALL NOT reference a nonexistent `@libs/nx` package or a `dist/.../src/...` path.

#### Scenario: Plugin builds against library outputs
- **WHEN** the plugin is built after its library dependencies
- **THEN** it resolves the three libraries from `dist/libs/<lib>/index` and `.../lib/*`, and the build emits the plugin outputs listed above

#### Scenario: No rootDir leaks
- **WHEN** the plugin or a library is compiled
- **THEN** no "File is not under rootDir" errors occur for library source files

#### Scenario: No nonexistent alias
- **WHEN** imports and build paths are inspected
- **THEN** only `@libs/initializr`, `@libs/naming`, and `@libs/zip` are used; `@libs/nx/*` is absent

#### Scenario: Base vs build paths
- **WHEN** the base `tsconfig.base.json` and the plugin/library build tsconfigs are compared
- **THEN** the base maps `@libs/*` to sources for editor/type-check convenience, while plugin and initializr build configs map to flat `dist` outputs

### Requirement: Real tests, no placeholders

The workspace SHALL contain meaningful unit tests for the libraries and generator, and SHALL NOT contain placeholder test files that test nothing.

#### Scenario: Real test files exist
- **WHEN** the library and generator test files are inspected
- **THEN** they contain assertions covering the client, naming, ZIP extraction/validation, generator flow, and generator configuration, as described in the test-coverage spec

#### Scenario: Placeholder files are absent
- **WHEN** the lib and plugin source directories are inspected
- **THEN** no `nx-spring-boot-*.spec.ts` placeholder files exist