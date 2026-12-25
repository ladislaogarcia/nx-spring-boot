## Context

El repositorio es un workspace Nx 24.1.1 con dos paquetes publicables: el plugin `@ladislaogarcia/nx-spring-boot` (salida plana en `dist/`) y el creador `@ladislaogarcia/create-nx-spring-boot` (salida en `dist/create-nx-spring-boot/`). El plugin tiene generadores `project`, `preset` y un `ng-add` que actualmente no hace nada. El build del plugin usa esbuild con entradas adicionales (`src/generator.ts`, `src/preset.ts`, `src/ng-add.ts`) y copia assets a `dist/`; `generators.json` referencia `./generator`, `./preset` y `./ng-add` desde la raíz del paquete, y solo existe un shim de raíz para `generator.ts`. El lint del plugin falla por rutas de `preset`/`ng-add`, falta de `schema` en `ng-add`, `ts-jest` no declarado y `@nx/gradle`/`@nx/maven` detectados como no usados (se referencian como cadenas de executor). El preset hardcodea Maven/Java y su esquema solo acepta `appPath`. La documentación ya describe la matriz de targets y las seis combinaciones, pero no hay pruebas que verifiquen los targets generados. CI y publicación no usan `npm ci` de forma uniforme, no fijan Node en todos los jobs, la smoke solo cubre Maven/Java y la publicación no ejecuta contract/typecheck ni usa provenance.

## Goals / Non-Goals

**Goals:**
- Dejar el lint del plugin en verde sin debilitar la detección de dependencias reales.
- Definir una superficie de generadores coherente: `project` y `preset`, sin el `ng-add` no-op.
- Dar opciones al preset para las seis combinaciones, con defaults compatibles y pruebas.
- Endurecer CI y publicación: instalación reproducible, Node fijado, smoke de matriz, pruebas antes de publicar y provenance.
- Añadir commitlint configuration/hook/comprobación PR y fijar la paridad de targets con pruebas.

**Non-Goals:**
- No cambiar la API del generador `project` ni los defaults del preset (siguen siendo Maven/Java).
- No migrar el flujo de publicación a `nx release` en este cambio; se mantiene el disparador por release y se añaden verificaciones. La migración sería un cambio separado.
- No publicar a npmjs ni crear MR/PR en este cambio.
- No implementar un `ng-add` que haga cosas distintas de instalar/registrar: se elimina el no-op y se documenta el flujo de `nx add`.

## Decisions

1. **Mantener `@nx/maven`/`@nx/gradle` como dependencias directas y excluirlas de `dependency-checks`.**
   - Por qué: los targets generados referencian ejecutores por nombre (`@nx/maven:maven`, `@nx/gradle:gradle`); si no están instalados, el consumidor tendría que añadirlos manualmente. Mantenerlos como dependencias directas evita pasos extra y es lo que ya hace el paquete.
   - Alternativa: eliminarlos de `dependencies` y documentar/instalar los plugins opcionales. Se descarta porque obliga a pasos adicionales y contradice el funcionamiento actual de la smoke/creador.
   - La especificación `nx-target-generator` se actualiza para reflejar las dependencias directas; en `packages/nx-spring-boot/eslint.config.mjs` se añaden a `ignoredDependencies` con un comentario que explica que se usan como cadenas de executor, no como imports.

2. **Eliminar el generador `ng-add` no-op.**
   - Por qué: no realiza acciones, su descripción es engañosa y genera errores de lint/schema y trabajo de mantenimiento. `nx add` ya instala el paquete y lo registra por descubrimiento automático; no se pierde funcionalidad.
   - Alternativa: mantenerlo como no-op con un schema mínimo. Se descarta porque sigue exponiendo una capacidad que no hace.
   - Se eliminan `src/ng-add.ts`, su entrada en `generators.json`, su entrada en `additionalEntryPoints`, `ng-add.js` de `files`, la documentación y la prueba que esperaba tres generadores. Se añade un shim de raíz `preset.ts` que reexporta `src/preset.ts`, igual que existe `generator.ts`.

3. **Preset con opciones y resolución explícita.**
   - El esquema del preset acepta `appPath`, `buildTool` (`maven-build`/`gradle-build`), `language` (`java`/`groovy`/`kotlin`) y `projectType` (`maven-project`/`gradle-project`/`gradle-project-kotlin`), con defaults `maven-build`/`java`/`maven-project`.
   - Se implementa una función pura de resolución (testable sin red) que aplica defaults, deriva `projectType` de `buildTool`/`language` y normaliza combinaciones incoherentes según la matriz documentada (p. ej. Maven+Kotlin usa `maven-project` con Kotlin; Gradle+Kotlin usa `gradle-project-kotlin`). Si el usuario proporciona `projectType` coherente se respeta; si no, se deriva.
   - El preset pasa el resultado al generador de proyectos existente, reutilizando la validación, Initializr, copia, registro y agregador. Los tests unitarios cubren defaults, las seis combinaciones y casos incoherentes; la smoke de CI cubre la instalación y el build real de las seis combinaciones.
   - Alternativa: exponer solo `buildTool`/`language` y derivar todo. Se descarta porque `projectType` es una opción explícita útil y el usuario pidió las tres.

4. **Shim de raíz para `preset`.**
   - Se añade `packages/nx-spring-boot/preset.ts` con un reexport desde `./src/preset`, paralelo a `generator.ts`. `generators.json` mantiene `./preset`; el build sigue compilando `src/preset.ts` a `dist/preset.js` y publicando el archivo flat. Esto resuelve la comprobación del plugin en el árbol de origen sin cambiar la estructura de publicación.
   - Alternativa: cambiar las rutas a `./src/preset` o `./dist/preset`. Se descarta porque la primera no existe en el paquete publicado y la segunda requeriría reescribir el registro en cada etapa.

5. **CI reproducible y matriz de smoke.**
   - `npm ci` en los jobs de instalación, Node 20 explícito con caché de npm en todos los jobs, y una matriz `buildTool` × `language` de seis combinaciones en `install-smoke`. Cada combinación crea un workspace, instala el tarball del plugin, ejecuta el preset con las opciones y construye la app.
   - Alternativa: una sola job con pasos secuenciales. Se descarta porque la matriz falla rápido por combinación y paraleliza.
   - La smoke no sustituye a las pruebas de contrato; complementa la instalación real con el tarball empacado.

6. **Publicación con verificaciones y provenance, manteniendo el flujo manual.**
   - El job de build ejecuta `contract`, `typecheck` y lint después de compilar; el job de publicación recompila, vuelve a ejecutar las verificaciones, comprueba que los dos `package.json` de `dist` tienen la misma versión y que los tarballs no contienen archivos prohibidos, y publica con `--provenance` y permisos `id-token: write`.
   - Se mantiene el disparador `release: types: [created]` y el token `NODE_AUTH_TOKEN`; la provenance requiere repositorio público y permisos OIDC. `nx release` se excluye como cambio separado porque el disparador y el flujo de versionado actuales no encajan sin redefinir el proceso.
   - Alternativa: migrar a `nx release` ahora. Se descarta por el cambio de flujo y el riesgo de tocar el versionado/tagging en el mismo cambio que el endurecimiento.

7. **Commitlint con config, hook y comprobación PR.**
   - `commitlint.config.js` en ESM (el paquete raíz es `type: module`) con `extends: ['@commitlint/config-conventional']`; un hook `.husky/commit-msg` que ejecuta commitlint; y un job de PR que valida el rango `base..head`. La comprobación en push a main no se añade para no duplicar la validación del PR; el hook cubre los commits locales.
   - Alternativa: solo la config y el job de PR. Se añade el hook porque el repo ya tiene husky y `lint:commit`, y así la misma regla se aplica localmente.

8. **Paridad de targets con pruebas y documentación.**
   - La documentación ya explica la matriz; se añaden pruebas que verifiquen los targets registrados en proyectos generados (Maven con los ocho targets y Gradle con los cinco), incluyendo la ausencia de Maven-only en Gradle. La prueba puede usar el generador con puertos falsos en la suite unitaria y/o una aserción de contrato sobre el `project.json` generado.
   - Alternativa: confiar solo en la prueba unitaria del mapa de targets. Se descarta porque no verifica el `project.json` final que consume el usuario.

## Risks / Trade-offs

- **[Riesgo] Eliminación de `ng-add` es un cambio BREAKING** para quienes lo invoquen, aunque sea no-op. → Mitigación: documentarlo, actualizar README/tests/specs y comunicarlo en el mensaje de cambio; no se publica sin una versión mayor si el usuario lo considera breaking.
- **[Riesgo] La matriz de smoke Gradle/Kotlin/Groovy puede fallar por JDK, wrapper o descargas de Initializr.** → Mitigación: usar la misma configuración que la smoke Maven/Java, fijar Node/JDK si es necesario y ejecutar la matriz en CI antes de publicar; si una combinación falla por infra, corregir el runner antes de aceptar el cambio.
- **[Riesgo] `ignoredDependencies` para `@nx/gradle`/`@nx/maven` podría ocultar dependencias futuras no usadas.** → Mitigación: comentario explícito, revisión en PR y límite a esos dos paquetes; si el uso cambia, la regla volverá a ser informativa.
- **[Riesgo] Provenance/OIDC puede fallar si el repositorio no es público o no está configurado.** → Mitigación: el job de publicación falla antes de publicar si las verificaciones fallan; la provenance se prueba en un release de pruebas o se ajusta a trusted publishing si el entorno lo requiere.
- **[Riesgo] `npm ci` requiere lockfile actualizado** y la matriz aumenta el tiempo/coste de CI. → Mitigación: validar el lockfile y aceptar el coste por la cobertura real de las seis combinaciones; se puede reducir la matriz si el tiempo es problemático.
- **[Riesgo] La función de resolución del preset puede tener casos límite** (projectType incoherente, idioma con projectType ambiguo). → Mitigación: tests unitarios explícitos y delegar la validación final al generador de proyectos.

## Migration Plan

1. Implementar los cambios en la rama actual (`modern-web`/`hybrid-refactor` según el trabajo en curso) sin commit/push hasta indicación.
2. Añadir el shim de raíz, eliminar `ng-add`, actualizar build/package/README/tests y ejecutar lint, typecheck, build y pruebas unitarias.
3. Implementar las opciones del preset y sus tests; ejecutar los tests unitarios y una smoke local de al menos una combinación no-Maven/Java (Gradle/Kotlin) si el entorno lo permite.
4. Actualizar `ci.yml` y `npm-publish.yml`, validar la sintaxis YAML y ejecutar los jobs locales equivalentes (lint/test/build/contract) y una simulación de la matriz.
5. Añadir commitlint config/hook y validar con commits reales o `commitlint --from`/`--to`; añadir el job de PR.
6. Actualizar las especificaciones y deltas de OpenSpec, validar el cambio y, solo si el usuario lo pide, commitear/empujar. No se publica nada.

**Rollback:** revertir los cambios de la rama (o restaurar `ng-add` y el shim) y no ejecutar el job de publicación; los cambios de CI/publicación no afectan a paquetes ya publicados.

## Open Questions

- ¿Se confirma la eliminación de `ng-add` o se prefiere mantenerlo como no-op con schema? (La propuesta recomienda eliminarlo.)
- ¿Se confirman las dependencias directas de `@nx/maven`/`@nx/gradle` y la actualización de la especificación, o se prefiere eliminarlas y exigir plugins opcionales al consumidor?
- ¿Se acepta dejar `nx release` para un cambio separado o se debe integrar ahora?
- ¿Qué versión de Java/JDK debe fijarse en la matriz de smoke para Gradle/Kotlin/Groovy para evitar fallos de runner?
- ¿Se añade el hook local de commit-msg o solo la config y la comprobación de PR?