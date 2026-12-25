import { dirname } from 'path';
import { Tree, formatFiles, addProjectConfiguration, getProjects } from '@nx/devkit';
import type { ProjectGeneratorSchema } from './schema';
import { InitializrClient } from '@libs/initializr';
import type { ResolvedSelections, ResolveSelectionsOptions } from '@libs/initializr';
import {
  downloadZip,
  extractAndFlatten,
  cleanupTempDir,
  validateExtractedProject,
} from '@libs/zip';
import type { ExtractedProject, ValidationResult } from '@libs/zip';
import { getTargetsForBuildTool } from './lib/targets';
import { normalizeArtifactId, validatePackageName } from '@libs/naming';
import { copyProjectToTree } from './lib/copy-to-tree';
import { inquirerPrompter } from './inquirer-prompter';
import { promptForSelectionRequest } from './project-prompter';
import type { GeneratorDependencies, ProjectIdentity } from './interfaces';

/**
 * Generador de proyectos Spring Boot para Nx.
 *
 * Orquesta el flujo completo: valida entradas, resuelve selecciones contra
 * Initializr, descarga y extrae el ZIP, valida el proyecto extraído, lo copia
 * al árbol de Nx y registra el proyecto con sus targets de build.
 *
 * Las dependencias se inyectan por constructor para que los tests puedan
 * sustituir cualquier puerto sin hacer mock de módulos.
 */
export class SpringBootProjectGenerator {
  private static readonly SELECTION_KEYS = [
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

  constructor(private readonly deps: GeneratorDependencies) {}

  async generate(tree: Tree, options: ProjectGeneratorSchema): Promise<void> {
    const identity = this.deriveProjectIdentity(options);
    await this.validateInputs(tree, identity, options);

    const selections = await this.resolveSelectionsFor(options, identity);
    const { extracted, validation } = await this.downloadAndValidate(selections);

    // La carpeta de extracción debe sobrevivir hasta que se copien los archivos,
    // así que se limpia aquí, una vez finalizada la copia (o tras un error).
    try {
      await copyProjectToTree(tree, identity.path, extracted.projectRoot);
    } finally {
      this.deps.archive.cleanup(extracted.extractDir);
    }

    this.registerProject(tree, identity, validation.buildTool);
    if (validation.buildTool === 'maven') {
      this.ensureMavenAggregator(tree, identity, selections);
    }
    await formatFiles(tree);
  }

  /* ------------------------------------------------------------------ */
  /* Identidad del proyecto                                             */
  /* ------------------------------------------------------------------ */

  private deriveProjectIdentity(options: ProjectGeneratorSchema): ProjectIdentity {
    // Normaliza separadores de Windows: las raíces de proyectos Nx son rutas POSIX.
    const projectPath = this.validateProjectPath(options.name ?? 'apps/demo');
    return { path: projectPath, name: projectPath.split('/').pop() ?? 'demo' };
  }

  /**
   * Valida que la ruta del proyecto sea relativa al workspace y normalizada.
   * Rechaza rutas absolutas, segmentos "."/".." y segmentos vacíos para que
   * ninguna entrada pueda escribir fuera del workspace ni registrar una raíz
   * inválida en project.json.
   */
  private validateProjectPath(rawPath: string): string {
    const projectPath = rawPath.replace(/\\/g, '/');

    if (projectPath === '') {
      throw new Error(`Invalid project path "${rawPath}": expected a workspace-relative path`);
    }

    if (projectPath.startsWith('/') || /^[A-Za-z]:/.test(projectPath)) {
      throw new Error(`Invalid project path "${rawPath}": absolute paths are not allowed`);
    }

    const segments = projectPath.split('/');
    if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
      throw new Error(
        `Invalid project path "${rawPath}": "." and ".." segments and empty segments are not allowed`,
      );
    }

    return projectPath;
  }

  /* ------------------------------------------------------------------ */
  /* Resolución de selecciones                                          */
  /* ------------------------------------------------------------------ */

  private async resolveSelectionsFor(
    options: ProjectGeneratorSchema,
    identity: ProjectIdentity,
  ): Promise<ResolvedSelections> {
    const metadata = await this.deps.initializr.fetchMetadata();
    if (this.isInteractiveMode(options)) {
      const request = await promptForSelectionRequest(metadata, identity, this.deps.prompter);
      return this.deps.initializr.resolve(metadata, request);
    }
    return this.deps.initializr.resolve(metadata, this.selectionRequestFromOptions(options, identity));
  }

  private isInteractiveMode(options: ProjectGeneratorSchema): boolean {
    return SpringBootProjectGenerator.SELECTION_KEYS.every((key) => !options[key]);
  }

  private selectionRequestFromOptions(
    options: ProjectGeneratorSchema,
    identity: ProjectIdentity,
  ): ResolveSelectionsOptions {
    return {
      projectPath: identity.path,
      projectType: options.projectType,
      buildTool: options.buildTool,
      language: options.language,
      bootVersion: options.bootVersion == null ? undefined : String(options.bootVersion),
      packaging: options.packaging,
      javaVersion: options.javaVersion == null ? undefined : String(options.javaVersion),
      propertiesFormat: options.propertiesFormat,
      dependencies: options.dependencies,
      groupId: options.groupId,
      artifactId: options.artifactId,
      packageName: options.packageName,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Descarga, extracción y validación del ZIP                          */
  /* ------------------------------------------------------------------ */

  private async downloadAndValidate(
    selections: ResolvedSelections,
  ): Promise<{ extracted: ExtractedProject; validation: ValidationResult }> {
    const zipPath = await this.deps.archive.download(this.deps.initializr.zipUrl(selections));
    try {
      const extracted = await this.deps.archive.extractAndFlatten(zipPath);
      const validation = this.deps.archive.validate(
        extracted,
        selections.groupId,
        selections.artifactId,
      );
      if (!validation.valid) {
        this.deps.archive.cleanup(extracted.extractDir);
        throw new Error(`ZIP validation failed:\n${validation.errors.join('\n')}`);
      }
      return { extracted, validation };
    } finally {
      this.deps.archive.cleanup(dirname(zipPath));
    }
  }

  /* ------------------------------------------------------------------ */
  /* Validación de entradas y registro del proyecto                     */
  /* ------------------------------------------------------------------ */

  private async validateInputs(
    tree: Tree,
    identity: ProjectIdentity,
    options: ProjectGeneratorSchema,
  ): Promise<void> {
    if (tree.exists(identity.path)) {
      throw new Error(`Path "${identity.path}" already exists in workspace`);
    }

    // `getProjects` devuelve un mapa vacío para un proyecto ausente, así que
    // no se necesita un catch-all; una configuración corrupta propaga en lugar
    // de leerse como "no registrado".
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

  private registerProject(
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

  /**
   * Crea o actualiza el POM agregador raíz para un proyecto Maven. El ejecutor
   * @nx/maven mantiene el grafo de proyectos basado en el POM raíz, así que un
   * módulo Maven solo se construye si está incluido en un reactor. Si el POM
   * raíz no existe o es un agregador, se añade el módulo; si el POM raíz no es
   * un agregador, se deja intacto para no reescribir el proyecto del usuario.
   */
  private ensureMavenAggregator(
    tree: Tree,
    identity: ProjectIdentity,
    selections: ResolvedSelections,
  ): void {
    const rootPom = 'pom.xml';
    const moduleTag = `<module>${identity.path}</module>`;

    if (!tree.exists(rootPom)) {
      tree.write(
        rootPom,
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<project xmlns="http://maven.apache.org/POM/4.0.0"',
          '         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"',
          '         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">',
          '  <modelVersion>4.0.0</modelVersion>',
          `  <groupId>${selections.groupId}</groupId>`,
          `  <artifactId>${selections.artifactId}-aggregator</artifactId>`,
          '  <version>1.0.0</version>',
          '  <packaging>pom</packaging>',
          '  <modules>',
          `    ${moduleTag}`,
          '  </modules>',
          '</project>',
          '',
        ].join('\n'),
      );
      return;
    }

    const content = tree.read(rootPom, 'utf-8') ?? '';
    if (content.includes(moduleTag)) {
      return;
    }

    const modulesMatch = content.match(/<modules>([\s\S]*?)<\/modules>/);
    if (modulesMatch) {
      tree.write(
        rootPom,
        content.replace(
          modulesMatch[0],
          `<modules>${modulesMatch[1]}    ${moduleTag}\n  </modules>`,
        ),
      );
      return;
    }

    if (/<packaging>\s*pom\s*<\/packaging>/.test(content)) {
      tree.write(
        rootPom,
        content.replace(
          /<\/project>/,
          `  <modules>\n    ${moduleTag}\n  </modules>\n</project>`,
        ),
      );
    }
  }
}

/* ------------------------------------------------------------------ */
/* Adaptadores de producción y exportación por defecto                */
/* ------------------------------------------------------------------ */

/**
 * Adaptadores de producción: envuelven los helpers de `@libs/*` y
 * `inquirer` tras las interfaces de puerto de `GeneratorDependencies`.
 */
const defaultDependencies: GeneratorDependencies = {
  initializr: InitializrClient.getInstance(),
  archive: {
    download: downloadZip,
    extractAndFlatten,
    validate: validateExtractedProject,
    cleanup: cleanupTempDir,
  },
  prompter: inquirerPrompter,
};
const generator = new SpringBootProjectGenerator(defaultDependencies);
export const projectGenerator = generator.generate.bind(generator);

export default projectGenerator;
