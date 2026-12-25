import type { Tree } from '@nx/devkit';

/**
 * Generador `ng-add` para `nx add @ladislaogarcia/nx-spring-boot`.
 *
 * `nx add` instala el plugin y lo registra antes de ejecutar este generador;
 * aquí no se realizan acciones adicionales. La creación de una aplicación se
 * hace con el generador `project` o con el preset de workspace.
 */
export default async function ngAdd(_tree: Tree): Promise<void> {
  // Sin acciones adicionales: la instalación y registro las hace `nx add`.
}