## Why

El plugin del paquete `@ladislaogarcia/nx-spring-boot` tiene el lint rojo (6 errores y 1 aviso), el generador `preset` solo expone Maven/Java aunque el generador de proyectos soporta las seis combinaciones de Initializr, y `ng-add` es un no-op que se anuncia como si añadiera el plugin a un workspace existente. Por otra parte, CI y publicación usan `npm i` con Node no fijado en algunos jobs, no tienen matriz de smoke ni pruebas antes de publicar, commitlint no tiene configuración y la paridad de targets Maven/Gradle está documentada pero no cubierta por tests.

Con el preset y `ng-add` ya integrados, y con la preparación de publicación completada, toca consolidar la calidad del paquete, la API del preset y el flujo de release antes del siguiente publicado.

## What Changes

- **Lint del plugin.** Corregir los 6 errores y 1 aviso: añadir un shim de raíz para `preset` (coherente con el que existe para `generator`), eliminar el generador `ng-add` no-op, declarar `ts-jest` en el paquete del plugin y marcar `@nx/gradle`/`@nx/maven` como dependencias resueltas por nombre de executor en la regla `dependency-checks`. Actualizar build, `package.json`, README, pruebas y la especificación afectada.
- **Preset.** Exponer `buildTool`, `language` y `projectType` con los valores por defecto actuales (Maven/Java) y resolución de las seis combinaciones Maven/Gradle × Java/Groovy/Kotlin. Definir la normalización de combinaciones incoherentes, añadir pruebas unitarias del mapeo, actualizar el README y la matriz de smoke de instalación para las seis combinaciones en CI.
- **`ng-add`.** Eliminar el generador no-op y su registro/build/archivo, y documentar que `nx add` (o la instalación) ya instala y registra el paquete. Es un cambio **BREAKING** para quien invoque `nx generate ng-add`, pero no pierde funcionalidad: el generador no hacía nada. Actualizar `generators.spec.ts`, la documentación y las especificaciones.
- **CI.** Usar `npm ci` en los jobs de lint/test/build, fijar Node 20 explícitamente en todos los jobs, ampliar la prueba de instalación a la matriz de seis combinaciones y añadir la comprobación de commitlint en los PR.
- **Publicación.** Ejecutar `contract`, `typecheck` y lint antes de publicar, verificar el contenido de los tarballs y que las versiones de los dos paquetes coincidan, y publicar con provenance/OIDC (permisos `id-token: write`) manteniendo el disparador actual de release. La migración a `nx release` queda como seguimiento porque exigiría redefinir el flujo de versionado y el disparador.
- **Commitlint.** Añadir `commitlint.config.js` con el preset conventional, un hook local `commit-msg` y un job de comprobación en PR.
- **Paridad de targets.** Mantener y actualizar la matriz de la documentación y añadir pruebas que verifiquen los targets generados para Maven y Gradle, incluyendo que Gradle no expone `start`, `stop` ni `install-dependencies`.

## Capabilities

### New Capabilities

- `preset-options`: opciones del generador `preset` (`buildTool`, `language`, `projectType`), valores por defecto, resolución de las seis combinaciones, esquema, pruebas unitarias y documentación.
- `plugin-generators-and-lint`: superficie de generadores del paquete (`project` y `preset`; sin `ng-add`), shim de raíz para `preset`, lint limpio, dependencias/`ts-jest` y coherencia entre build, `package.json`, README y pruebas.
- `ci-cd-hardening`: endurecimiento del pipeline de CI y publicación (`npm ci`, Node 20, matriz de smoke, pruebas antes de publicar, verificación de tarballs/versiones y provenance).
- `commitlint-enforcement`: configuración conventional, hook local de mensaje de commit y comprobación de commitlint en PR.

### Modified Capabilities

- `spring-boot-project-generator`: reemplazar el requisito de que el paquete NO expone un generador `preset` por la exposición del generador `preset` y su comportamiento de opciones (delta).
- `nx-target-generator`: reflejar que `@nx/maven` y `@nx/gradle` son dependencias directas del plugin y se excluyen de la comprobación de dependencias no usadas porque se referencian por nombre de executor; añadir cobertura de la paridad de targets (delta).
- `npm-publish-readiness`: añadir criterios de hardening de CI/publicación: pruebas y typecheck antes de publicar, verificación de tarballs, coincidencia de versiones y provenance (delta).

## Impact

Afecta a `packages/nx-spring-boot` (`generators.json`, `package.json`, `project.json`, `preset.ts`, `preset-schema.json`, `src/preset.ts`, `src/lib/targets.ts`, `eslint.config.mjs`, `generators.spec.ts`, README), el shim de raíz `preset.ts`, la configuración de commitlint y hook de husky, los workflows `.github/workflows/ci.yml` y `npm-publish.yml`, y las especificaciones/pruebas de OpenSpec. El cambio **BREAKING** es la eliminación del generador `ng-add` (no-op). Las dependencias de ejecutores se mantienen y se documentan; los defaults del preset siguen siendo Maven/Java, por lo que los usuarios actuales no cambian de comportamiento. La publicación con provenance requiere un repositorio público y permisos OIDC; el flujo manual de release se mantiene.