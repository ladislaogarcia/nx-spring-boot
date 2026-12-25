import type { Tree } from '@nx/devkit';
import { projectGenerator } from './generator';
import type { ProjectGeneratorSchema } from './schema';
import { resolvePresetOptions, type PresetOptions } from './lib/preset-options';

/**
 * Generador de preset para `create-nx-workspace` y de aplicación para
 * `nx generate @ladislaogarcia/nx-spring-boot:preset`.
 *
 * Crea una aplicación reutilizando el generador de proyectos (y por tanto el
 * flujo completo de Initializr, validación, copia, registro y agregador).
 * Por defecto usa Maven/Java en `apps/demo`; `buildTool`, `language` y
 * `projectType` permiten elegir cualquiera de las seis combinaciones.
 */
export default async function preset(
  tree: Tree,
  options: PresetOptions = {},
): Promise<void> {
  const resolved = resolvePresetOptions(options);
  const schema: ProjectGeneratorSchema = {
    name: resolved.appPath,
    projectType: resolved.projectType,
    buildTool: resolved.buildTool,
    language: resolved.language,
  };

  await projectGenerator(tree, schema);
}