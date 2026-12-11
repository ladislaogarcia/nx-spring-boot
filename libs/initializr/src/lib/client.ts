import type {
  InitializrMetadata,
  InitializrOption,
  InitializrType,
  RawInitializrGroup,
  RawInitializrMetadata,
  RawInitializrOption,
  ResolveSelectionsOptions,
  ResolvedSelections,
} from './types';
import { derivePackageName } from '@libs/naming';

export type {
  InitializrMetadata,
  InitializrOption,
  InitializrType,
  RawInitializrMetadata,
  ResolveSelectionsOptions,
  ResolvedSelections,
};

const INITIALIZR_URL = 'https://start.spring.io';

/** Initializr omits the dialect tag for plain Java projects. */
const DEFAULT_DIALECT = 'java';

let metadataCache: InitializrMetadata | null = null;
let metadataPromise: Promise<InitializrMetadata> | null = null;

export function clearMetadataCache(): void {
  metadataCache = null;
  metadataPromise = null;
}

/**
 * Fetches the Initializr metadata once and caches it for the process lifetime.
 * Concurrent callers share a single in-flight request instead of racing the
 * cache; a failed request is not cached, so the next call retries.
 */
export async function fetchInitializrMetadata(): Promise<InitializrMetadata> {
  if (metadataCache) {
    return metadataCache;
  }

  metadataPromise ??= loadInitializrMetadata().catch((error: unknown) => {
    metadataPromise = null;
    throw error;
  });

  metadataCache = await metadataPromise;
  return metadataCache;
}

async function loadInitializrMetadata(): Promise<InitializrMetadata> {
  const response = await fetch(INITIALIZR_URL, {
    headers: {
      Accept: 'application/vnd.initializr.v2.3+json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Initializr metadata: ${response.status} ${response.statusText}`);
  }

  const raw: unknown = await response.json();
  if (!isRecord(raw)) {
    throw new Error('Initializr metadata response is not a JSON object');
  }

  return normalizeMetadata(raw as RawInitializrMetadata);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Flattens the raw Initializr payload into the shape the rest of the plugin
 * consumes. The wire format nests every option list under a `values` key and
 * expresses the build/dialect relationship through `tags` rather than links,
 * so it cannot be consumed directly.
 */
export function normalizeMetadata(raw: RawInitializrMetadata): InitializrMetadata {
  const types = normalizeTypes(raw.type);
  return {
    types,
    buildTools: resolveBuildTools(raw.type, types),
    languages: normalizeGroup(raw.language),
    packagings: normalizeGroup(raw.packaging),
    bootVersions: normalizeGroup(raw.bootVersion),
    javaVersions: normalizeGroup(raw.javaVersion),
    propertiesFormats: normalizeGroup(raw.configurationFileFormat),
    dependencies: (raw.dependencies?.values ?? []).map((group) => ({
      name: group.name,
      dependencies: normalizeGroup({ values: group.values }),
    })),
  };
}

function normalizeGroup(group?: RawInitializrGroup): InitializrOption[] {
  return (group?.values ?? []).map((value) => ({
    id: value.id,
    name: value.name,
    description: value.description,
    default: value.id === group?.default,
  }));
}

/** Project entries only: Initializr lists `format: 'build'` entries too. */
function normalizeTypes(group?: RawInitializrGroup): InitializrType[] {
  return (group?.values ?? [])
    .filter((value) => value.tags?.format === 'project')
    .map((value) => ({
      id: value.id,
      name: value.name,
      description: value.description,
      default: value.id === group?.default,
      build: value.tags?.build ?? '',
      dialect: value.tags?.dialect ?? DEFAULT_DIALECT,
    }));
}

/**
 * Build tools are advertised as `format: 'build'` entries whose ids are already
 * the `maven-build` / `gradle-build` values the zip endpoint expects. Fall back
 * to deriving them from the project types if that list is ever absent.
 */
function resolveBuildTools(group: RawInitializrGroup | undefined, types: InitializrType[]): InitializrOption[] {
  const advertised = normalizeGroup(group).filter((option) =>
    (group?.values ?? []).some(
      (value) => value.id === option.id && value.tags?.format === 'build'
    )
  );

  if (advertised.length > 0) {
    return advertised;
  }

  const derived = new Map<string, InitializrOption>();
  for (const type of types) {
    if (type.build && !derived.has(type.build)) {
      derived.set(type.build, { id: `${type.build}-build`, name: capitalize(type.build) });
    }
  }
  return [...derived.values()];
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** `maven-build` -> `maven`, so it can be matched against a type's build tag. */
function buildFamilyOf(buildToolId: string): string {
  return buildToolId.replace(/-build$/, '');
}

/**
 * The project type is fully determined by the build tool and language: Initializr
 * has one type per combination (`maven-project`, `gradle-project`,
 * `gradle-project-kotlin`, ...).
 */
export function findTypeFor(
  metadata: InitializrMetadata,
  buildToolId: string,
  languageId: string
): InitializrType | undefined {
  const build = buildFamilyOf(buildToolId);
  return metadata.types.find((type) => type.build === build && type.dialect === languageId);
}

function findOrThrow<T extends { id: string }>(options: T[], id: string | undefined, label: string): T {
  const found = id === undefined ? undefined : options.find((o) => o.id === id);
  if (!found) {
    throw new Error(
      id === undefined
        ? `Could not resolve a default ${label} from Initializr metadata`
        : `Could not find ${label} with id "${id}"`,
    );
  }
  return found;
}

/**
 * Finds the option flagged `default`, falling back to `fallbackId` when given.
 * Returns `undefined` for an empty list instead of pretending `options[0]`
 * is a default: callers decide whether absence is an error or a silent skip.
 */
export function findDefaultOption<T extends { id: string; default?: boolean }>(
  options: readonly T[],
  fallbackId?: string,
): T | undefined {
  return options.find((o) => o.default) ?? options.find((o) => o.id === fallbackId);
}

export function resolveSelections(metadata: InitializrMetadata, options: ResolveSelectionsOptions): ResolvedSelections {
  const projectPath = options.projectPath ?? 'apps/demo';

  const buildToolId = options.buildTool ?? findDefaultOption(metadata.buildTools, 'maven-build')?.id;
  const languageId = options.language ?? findDefaultOption(metadata.languages, 'java')?.id;

  const buildTool = findOrThrow(metadata.buildTools, buildToolId, 'buildTool');
  const language = findOrThrow(metadata.languages, languageId, 'language');

  // A project type is only valid for the chosen build tool and language. Honour an
  // explicit projectType, but verify it is a real combination first.
  const projectType =
    options.projectType != null
      ? findOrThrow(metadata.types, options.projectType, 'projectType')
      : findTypeFor(metadata, buildTool.id, language.id);

  if (!projectType) {
    throw new Error(
      `Initializr has no project type for build tool "${buildTool.id}" and language "${language.id}"`
    );
  }

  const bootVersionId = options.bootVersion ?? findDefaultOption(metadata.bootVersions)?.id;
  const bootVersion = findOrThrow(metadata.bootVersions, bootVersionId, 'bootVersion');

  const packagingId = options.packaging ?? findDefaultOption(metadata.packagings, 'jar')?.id;
  const packaging = findOrThrow(metadata.packagings, packagingId, 'packaging');

  const javaVersionId = options.javaVersion ?? findDefaultOption(metadata.javaVersions, '17')?.id;
  const javaVersion = findOrThrow(metadata.javaVersions, javaVersionId, 'javaVersion');

  const propertiesFormatId =
    options.propertiesFormat ?? findDefaultOption(metadata.propertiesFormats)?.id ?? 'properties';

  const dependencies = options.dependencies ?? [];

  const artifactId = options.artifactId ?? projectPath.split('/').pop() ?? 'demo';
  const groupId = options.groupId ?? 'com.example';
  // Strip every separator an artifactId may carry (`-`, `_`, `.`) so the derived
  // package segment stays a single valid Java identifier.
  // Single derivation rule, shared with the interactive prompt default: see
  // `derivePackageName` in `@libs/naming`.
  const packageName = options.packageName ?? derivePackageName(groupId, artifactId);

  return {
    projectPath,
    projectType: projectType.id,
    buildTool: buildTool.id,
    language: language.id,
    bootVersion: bootVersion.id,
    packaging: packaging.id,
    propertiesFormat: propertiesFormatId,
    javaVersion: javaVersion.id,
    dependencies,
    groupId,
    artifactId,
    packageName,
  };
}

export function getProjectZipUrl(selections: ResolvedSelections): string {
  const params = new URLSearchParams({
    type: selections.projectType,
    build: selections.buildTool,
    language: selections.language,
    bootVersion: selections.bootVersion,
    packaging: selections.packaging,
    javaVersion: selections.javaVersion,
    dependencies: selections.dependencies.join(','),
    groupId: selections.groupId,
    artifactId: selections.artifactId,
    packageName: selections.packageName,
    // The metadata group that supplies `propertiesFormat` is named
    // `configurationFileFormat` on the wire, so that is the parameter name
    // the endpoint expects for it (same naming pattern as `javaVersion`).
    configurationFileFormat: selections.propertiesFormat,
  });

  return `${INITIALIZR_URL}/starter.zip?${params.toString()}`;
}