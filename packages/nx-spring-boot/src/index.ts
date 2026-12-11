export { projectGenerator, createProjectGenerator, defaultDependencies } from './generators/generator';
export type {
  GeneratorDependencies,
  InitializrGateway,
  ArchiveGateway,
  Prompter,
  SelectPromptOptions,
  InputPromptOptions,
  CheckboxChoice,
} from './generators/model/interfaces';
export type { ProjectGeneratorSchema } from './generators/schema';

// Re-export from libs (barrels, not deep paths)
export {
  fetchInitializrMetadata,
  resolveSelections,
  getProjectZipUrl,
  clearMetadataCache,
  findDefaultOption,
} from '@libs/initializr';
export type {
  InitializrMetadata,
  ResolvedSelections,
  InitializrOption,
  ResolveSelectionsOptions,
} from '@libs/initializr';
export { normalizeArtifactId, derivePackageName, validatePackageName } from '@libs/naming';
export type { PackageNameValidationResult } from '@libs/naming';
export { downloadZip, extractAndFlatten, cleanupTempDir } from '@libs/zip';
export type { BuildTool, ExtractedProject } from '@libs/zip';
export { validateExtractedProject } from '@libs/zip';
export type { ValidationResult } from '@libs/zip';
export { getTargetsForBuildTool } from '@libs/nx';
export type { TargetConfig, TargetsMap } from '@libs/nx';
