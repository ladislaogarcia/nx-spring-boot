## Context

The `@ladislaogarcia/nx-spring-boot` plugin currently only implements a `preset` generator (creates empty Nx libraries at `libs/<name>`). The documented `project` generator for Spring Boot applications from Spring Initializr is missing. This design implements the generator per the contract in SPECIFICATION.md.

Key constraints:
- Use `@nx/devkit` only — no `@nx/maven` dependency
- Nx 23+ compatibility floor
- Spring Initializr is the runtime source of truth (no hard-coded versions)
- Generation must be atomic: validate all external data before any workspace writes
- `preset` generator becomes private/internal (not in `generators.json`)

## Goals / Non-Goals

**Goals:**
- Implement `project` generator exposed in `generators.json`
- Full interactive mode with dynamic selectors from Initializr metadata
- Full non-interactive mode for CI/CD (explicit flags override defaults)
- Atomic generation: validate input → check conflicts → fetch metadata → resolve selections → download ZIP → extract/validate → write Tree
- Nx targets per SPEC §8: run, serve, start, stop, build, test, clean, install-dependencies (Maven only)
- Cross-platform wrapper support (mvnw/mvnw.cmd, gradlew/gradlew.bat)
- Comprehensive unit tests + integration/E2E tests

**Non-Goals:**
- `spring-boot:library` or `spring-boot:module` generators (deferred per SPEC §12)
- Maven multi-module graph integration
- Docker/Kubernetes/CI scaffolding
- Package publishing automation
- Hard-coded Spring Boot/Java version matrices

## Decisions

| Decision | Rationale |
|----------|-----------|
| **Generator structure**: `src/generators/project/` with `generator.ts`, `schema.json`, `lib/` subfolder | Follows Nx plugin conventions; matches existing `preset` pattern; separates concerns (schema, naming, initializr, targets, zip) |
| **Initializr client**: Dedicated `lib/initializr/client.ts` with typed metadata parsing | Isolates external API dependency; enables mocking in tests; cacheable |
| **Naming utilities**: `lib/naming/naming.ts` with `normalizeArtifactId`, `derivePackageName` | Pure functions, easily testable; matches SPEC §5 exactly |
| **ZIP handler**: `lib/zip/extractor.ts` + `lib/zip/validator.ts` | Separation of concerns; validation before Tree writes per SPEC §10 |
| **Target generation**: `lib/nx/targets.ts` returning target configs per build tool | Reusable, testable; serves both Maven and Gradle paths |
| **Interactive prompts**: Dynamic choices from metadata via custom inquirer prompts | Initializr options are runtime data; cannot use static `x-prompt.items` |
| **Atomicity**: Stage all validations before any Tree writes using temporary directory | Matches SPEC §10; prevents partial/corrupted workspace state |
| **Preset visibility**: Remove from `generators.json`, keep in `src/generators/preset/` for potential internal use | User requirement; `project` may not need it initially |

### Alternatives Considered

| Decision | Alternative | Rejected Because |
|----------|-------------|------------------|
| Custom inquirer prompts | Static `x-prompt.items` in schema | Initializr options are dynamic runtime data |
| `@nx/maven` dependency | Custom target generation | Explicitly forbidden in SPEC §11 |
| Hard-coded Boot versions | Fetch from Initializr | SPEC §6: "Spring Boot versions are not hard-coded" |
| Single generator file | Monolithic generator.ts | Maintainability; testability; separation of concerns |

## Risks / Trade-offs

| Risk | Mitigation |
|------|------------|
| Initializr API changes break metadata parsing | Versioned Accept header (`v2.3`); frozen fixtures in tests; graceful degradation |
| Network failures during generation | Controlled errors with clear messages; no partial writes |
| Windows wrapper path issues | Validate both `.cmd`/`.bat` and extension-less exist; test on Windows CI |
| Large dependency list UX | Incremental filtering + Space multiselect; keep filter visible while scrolling |
| `preset` removal breaks internal use if needed later | Keep source in `src/generators/preset/`; can be re-registered if needed |
| Version bump coordination (fixed versioning) | Both packages updated together; `preVersionCommand` runs build-all |

## Migration Plan

1. Create feature branch from `main`
2. Implement generator in phases (NXSPR-2 → NXSPR-8 per project breakdown)
3. Run full validation: `nx run-many -t build,test,lint`
4. Run E2E: `nx e2e @ladislaogarcia/nx-spring-boot-e2e`
5. Bump version to `0.1.0` in root + both package.json files
6. Create PR via GitHub MCP
7. Merge to `main` → tag `v0.1.0`
8. Publish to npm (manual or CI)

Rollback: Revert merge commit; tags are immutable — publish `0.1.1` patch if needed.

## Open Questions

1. **Internal preset usage**: Does `project` generator need to create Nx libs via `preset`? (Likely not for MVP — Spring Boot apps don't need Nx libs by default)
2. **E2E test scope**: Full generation + build + run, or just generation validation? (Start with generation + build; run requires JDK in CI)
3. **Cache TTL for Initializr metadata**: What's appropriate? (5 min default, configurable via env var)