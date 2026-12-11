## Requirements

### Requirement: naming.ts is properly exported from index.ts
The naming library SHALL export all functions from naming.ts via index.ts without module resolution errors.

#### Scenario: All naming functions importable
- **WHEN** importing `{ normalizeArtifactId, derivePackageName, validatePackageName, legalizePackageComponent } from '@libs/naming/naming'`
- **THEN** TypeScript compiles without "Cannot find module '@libs/naming/naming'" error

#### Scenario: Index exports match naming.ts
- **WHEN** importing from `@libs/naming` (main entry)
- **THEN** same functions available as from `@libs/naming/naming`