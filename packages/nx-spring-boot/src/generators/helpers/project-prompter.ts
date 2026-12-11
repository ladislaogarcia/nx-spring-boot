import type {
  InitializrMetadata,
  InitializrType,
  ResolveSelectionsOptions,
} from '@libs/initializr';
import { derivePackageName, normalizeArtifactId, validatePackageName } from '@libs/naming';
import type { ProjectIdentity, Prompter } from '../model/interfaces';

/**
 * High-level prompting policy: the fixed sequence of questions asked in
 * interactive mode, and the `ResolveSelectionsOptions` built from the answers.
 *
 * This is NOT the low-level prompter adapter: `inquirer-prompter.ts` implements
 * the `Prompter` port (select/input/checkbox) on top of inquirer, while this
 * module decides WHAT to ask, in which order, with which defaults and
 * validators. It only asks — resolving the answers against the Initializr
 * metadata (`initializr.resolve`) remains the generator's job. It never
 * imports inquirer, so importing this file stays free of the lazy ESM load.
 */
export async function promptForSelectionRequest(
  metadata: InitializrMetadata,
  identity: ProjectIdentity,
  prompter: Prompter,
): Promise<ResolveSelectionsOptions> {
  // The project type already encodes the build tool and language dialect
  // (e.g. `gradle-project-kotlin` is Gradle + Kotlin), so derive them.
  const projectType = await prompter.select<InitializrType>(
    'projectType',
    'Project Type',
    metadata.types,
    {
      fallbackId: 'maven-project',
      pageSize: 10,
    },
  );
  const bootVersion = await prompter.select(
    'bootVersion',
    'Spring Boot Version',
    metadata.bootVersions,
    { pageSize: 15 },
  );
  const packaging = await prompter.select('packaging', 'Packaging', metadata.packagings, {
    fallbackId: 'jar',
    pageSize: 10,
  });
  const propertiesFormat = await prompter.select(
    'propertiesFormat',
    'Properties Format',
    metadata.propertiesFormats,
    { fallbackId: 'properties', pageSize: 10 },
  );
  const javaVersion = await prompter.select('javaVersion', 'Java Version', metadata.javaVersions, {
    fallbackId: '17',
    pageSize: 15,
  });

  const dependencies = await promptDependencyIds(metadata, prompter);

  const groupId = await prompter.input('groupId', 'Group ID', {
    defaultValue: 'com.example',
    validate: (value) =>
      /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/i.test(value) || 'Invalid Group ID format',
  });

  const artifactId = await prompter.input('artifactId', 'Artifact ID', {
    defaultValue: normalizeArtifactId(identity.name),
    validate: (value) =>
      value === normalizeArtifactId(value) || 'Artifact ID must be lowercase kebab-case',
  });

  const packageName = await promptPackageName(groupId, artifactId, prompter);

  return {
    projectPath: identity.path,
    projectType: projectType.id,
    buildTool: `${projectType.build}-build`,
    language: projectType.dialect,
    bootVersion: bootVersion.id,
    packaging: packaging.id,
    propertiesFormat: propertiesFormat.id,
    javaVersion: javaVersion.id,
    dependencies,
    groupId,
    artifactId,
    packageName,
  };
}

async function promptDependencyIds(
  metadata: InitializrMetadata,
  prompter: Prompter,
): Promise<string[]> {
  const allDeps = metadata.dependencies.flatMap((group) =>
    group.dependencies.map((d) => ({ ...d, group: group.name })),
  );
  return prompter.checkbox(
    'dependencies',
    'Dependencies (Space to select, Enter to confirm)',
    allDeps.map((d) => ({
      name: `${d.name} (${d.group})`,
      value: d.id,
      short: d.id,
    })),
    { pageSize: 20 },
  );
}

async function promptPackageName(
  groupId: string,
  artifactId: string,
  prompter: Prompter,
): Promise<string> {
  // Same single derivation rule as everywhere else (`@libs/naming`).
  const defaultPackageName = derivePackageName(groupId, artifactId);
  const packageName = await prompter.input(
    'packageName',
    'Package Name (optional, press Enter to use default)',
    {
      defaultValue: defaultPackageName,
      validate: (value) => {
        if (!value) return true;
        const validation = validatePackageName(value);
        return validation.valid || validation.error || 'Invalid package name';
      },
    },
  );
  return packageName || defaultPackageName;
}
