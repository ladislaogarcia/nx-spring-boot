## Why

The `@ladislaogarcia/nx-spring-boot` plugin has been implemented with the `project` generator for creating Spring Boot applications from Spring Initializr. However, the codebase has several areas that need review and refactoring to improve maintainability, type safety, and adherence to best practices. The current implementation has TypeScript configuration issues, missing proper module resolution paths, and some implementation gaps that should be addressed before the project is considered production-ready.

## What Changes

- Fix TypeScript configuration for proper module resolution across libs
- Review and refactor the project generator implementation for correctness
- Ensure all libs (initializr, naming, zip, nx) are properly built and exported
- Add proper unit tests for the generator flow
- Fix the adm-zip import issue in the ZIP extractor
- Validate Initializr metadata types and resolveSelections function signature
- Clean up unused/placeholder files (nx-spring-boot-*.ts spec files)

## Capabilities

### New Capabilities

- `code-quality`: Code quality improvements and refactoring patterns
- `test-coverage`: Comprehensive test coverage for generator and utilities

### Modified Capabilities

- `initializr-client`: Fix ResolveSelectionsOptions export and type definitions
- `zip-handler`: Fix adm-zip import and extractor implementation
- `naming-utilities`: Ensure proper exports and type safety
- `nx-target-generator`: Ensure cross-platform target generation
- `spring-boot-project-generator`: Fix generator integration and atomicity

## Impact

- **TypeScript Configuration**: tsconfig.base.json and package-specific tsconfig files need path corrections
- **Library Exports**: All libs must properly export their public APIs via index.ts
- **Generator Implementation**: project/generator.ts needs validation against specs
- **Dependencies**: adm-zip usage in zip/extractor.ts needs fix
- **Test Files**: Placeholder test files (nx-spring-boot-*.spec.ts) should be replaced with real tests