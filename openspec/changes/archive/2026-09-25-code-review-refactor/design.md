## Context

The `@ladislaogarcia/nx-spring-boot` plugin implements a `project` generator for creating Spring Boot applications from Spring Initializr. The generator has been implemented but has several issues:

1. TypeScript configuration issues with module resolution paths
2. Library build outputs not properly linked for consumption
3. Missing ResolveSelectionsOptions export from initializr client
4. adm-zip import issue in zip extractor (namespace import vs default import)
5. Placeholder test files instead of real tests
6. Generator implementation needs validation against specs

## Goals / Non-Goals

**Goals:**
- Fix TypeScript module resolution for all libs (initializr, naming, zip, nx)
- Ensure all libs build correctly and export proper types
- Fix the adm-zip import in zip/extractor.ts
- Add ResolveSelectionsOptions export to initializr client
- Replace placeholder test files with meaningful tests
- Validate generator implementation against spec requirements
- Ensure cross-platform wrapper command support works correctly

**Non-Goals:**
- Adding new features to the generator
- Changing the generator's public API
- Modifying the Spring Initializr integration logic
- Adding new build tool support beyond Maven/Gradle

## Decisions

### Decision 1: Fix TypeScript paths to point to dist outputs
**Rationale**: The libs are built as separate Nx libraries and published to dist/. The consuming package (@ladislaogarcia/nx-spring-boot) should reference the built outputs, not source files.
**Alternative**: Keep source references but this requires composite project references and more complex tsconfig setup.

### Decision 2: Fix adm-zip import to use default import
**Rationale**: adm-zip exports a default class, not a namespace. The current `import * as AdmZip` doesn't work for construction.
**Alternative**: Use `import AdmZip from 'adm-zip'` with `esModuleInterop: true` in tsconfig.

### Decision 3: Add ResolveSelectionsOptions type export
**Rationale**: The generator imports this type but it's not exported. The resolveSelections function already accepts this options object.
**Alternative**: Inline the type in generator.ts, but exporting promotes reuse.

### Decision 4: Remove placeholder test files
**Rationale**: The nx-spring-boot-*.spec.ts files are empty placeholders. They should be replaced with real unit tests for the actual library code.
**Alternative**: Keep them but they provide no value.

## Risks / Trade-offs

- **Risk**: Changing tsconfig paths may break builds if dist outputs don't match expected structure
  **Mitigation**: Verify all libs build successfully first, then update paths

- **Risk**: Fixing adm-zip import may require tsconfig changes (esModuleInterop)
  **Mitigation**: Test the import fix in isolation before applying to main build

- **Risk**: Generator implementation may have spec compliance gaps
  **Mitigation**: Cross-reference each spec requirement with implementation

## Migration Plan

1. Fix all lib builds (initializr, naming, zip, nx)
2. Update tsconfig.base.json paths to point to dist outputs
3. Fix adm-zip import in zip/extractor.ts
4. Add ResolveSelectionsOptions export to initializr/client.ts
5. Replace placeholder tests with real unit tests
6. Validate generator against specs
7. Run full build, test, lint pipeline

## Open Questions

1. Should the placeholder nx-spring-boot-*.ts files in libs be removed entirely or replaced with real implementations?
2. Does the generator need additional error handling for edge cases not covered in specs?
3. Should we add integration tests for the full generation flow?