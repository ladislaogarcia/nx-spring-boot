## Context

El workspace Nx 24.1.1 publica dos paquetes independientes:

- `@ladislaogarcia/nx-spring-boot` (plugin/generator): salida en `dist/` (raíz del workspace), con `index.js`, `index.d.ts`, `generator.js`, `schema.json`, `generators.json`, `package.json`, `README.md`.
- `@ladislaogarcia/create-nx-spring-boot` (creador de workspace): salida en `dist/create-nx-spring-boot/`, con `index.js`, `package.json`, `README.md`.

Ambos paquetes tienen `publishConfig.access: public` y `release.manifestRootsToUpdate` apuntando a la salida de build. No existe verificación automatizada de que el tarball contenga solo los archivos declarados en `files`, ni de que el paquete se instale con `npm i`/`npm add`/`nx add`, ni del comando creador end-to-end.

## Goals / Non-Goals

**Goals:**
- Definir los criterios de instalación y publicación para ambos paquetes.
- Asegurar que `package.json` limita la publicación a los archivos de `dist` (vía `files`).
- Verificar instalación con `npm i`, `npm add` y `nx add` en un workspace Nx existente.
- Verificar el comando creador `npx nx create-nx-spring-boot` (o equivalente) end-to-end.
- Cumplir los requisitos de npmjs (campos, README, licencia, tamaño, tarball).
- Añadir tests/CI que fallen si se publican archivos de desarrollo o falta un campo.

**Non-Goals:**
- No cambiar la API pública del generator ni el comportamiento del plugin.
- No publicar a npmjs real en esta fase (solo `--dry-run` y Verdaccio local).
- No añadir firma de paquetes ni provenance.

## Decisions

1. **Fuente de verdad del tarball: `files` en package.json.**
   - El plugin lista explícitamente `index.js`, `index.d.ts`, `generator.js`, `schema.json`, `generators.json`, `README.md`, `package.json`.
   - El creador lista `index.js`, `README.md`, `package.json`.
   - Alternativa: usar `.npmignore`. Se descarta porque `files` es más explícito y reduce el riesgo de publicar `src/`.

2. **Build como única fuente de la publicación.**
   - `nx-release-publish` usa `packageRoot: "dist"` (plugin) y `dist/create-nx-spring-boot` (creador).
   - Los assets del build copian `package.json`, `generators.json`, `README.md`, `schema.json` desde `packages/...` a `dist/`.
   - Se añadirá un check de que `dist/` no contenga `src/` ni archivos de test.

3. **Verificación de instalación con Verdaccio local.**
   - Se reutiliza el registro local ya configurado (puerto 4874) con uplink a npmjs.
   - Se publican ambos paquetes con tag `e2e` y se instalan en un workspace Nx limpio.
   - `nx add` se prueba contra el registry local.

4. **Comando creador.**
   - El paquete `@ladislaogarcia/create-nx-spring-boot` expone el binario `create-nx-spring-boot` (nombre de comando npm; el paquete sigue siendo `@ladislaogarcia/create-nx-spring-boot`).
   - El comando canónico es `npx @ladislaogarcia/create-nx-spring-boot <workspace-name>` (equivalente a `npx create-nx-workspace` con preset).
   - Se documentará en el README y se probará end-to-end en un directorio temporal.

5. **Validación de campos npmjs.**
   - Campos obligatorios: `name`, `version`, `description`, `main`, `types` (plugin), `license`, `files`, `publishConfig.access`.
   - Campos recomendados: `repository`, `keywords`, `author`, `engines`, `homepage`, `bugs`.
   - Se añadirá un test de schema de package.json (Ajv o validación manual) que falle si falta alguno.

6. **Tests de tarball.**
   - `npm pack --dry-run` en cada `dist/` para listar archivos y tamaño.
   - Test automatizado que verifique que el tarball no incluya `src/`, `*.test.js`, `*.spec.js`, `jest.config.*`, `tsconfig.*`.

## Risks / Trade-offs

- [Verdaccio proxy] → Si el uplink a npmjs falla, la instalación de dependencias transitive puede fallar. Mitigación: caché local + proxy.
- [nx add] → Puede requerir versión publicada; se prueba con tag `e2e`.
- [tamaño del tarball] → El plugin bundlea `@nx/devkit`, `adm-zip`, `inquirer`; verificar que no exceda límites razonables.
- [README] → Debe existir en `dist/`; el build lo copia. Verificar que no esté vacío.
- [compatibilidad Node] → Añadir `engines.node` si no existe.

## Migration Plan

1. Auditar y completar `package.json` de ambos paquetes.
2. Añadir `.npmignore` solo si `files` no es suficiente (decisión: no añadir, `files` basta).
3. Añadir tests de package.json y tarball.
4. Actualizar CI para ejecutar pack dry-run y validación de campos.
5. Probar instalación y creador end-to-end con Verdaccio.
6. Documentar en README los comandos de instalación y creación.

## Open Questions

- ¿Se quiere publicar el creador como `create-nx-spring-boot` (sin scope) además de `@ladislaogarcia/create-nx-spring-boot`? (npm convention para `npx create-*`).

  > **Answer:** Si
- ¿Se requiere `engines.node` con versión mínima?

  > **Answer:** Si
- ¿Se añade `repository`/`homepage`/`bugs` a package.json?

  > **Answer:** Si