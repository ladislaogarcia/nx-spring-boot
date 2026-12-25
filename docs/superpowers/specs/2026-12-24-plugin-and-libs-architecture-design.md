# Diseño: arquitectura del plugin y las bibliotecas

## Intención

Resolver los tres hallazgos de revisión (publicación, disponibilidad de executors y limpieza de extracción) y reorganizar primero el código interno de `packages/nx-spring-boot`, y después `libs/`, haciendo más explícitos los límites de responsabilidad sin alterar las APIs públicas de los paquetes ni los proyectos generados.

## Enfoques considerados

1. **Solo correcciones puntuales.** Cambiar publicación/dependencias/limpieza y conservar el árbol actual. Menor riesgo, pero no satisface la petición de arquitectura.
2. **Reorganización interna por responsabilidad (elegido).** Ordenar módulos en el plugin y cada librería por dominio y función; mantener nombres de paquetes, exports y entradas Nx; actualizar imports, aliases, build y pruebas en el mismo movimiento. Es el alcance alineado con la petición y evita rediseñar los límites del monorepo.
3. **Rediseñar el monorepo.** Renombrar o reagrupar paquetes Nx, crear paquetes de integración nuevos y cambiar APIs/artefactos. Se descarta porque aumenta incompatibilidad y alcance sin evidencia de que sea necesaria para resolver los hallazgos.

## Decisiones de diseño

- La publicación se iniciará desde una GitHub Action del repositorio. La raíz del monorepo seguirá con `private: true`; la Action ejecutará Nx Release y los targets `nx-release-publish`/`packageRoot` existentes para publicar los paquetes configurados desde `dist`, en lugar de ejecutar `npm publish` sobre el manifiesto raíz. La Action usará el secreto de npm correspondiente y no se probará haciendo una publicación real.
- `@nx/maven` y `@nx/gradle` se declararán como dependencias del paquete del plugin, dado que los targets generados referencian ambos executors. Se validará el empaquetado y la resolución de executors con una instalación limpia.
- La limpieza del directorio extraído se garantizará también cuando falle la validación posterior a la extracción; se añadirá una prueba de regresión que compruebe esa ruta.
- El plugin se reorganizará primero en módulos internos agrupados por responsabilidad. Se preservarán las entradas que consume Nx (`generators.json`, factory, schema), los nombres de proyectos y los exports/archivos publicados. Los helpers quedarán bajo una convención consistente y las rutas de configuración/build se actualizarán juntas.
- A continuación, `libs/initializr`, `libs/naming` y `libs/zip` se reorganizarán internamente por sus responsabilidades actuales, preservando sus nombres de proyecto Nx, aliases públicos `@libs/*` y facades `src/index.ts`. No se combinarán bibliotecas ni se crearán dependencias circulares.
- Se actualizarán imports, `project.json`, tsconfigs, Jest mappings, reglas de Nx/CI y documentación solo donde dependan de rutas internas movidas.

## Objetivos y no objetivos

**Objetivos:** corregir los tres defectos reportados; hacer el árbol del plugin y de sus bibliotecas más fácil de navegar; asegurar que build, type-check, tests, publicación y estructura de paquete continúen coherentes.

**No objetivos:** cambiar el comportamiento del generador, el formato de los proyectos Spring Boot, las APIs/exportaciones públicas, los nombres de paquetes/proyectos Nx o introducir nuevos límites de paquetes.

## Restricciones y validación

- No se ha podido consultar documentación externa actual de Nx porque Context7 rechazó la autenticación; antes de implementar detalles dependientes de Nx se verificará el soporte disponible en la versión instalada o se informará de cualquier limitación.
- Cada movimiento de archivos debe actualizar sus referencias en la misma fase.
- Verificación prevista: pruebas focalizadas del generador y targets; lint, type-check, build y tests Nx relevantes; inspección del contenido de `dist` y del paquete; validación del workflow y de la configuración Nx de publicación sin publicar realmente en npm.

## Pendiente para implementación

El implementador decidirá nombres exactos de subdirectorios a partir de las responsabilidades existentes, evitando carpetas de un único archivo cuando no mejoren la navegación. No se modificarán APIs públicas ni se publicará ningún paquete durante la verificación.
