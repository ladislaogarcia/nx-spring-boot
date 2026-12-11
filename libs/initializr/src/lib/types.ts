export interface InitializrOption {
  id: string;
  name: string;
  description?: string;
  default?: boolean;
}

/**
 * A project type as advertised by Initializr. The raw payload only carries a
 * `tags` object, so the build tool and language dialect are lifted onto the
 * option to make valid combinations queryable without inspecting `tags`.
 */
export interface InitializrType extends InitializrOption {
  /** Build tool family, e.g. `maven` or `gradle`. */
  build: string;
  /** Language dialect. Initializr omits it for plain Java projects. */
  dialect: string;
}

export interface InitializrDependencyGroup {
  name: string;
  dependencies: InitializrOption[];
}

export interface InitializrMetadata {
  types: InitializrType[];
  buildTools: InitializrOption[];
  languages: InitializrOption[];
  packagings: InitializrOption[];
  bootVersions: InitializrOption[];
  javaVersions: InitializrOption[];
  propertiesFormats: InitializrOption[];
  dependencies: InitializrDependencyGroup[];
}

/**
 * Raw `start.spring.io` metadata payload. Every group is optional so a partial
 * or unexpected response degrades into empty option lists instead of throwing
 * on a missing property.
 */
export interface RawInitializrOption {
  id: string;
  name: string;
  description?: string;
  tags?: {
    build?: string;
    dialect?: string;
    format?: string;
  };
}

export interface RawInitializrGroup {
  default?: string;
  values?: RawInitializrOption[];
}

export interface RawInitializrMetadata {
  type?: RawInitializrGroup;
  packaging?: RawInitializrGroup;
  javaVersion?: RawInitializrGroup;
  language?: RawInitializrGroup;
  bootVersion?: RawInitializrGroup;
  configurationFileFormat?: RawInitializrGroup;
  dependencies?: {
    values?: { name: string; values?: RawInitializrOption[] }[];
  };
}

export interface ResolveSelectionsOptions {
  projectPath: string;
  projectType?: string;
  buildTool?: string;
  language?: string;
  bootVersion?: string;
  packaging?: string;
  javaVersion?: string;
  propertiesFormat?: string;
  dependencies?: string[];
  groupId?: string;
  artifactId?: string;
  packageName?: string;
}

export interface ResolvedSelections {
  projectPath: string;
  projectType: string;
  buildTool: string;
  language: string;
  bootVersion: string;
  packaging: string;
  propertiesFormat: string;
  javaVersion: string;
  dependencies: string[];
  groupId: string;
  artifactId: string;
  packageName: string;
}