import {
  Tree,
  formatFiles,
  addProjectConfiguration,
  getProjects,
} from '@nx/devkit';
import * as path from 'path';
import { ProjectGeneratorSchema } from './schema';
import {
  fetchInitializrMetadata,
  resolveSelections,
  getProjectZipUrl,
} from '@libs/initializr';
import type { ResolvedSelections, ResolveSelectionsOptions } from '@libs/initializr';
import {
  downloadZip,
  extractAndFlatten,
  cleanupTempDir,
  validateExtractedProject,
} from '@libs/zip';
import type { ExtractedProject, ValidationResult } from '@libs/zip';
import { getTargetsForBuildTool } from '@libs/nx';
import { normalizeArtifactId, validatePackageName } from '@libs/naming';
import { copyProjectToTree } from './helpers/copy-to-tree';
import { inquirerPrompter } from './helpers/inquirer-prompter';
import { promptForSelectionRequest } from './helpers/project-prompter';
import type { GeneratorDependencies, ProjectIdentity } from './model/interfaces';

/* -------------------------------------------------------------------------- */
/* Default adapters: wrap the current `@libs/*` functions. The interactive    */
/* prompting policy lives in `./helpers/project-prompter`, the low-level     */
/* inquirer adapter in `./helpers/inquirer-prompter`, the ports in           */
/* `./model/interfaces`.                                                      */
/* -------------------------------------------------------------------------- */

export const defaultDependencies: GeneratorDependencies = {
  initializr: {
    fetchMetadata: fetchInitializrMetadata,
    resolve: (metadata, request) => resolveSelections(metadata, request),
    zipUrl: getProjectZipUrl,
  },
  archive: {
    download: downloadZip,
    extractAndFlatten,
    validate: validateExtractedProject,
    cleanup: cleanupTempDir,
  },
  prompter: inquirerPrompter,
};

/* -------------------------------------------------------------------------- */
/* Orchestrator: sequence the steps, nothing else.                            */
/* Nx invokes the exported generator with (tree, options); dependency          */
/* injection is exposed through the factory so a third argument Nx may pass   */
/* to generators is never mistaken for our dependencies.                      */
/* -------------------------------------------------------------------------- */



function deriveProjectIdentity(options: ProjectGeneratorSchema): ProjectIdentity {
  // Normalise Windows separators: Nx project roots are POSIX paths, and a
  // backslash here would register the project under a name no lookup finds.
  const projectPath = (options.name ?? 'apps/demo').replace(/\\/g, '/');
  return { path: projectPath, name: projectPath.split('/').pop() ?? 'demo' };
}

export function createProjectGenerator(
  deps: GeneratorDependencies = defaultDependencies,
): (tree: Tree, options: ProjectGeneratorSchema) => Promise<void> {
  return async function projectGenerator(
    tree: Tree,
    options: ProjectGeneratorSchema,
  ): Promise<void> {
    const identity = deriveProjectIdentity(options);
    await validateInputs(tree, identity, options);

    const selections = await resolveSelectionsFor(options, identity, deps);
    const { extracted, validation } = await downloadAndValidate(selections, deps);

    // The extraction directory must outlive validation (its files are copied
    // next), so it is cleaned here, once the copy is done or has failed.
    try {
      await copyProjectToTree(tree, identity.path, extracted.projectRoot);
    } finally {
      deps.archive.cleanup(extracted.extractDir);
    }
    registerProject(tree, identity, validation.buildTool);

    await formatFiles(tree);
  };
}

export const projectGenerator = createProjectGenerator();

/* -------------------------------------------------------------------------- */
/* Selection resolution: interactive prompts or plain options.                */
/* -------------------------------------------------------------------------- */

const SELECTION_KEYS = [
  'projectType',
  'buildTool',
  'language',
  'bootVersion',
  'packaging',
  'javaVersion',
  'propertiesFormat',
  'dependencies',
  'groupId',
  'artifactId',
  'packageName',
] as const;

function isInteractiveMode(options: ProjectGeneratorSchema): boolean {
  return SELECTION_KEYS.every((key) => !options[key]);
}

// Nx coerces numeric-looking CLI values (e.g. `--javaVersion=21`) to numbers,
// but Initializr ids are always strings, so coerce them back before matching.
function normalizeNumericId(value: string | number | undefined): string | undefined {
  return value == null ? undefined : String(value);
}

function selectionRequestFromOptions(
  options: ProjectGeneratorSchema,
  identity: ProjectIdentity,
): ResolveSelectionsOptions {
  return {
    projectPath: identity.path,
    projectType: options.projectType,
    buildTool: options.buildTool,
    language: options.language,
    bootVersion: normalizeNumericId(options.bootVersion),
    packaging: options.packaging,
    javaVersion: normalizeNumericId(options.javaVersion),
    propertiesFormat: options.propertiesFormat,
    dependencies: options.dependencies,
    groupId: options.groupId,
    artifactId: options.artifactId,
    packageName: options.packageName,
  };
}

async function resolveSelectionsFor(
  options: ProjectGeneratorSchema,
  identity: ProjectIdentity,
  deps: GeneratorDependencies,
): Promise<ResolvedSelections> {
  const metadata = await deps.initializr.fetchMetadata();
  if (isInteractiveMode(options)) {
    const request = await promptForSelectionRequest(metadata, identity, deps.prompter);
    return deps.initializr.resolve(metadata, request);
  }
  return deps.initializr.resolve(metadata, selectionRequestFromOptions(options, identity));
}

/* -------------------------------------------------------------------------- */
/* Download, extract and validate the generated project ZIP.                  */
/* The extraction directory intentionally survives this step: its files are   */
/* copied into the Tree by the orchestrator, which cleans it up afterwards.   */
/* -------------------------------------------------------------------------- */

async function downloadAndValidate(
  selections: ResolvedSelections,
  deps: GeneratorDependencies,
): Promise<{ extracted: ExtractedProject; validation: ValidationResult }> {
  const zipPath = await deps.archive.download(deps.initializr.zipUrl(selections));
  try {
    const extracted = await deps.archive.extractAndFlatten(zipPath);
    const validation = deps.archive.validate(
      extracted,
      selections.groupId,
      selections.artifactId,
    );
    if (!validation.valid) {
      throw new Error(`ZIP validation failed:\n${validation.errors.join('\n')}`);
    }
    return { extracted, validation };
  } finally {
    deps.archive.cleanup(path.dirname(zipPath));
  }
}

/* -------------------------------------------------------------------------- */
/* Input validation and project registration.                                 */
/* -------------------------------------------------------------------------- */

async function validateInputs(
  tree: Tree,
  identity: ProjectIdentity,
  options: ProjectGeneratorSchema,
): Promise<void> {
  if (tree.exists(identity.path)) {
    throw new Error(`Path "${identity.path}" already exists in workspace`);
  }

  // `getProjects` returns an empty map for an absent project instead of
  // throwing, so no catch-all is needed — and a genuinely corrupt workspace
  // configuration now propagates instead of being read as "not registered".
  if (getProjects(tree).has(identity.name)) {
    throw new Error(`Nx project "${identity.name}" already exists`);
  }

  if (options.packageName) {
    const validation = validatePackageName(options.packageName);
    if (!validation.valid) {
      throw new Error(`Invalid packageName: ${validation.error}`);
    }
  }

  if (options.artifactId && options.artifactId !== normalizeArtifactId(options.artifactId)) {
    throw new Error(`artifactId must be lowercase kebab-case. Got: ${options.artifactId}`);
  }
}

function registerProject(
  tree: Tree,
  identity: ProjectIdentity,
  buildTool: ValidationResult['buildTool'],
): void {
  addProjectConfiguration(tree, identity.name, {
    root: identity.path,
    projectType: 'application',
    sourceRoot: `${identity.path}/src`,
    targets: getTargetsForBuildTool(buildTool),
  });
}

export default projectGenerator;
