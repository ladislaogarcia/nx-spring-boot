import type {
  InitializrMetadata,
  InitializrType,
  RawInitializrGroup,
  RawInitializrMetadata,
  ResolveSelectionsOptions,
  ResolvedSelections,
} from './types';
import { derivePackageName } from '@libs/naming';

const INITIALIZR_URL = 'https://start.spring.io';

/** Initializr omits the dialect tag for plain Java projects. */
const DEFAULT_DIALECT = 'java';

/**
 * Cliente HTTP contra Spring Initializr con caché en memoria (Singleton).
 *
 * Responsabilidades:
 * - Descargar y normalizar el metadata de Initializr (una sola vez por proceso).
 * - Resolver selecciones del usuario a opciones concretas de Initializr.
 * - Construir la URL del ZIP del proyecto generado.
 */
export class InitializrClient {
  private static instance: InitializrClient | null = null;
  private metadataCache: InitializrMetadata | null = null;
  private metadataPromise: Promise<InitializrMetadata> | null = null;

  private constructor() {
    // Intentionally empty: singleton instance created via getInstance()
  }

  static getInstance(): InitializrClient {
    if (!InitializrClient.instance) {
      InitializrClient.instance = new InitializrClient();
    }
    return InitializrClient.instance;
  }

  /**
   * Obtiene el metadata de Initializr. Las llamadas concurrentes comparten una
   * única petición en vuelo; una petición fallida no se cachea, así que la
   * siguiente llamada reintenta.
   */
  async fetchMetadata(): Promise<InitializrMetadata> {
    if (this.metadataCache) return this.metadataCache;

    this.metadataPromise ??= this.loadMetadata().catch((error: unknown) => {
      this.metadataPromise = null;
      throw error;
    });

    this.metadataCache = await this.metadataPromise;
    return this.metadataCache;
  }

  /**
   * Resuelve las selecciones del usuario contra el metadata de Initializr,
   * aplicando defaults cuando el usuario no especifica un valor.
   */
  resolve(metadata: InitializrMetadata, options: ResolveSelectionsOptions): ResolvedSelections {
    const projectPath = options.projectPath ?? 'apps/demo';

    const explicitProjectType =
      options.projectType != null
        ? this.findOrThrow(metadata.types, options.projectType, 'projectType')
        : undefined;

    if (explicitProjectType) {
      this.assertCompatibleWithProjectType(explicitProjectType, options.buildTool, options.language);
    }

    const buildToolId = this.resolveBuildToolId(metadata, options, explicitProjectType);
    const languageId = this.resolveLanguageId(metadata, options, explicitProjectType);

    const buildTool = this.findOrThrow(metadata.buildTools, buildToolId, 'buildTool');
    const language = this.findOrThrow(metadata.languages, languageId, 'language');

    const projectType =
      explicitProjectType ?? this.findTypeFor(metadata, buildTool.id, language.id);

    if (!projectType) {
      throw new Error(`Initializr has no project type for build tool "${buildTool.id}" and language "${language.id}"`);
    }

    const bootVersion = this.findOrThrow(
      metadata.bootVersions,
      options.bootVersion ?? findDefaultOption(metadata.bootVersions)?.id,
      'bootVersion',
    );
    const packaging = this.findOrThrow(
      metadata.packagings,
      options.packaging ?? findDefaultOption(metadata.packagings, 'jar')?.id,
      'packaging',
    );
    const javaVersion = this.findOrThrow(
      metadata.javaVersions,
      options.javaVersion ?? findDefaultOption(metadata.javaVersions, '17')?.id,
      'javaVersion',
    );

    const propertiesFormatId = options.propertiesFormat ?? findDefaultOption(metadata.propertiesFormats)?.id ?? 'properties';
    const dependencies = options.dependencies ?? [];

    const artifactId = options.artifactId ?? projectPath.split('/').pop() ?? 'demo';
    const groupId = options.groupId ?? 'com.example';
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

  /** Construye la URL del starter ZIP para las selecciones dadas. */
  zipUrl(selections: ResolvedSelections): string {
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
      // La metadata usa `configurationFileFormat`, que es el parámetro que
      // espera el endpoint para `propertiesFormat`.
      configurationFileFormat: selections.propertiesFormat,
    });

    return `${INITIALIZR_URL}/starter.zip?${params.toString()}`;
  }

  /** Limpia el caché de metadata para permitir una nueva descarga. */
  clearMetadataCache(): void {
    this.metadataCache = null;
    this.metadataPromise = null;
  }

  /* ------------------------------------------------------------------ */
  /* Privados                                                           */
  /* ------------------------------------------------------------------ */

  private async loadMetadata(): Promise<InitializrMetadata> {
    const response = await fetch(INITIALIZR_URL, {
      headers: { Accept: 'application/vnd.initializr.v2.3+json' },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch Initializr metadata: ${response.status} ${response.statusText}`);
    }

    const raw: unknown = await response.json();
    if (!this.isRecord(raw)) {
      throw new Error('Initializr metadata response is not a JSON object');
    }

    return this.normalizeMetadata(raw as RawInitializrMetadata);
  }

  normalizeMetadata(raw: RawInitializrMetadata): InitializrMetadata {
    const types = this.normalizeTypes(raw.type);
    return {
      types,
      buildTools: this.resolveBuildTools(raw.type, types),
      languages: this.normalizeGroup(raw.language),
      packagings: this.normalizeGroup(raw.packaging),
      bootVersions: this.normalizeGroup(raw.bootVersion),
      javaVersions: this.normalizeGroup(raw.javaVersion),
      propertiesFormats: this.normalizeGroup(raw.configurationFileFormat),
      dependencies: (raw.dependencies?.values ?? []).map((group) => ({
        name: group.name,
        dependencies: this.normalizeGroup({ values: group.values }),
      })),
    };
  }

  private normalizeGroup(group?: any): any[] {
    return (group?.values ?? []).map((value: any) => ({
      id: value.id,
      name: value.name,
      description: value.description,
      default: value.id === group?.default,
    }));
  }

  private normalizeTypes(group?: RawInitializrGroup): InitializrType[] {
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

  private resolveBuildTools(group: any, types: any[]): any[] {
    const advertised = this.normalizeGroup(group).filter((option: any) =>
      (group?.values ?? []).some((value: any) => value.id === option.id && value.tags?.format === 'build'),
    );
    if (advertised.length > 0) return advertised;

    const derived = new Map<string, any>();
    for (const type of types) {
      if (type.build && !derived.has(type.build)) {
        derived.set(type.build, {
          id: `${type.build}-build`,
          name: type.build.charAt(0).toUpperCase() + type.build.slice(1),
        });
      }
    }
    return [...derived.values()];
  }

  findTypeFor(metadata: InitializrMetadata, buildToolId: string, languageId: string): InitializrType | undefined {
    const build = buildToolId.replace(/-build$/, '');
    return metadata.types.find((type) => type.build === build && type.dialect === languageId);
  }

  private resolveBuildToolId(
    metadata: InitializrMetadata,
    options: ResolveSelectionsOptions,
    projectType: InitializrType | undefined,
  ): string | undefined {
    if (projectType == null) {
      return options.buildTool ?? findDefaultOption(metadata.buildTools, 'maven-build')?.id;
    }

    if (!projectType.build) {
      throw new Error(`Project type "${projectType.id}" does not define a build tool`);
    }

    return options.buildTool ?? `${projectType.build}-build`;
  }

  private resolveLanguageId(
    metadata: InitializrMetadata,
    options: ResolveSelectionsOptions,
    projectType: InitializrType | undefined,
  ): string | undefined {
    if (projectType == null) {
      return options.language ?? findDefaultOption(metadata.languages, 'java')?.id;
    }

    return options.language ?? (projectType.dialect || 'java');
  }

  private assertCompatibleWithProjectType(
    projectType: InitializrType,
    buildToolId: string | undefined,
    languageId: string | undefined,
  ): void {
    const expectedBuildToolId = `${projectType.build}-build`;
    if (buildToolId != null && buildToolId !== expectedBuildToolId) {
      throw new Error(
        `Incompatible projectType "${projectType.id}" with buildTool "${buildToolId}"`,
      );
    }

    const expectedLanguageId = projectType.dialect || 'java';
    if (languageId != null && languageId !== expectedLanguageId) {
      throw new Error(
        `Incompatible projectType "${projectType.id}" with language "${languageId}"`,
      );
    }
  }

  private findOrThrow<T extends { id: string }>(options: T[], id: string | undefined, label: string): T {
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

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}

/* ------------------------------------------------------------------ */
/* API funcional de compatibilidad                                    */
/* ------------------------------------------------------------------ */

/** Limpia el caché compartido del {@link InitializrClient}. */
export function clearMetadataCache(): void {
  InitializrClient.getInstance().clearMetadataCache();
}

/** Descarga y cachea la metadata de Initializr (ver {@link InitializrClient.fetchMetadata}). */
export function fetchInitializrMetadata(): Promise<InitializrMetadata> {
  return InitializrClient.getInstance().fetchMetadata();
}

/** Normaliza la metadata cruda de Initializr (ver {@link InitializrClient.normalizeMetadata}). */
export function normalizeMetadata(raw: RawInitializrMetadata): InitializrMetadata {
  return InitializrClient.getInstance().normalizeMetadata(raw);
}

/** Resuelve selecciones del usuario contra la metadata de Initializr (ver {@link InitializrClient.resolve}). */
export function resolveSelections(
  metadata: InitializrMetadata,
  options: ResolveSelectionsOptions,
): ResolvedSelections {
  return InitializrClient.getInstance().resolve(metadata, options);
}

/** Construye la URL del ZIP del starter para las selecciones dadas (ver {@link InitializrClient.zipUrl}). */
export function getProjectZipUrl(selections: ResolvedSelections): string {
  return InitializrClient.getInstance().zipUrl(selections);
}

/** Localiza el tipo de proyecto para una combinación de build tool e idioma (ver {@link InitializrClient.findTypeFor}). */
export function findTypeFor(
  metadata: InitializrMetadata,
  buildToolId: string,
  languageId: string,
): InitializrType | undefined {
  return InitializrClient.getInstance().findTypeFor(metadata, buildToolId, languageId);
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
