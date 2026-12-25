import type { Tree } from '@nx/devkit';
import { projectGenerator } from './generator';
import type { ProjectGeneratorSchema } from './schema';

/**
 * Generador de preset para `create-nx-workspace` y de aplicación para
 * `nx generate @ladislaogarcia/nx-spring-boot:preset`.
 *
 * Crea una aplicación Maven/Java por defecto reutilizando el generador de
 * proyectos (y por tanto el flujo completo de Initializr, validación, copia,
 * registro y agregador Maven). La ruta se puede cambiar con `appPath`.
 */
export default async function preset(
  tree: Tree,
  options: { appPath?: string },
): Promise<void> {
  const schema: ProjectGeneratorSchema = {
    name: options.appPath ?? 'apps/demo',
    projectType: 'maven-project',
    buildTool: 'maven-build',
    language: 'java',
  };

  await projectGenerator(tree, schema);
}