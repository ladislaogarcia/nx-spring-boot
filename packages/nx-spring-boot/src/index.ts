export { projectGenerator } from './generator';
export type { ProjectGeneratorSchema } from './schema';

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
export { getTargetsForBuildTool } from './lib/targets';
export type { TargetConfig, TargetsMap } from './lib/targets';
