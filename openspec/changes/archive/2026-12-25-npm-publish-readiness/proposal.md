## Why

Los dos paquetes publicables (`@ladislaogarcia/nx-spring-boot` y `@ladislaogarcia/create-nx-spring-boot`) se han reconstruido sobre una salida plana en `dist/`, pero todavía no hay una verificación reproducible de que:

- se instalan correctamente con `npm i`, `npm add` y `nx add`;
- el creador `npx nx create-nx-spring-boot` (o equivalente) genera un workspace Nx con una aplicación `nx-spring-boot` funcional;
- cumplen los requisitos de npmjs para publicar (campos obligatorios, `files`, `main`/`types`, `bin`, `license`, `publishConfig`, README, tamaño);
- `package.json` limita la publicación a los archivos de `dist` (no a `src/` ni a archivos de desarrollo);
- los archivos de publicación (package.json, generators.json, schema, README, .npmignore si aplica) están correctamente configurados.

Sin esta validación, subir a npmjs puede publicar archivos de desarrollo, dejar el paquete ininstalable o romper `nx add`.

## What Changes

- Nueva capacidad `npm-publish-readiness` que define los criterios de validación de instalación y publicación.
- Auditoría de `packages/nx-spring-boot/package.json` y `packages/create-nx-spring-boot/package.json`: campos, `files`, `main`, `types`, `bin`, `generators`, `publishConfig`, `engines`, `repository`, `keywords`, `author`.
- Verificación de que el build genera en `dist/` únicamente los archivos listados en `files`.
- Prueba de instalación local (Verdaccio) de ambos paquetes con `npm i`, `npm add` y `nx add`.
- Prueba del comando creador end-to-end en un directorio temporal.
- Comprobación de `npm pack` / `npm publish --dry-run` para revisar el tarball y su tamaño.
- Adición de tests/CI que fallen si se publican archivos de desarrollo o si falta un campo obligatorio.

## Capabilities

### New Capabilities
- `npm-publish-readiness`: criterios y verificación de instalación y publicación en npmjs para ambos paquetes.

### Modified Capabilities
- `test-coverage`: añadir escenarios de instalación/publicación a la suite de tests existente.

## Impact

- Paquetes afectados: `@ladislaogarcia/nx-spring-boot`, `@ladislaogarcia/create-nx-spring-boot`.
- Archivos: `package.json` de ambos paquetes, `project.json` (build/assets), `generators.json`, READMEs, `.npmignore` (si se añade).
- CI: posibles nuevos jobs/steps de validación de pack/publish.
- No se cambia la API pública ni el comportamiento del generator.