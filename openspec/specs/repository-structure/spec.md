# repository-structure

## Purpose

Single source of truth for the plugin's internal module layout, build and type-check inclusion, public declaration completeness, and schema/declaration source identity, with CI assertions that fail when any of these is violated.

## Requirements

### Requirement: Consistent internal module layout

Runtime helper modules SHALL follow one convention for internal files: either all under `src/lib/` or all at the `src/` top level. Root-level generator/schema files SHALL exist only when they are the entry referenced by `generators.json`, the build input, or the published package; unreferenced duplicates SHALL be removed.

#### Scenario: Internal helpers use one convention
- **WHEN** the plugin source layout is inspected
- **THEN** `targets.ts` and `copy-to-tree.ts` are both in `src/lib/` or both at `src/`, and imports use the matching relative path.

#### Scenario: No unreferenced root duplicate
- **WHEN** `generators.json`, the build options and the package manifest are inspected
- **THEN** each root `generator.ts` or `schema.json` is the referenced entry or is removed, and no duplicate copy remains unused.

### Requirement: Build and type-check inclusion

`tsconfig.lib.json` SHALL include every runtime source file under `src`, including files under `src/lib/`, and SHALL NOT use an exclude pattern that hides internal modules from the build or type-check. A CI assertion SHALL fail if `src/lib/targets.ts` is absent from the TypeScript program or if a type error in that file is not reported.

#### Scenario: Internal module is in the program
- **WHEN** `tsc --noEmit -p tsconfig.lib.json --listFiles` is run
- **THEN** `src/lib/targets.ts` is listed and no "not under rootDir" or missing-file error occurs.

#### Scenario: Type error in an internal module fails
- **WHEN** a type error is introduced in a file under `src/lib/`
- **THEN** the build or type-check assertion fails.

### Requirement: Public declaration completeness

The published `dist/index.d.ts` SHALL declare every value and type exported by `src/index.ts`, including `projectGenerator`, `ProjectGeneratorSchema`, the Initializr, naming and ZIP re-exports, and the target types. A build or test SHALL fail when a runtime export lacks a declaration or when a declaration exports a symbol that the runtime does not export.

#### Scenario: Missing re-export declaration
- **WHEN** a runtime export from `src/index.ts` is added without a matching declaration
- **THEN** the declaration-completeness check fails.

#### Scenario: Stale declaration
- **WHEN** a declaration exports a symbol that is not exported at runtime
- **THEN** the declaration-completeness check fails.

### Requirement: Single schema and declaration source

The schema used by `generators.json`, the schema copied by the build and the public declaration SHALL have one authoritative source; any generated or published copies SHALL be verified identical or produced from that source. Duplicate manual copies SHALL not be allowed to drift.

#### Scenario: Schema copies diverge
- **WHEN** the schema referenced by `generators.json`, the schema copied to `dist` and any duplicate are compared
- **THEN** they are identical or one copy is generated from the other.

#### Scenario: Declaration duplicates diverge
- **WHEN** the public declaration source and any published copy are compared
- **THEN** they are identical or one is generated from the other, and the public surface matches the runtime exports.