/**
 * Pure resolution of the `preset` generator options.
 *
 * The preset defaults to a Maven/Java application at `apps/demo` and accepts
 * the six Initializr build-tool/language combinations. An explicit
 * `projectType` is honored when coherent with the build tool and language;
 * otherwise it is derived from the matrix (or normalized when incoherent).
 *
 * Kept free of I/O so it can be unit-tested without Initializr, the file system
 * or the project generator.
 */

export type BuildTool = 'maven-build' | 'gradle-build';
export type Language = 'java' | 'groovy' | 'kotlin';
export type ProjectType = 'maven-project' | 'gradle-project' | 'gradle-project-kotlin';

export interface PresetOptions {
  appPath?: string;
  buildTool?: string;
  language?: string;
  projectType?: string;
}

export interface ResolvedPresetOptions {
  appPath: string;
  buildTool: BuildTool;
  language: Language;
  projectType: ProjectType;
}

const DEFAULT_APP_PATH = 'apps/demo';
const DEFAULT_BUILD_TOOL: BuildTool = 'maven-build';
const DEFAULT_LANGUAGE: Language = 'java';

const SUPPORTED_BUILD_TOOLS: readonly BuildTool[] = ['maven-build', 'gradle-build'];
const SUPPORTED_LANGUAGES: readonly Language[] = ['java', 'groovy', 'kotlin'];
const SUPPORTED_PROJECT_TYPES: readonly ProjectType[] = [
  'maven-project',
  'gradle-project',
  'gradle-project-kotlin',
];

/**
 * Resolves preset options into the values forwarded to the project generator.
 *
 * - `buildTool` and `language` default to Maven/Java.
 * - `projectType` defaults to the matrix value for the build tool/language.
 * - An explicit `projectType` is kept when coherent; an incoherent one is
 *   replaced by the derived value instead of being passed through.
 */
export function resolvePresetOptions(options: PresetOptions = {}): ResolvedPresetOptions {
  const buildTool = normalizeBuildTool(options.buildTool);
  const language = normalizeLanguage(options.language);
  const requestedProjectType = normalizeProjectType(options.projectType);
  const projectType =
    requestedProjectType && isCoherentProjectType(requestedProjectType, buildTool, language)
      ? requestedProjectType
      : deriveProjectType(buildTool, language);

  return {
    appPath: options.appPath ?? DEFAULT_APP_PATH,
    buildTool,
    language,
    projectType,
  };
}

function normalizeBuildTool(value?: string): BuildTool {
  if (value === undefined) {
    return DEFAULT_BUILD_TOOL;
  }
  if (isSupported(value, SUPPORTED_BUILD_TOOLS)) {
    return value;
  }
  throw new Error(
    `Unsupported buildTool "${value}". Expected one of: ${SUPPORTED_BUILD_TOOLS.join(', ')}.`,
  );
}

function normalizeLanguage(value?: string): Language {
  if (value === undefined) {
    return DEFAULT_LANGUAGE;
  }
  if (isSupported(value, SUPPORTED_LANGUAGES)) {
    return value;
  }
  throw new Error(
    `Unsupported language "${value}". Expected one of: ${SUPPORTED_LANGUAGES.join(', ')}.`,
  );
}

function normalizeProjectType(value?: string): ProjectType | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (isSupported(value, SUPPORTED_PROJECT_TYPES)) {
    return value;
  }
  throw new Error(
    `Unsupported projectType "${value}". Expected one of: ${SUPPORTED_PROJECT_TYPES.join(', ')}.`,
  );
}

function isSupported<T extends string>(
  value: string,
  supported: readonly T[],
): value is T {
  return (supported as readonly string[]).includes(value);
}

function deriveProjectType(buildTool: BuildTool, language: Language): ProjectType {
  if (buildTool === 'gradle-build') {
    return language === 'kotlin' ? 'gradle-project-kotlin' : 'gradle-project';
  }
  // Maven has no distinct Kotlin project type: use the Maven project type with
  // the requested language, matching the Initializr fallback.
  return 'maven-project';
}

function isCoherentProjectType(
  projectType: ProjectType,
  buildTool: BuildTool,
  language: Language,
): boolean {
  return deriveProjectType(buildTool, language) === projectType;
}