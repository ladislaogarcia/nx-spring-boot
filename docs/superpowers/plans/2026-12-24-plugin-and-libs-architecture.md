# Arquitectura del plugin y libs — Plan de implementación

> **Para agentes implementadores:** subhabilidad requerida: usar `superpowers:subagent-driven-development` (recomendado) o `superpowers:executing-plans` para implementar el plan tarea por tarea. Los pasos usan casillas (`- [ ]`) para seguimiento.

**Objetivo:** Corregir la publicación, la resolución de executors y la limpieza temporal, y ordenar primero el plugin y luego sus bibliotecas internas sin cambiar sus interfaces públicas.

**Arquitectura:** La GitHub Action ejecutará Nx Release solo para los dos paquetes npm, publicando sus directorios de `dist`; la raíz del workspace seguirá privada. El plugin agrupará su implementación de generador por responsabilidad con una fachada estable; después cada `libs/*` organizará sus módulos internos por responsabilidad, preservando nombres de proyectos y barrels públicos.

**Stack:** Nx 24.1.1, TypeScript, Jest, npm workspaces, GitHub Actions.

**Diseño:** `docs/superpowers/specs/2026-12-24-plugin-and-libs-architecture-design.md`

## Restricciones globales

- La raíz del workspace conserva `"private": true`.
- La publicación se inicia en GitHub Actions y nunca publica desde el manifiesto raíz.
- Nx Release publica solo `@ladislaogarcia/nx-spring-boot` y `@ladislaogarcia/create-nx-spring-boot` desde sus `packageRoot` bajo `dist`.
- `@nx/maven` y `@nx/gradle` se fijan en la versión `24.1.1`, alineada con Nx del workspace.
- Se preservan nombres y exports de paquetes, nombres de proyectos Nx, entrada del generador, schema publicado y targets generados.
- No ejecutar una publicación npm real durante la verificación.
- No crear dependencias circulares entre `libs`.

## Enfoque de revisión

- Falla de validación tras extraer el ZIP → se limpia `extracted.extractDir` y el directorio del ZIP; prueba de generador de validación inválida.
- Workspace consumidor sin instalar plugins Maven/Gradle por separado → los paquetes executors se resuelven desde las dependencias del plugin; comprobar paquete y resolución en una instalación limpia o harness equivalente.
- GitHub Release que inicia el workflow → se construyen artefactos primero y la publicación en dry-run solo incluye los dos proyectos publicables.
- Movimiento de la fachada/entrypoint del plugin → `generators.json`, `dist/generator.js` y `dist/schema.json` mantienen las rutas públicas; pruebas de configuración y paquete.
- Imports profundos de `libs` tras reorganizar → barrels `@libs/initializr`, `@libs/naming`, `@libs/zip` siguen exportando lo mismo; suites y type-check verifican las rutas.

---

### Tarea 1: Limpieza de extracción y dependencias de executors

**Archivos:**
- Modificar: `packages/nx-spring-boot/src/generator.ts`
- Modificar: `packages/nx-spring-boot/src/generator.test.ts`
- Modificar: `packages/nx-spring-boot/package.json`
- Modificar: `package-lock.json`

**Interfaces:**
- Consume: `GeneratorDependencies.archive.extractAndFlatten`, `validate`, `cleanup`.
- Produce: `getTargetsForBuildTool()` continúa devolviendo `@nx/maven:maven` o `@nx/gradle:gradle`; el package manifest del plugin incluye ambos executors en versión `24.1.1`.

- [ ] **Paso 1: Añadir prueba de regresión para la limpieza en fallo de validación**

En `generator.test.ts`, ampliar el caso de validación inválida para afirmar que se llamó `cleanup(extractRoot)` además de limpiar el directorio temporal que contiene el ZIP. Mantener la aserción del error `ZIP validation failed`.

- [ ] **Paso 2: Ejecutar la prueba y confirmar que falla**

Ejecutar: `npx nx test @ladislaogarcia/nx-spring-boot --runInBand`
Esperado: falla porque `extractRoot` no aparece entre las llamadas a `cleanup` en esa ruta.

- [ ] **Paso 3: Garantizar limpieza de extracción si falla la validación**

En `downloadAndValidate()` asegurar que, después de una extracción exitosa, `extracted.extractDir` se limpie si la validación falla; en el camino válido debe seguir sobreviviendo hasta `copyProjectToTree()`. No limpiar dos veces en éxito.

- [ ] **Paso 4: Añadir las dependencias de executors**

Añadir `@nx/maven: 24.1.1` y `@nx/gradle: 24.1.1` a `packages/nx-spring-boot/package.json`; actualizar `package-lock.json` mediante `npm install --package-lock-only`.

- [ ] **Paso 5: Ejecutar la suite focalizada**

Ejecutar: `npx nx test @ladislaogarcia/nx-spring-boot --runInBand`
Esperado: pruebas del plugin pasan y ambas dependencias aparecen como directas en el manifiesto del paquete.

### Tarea 2: Publicación npm desde GitHub Actions con Nx Release

**Archivos:**
- Modificar: `nx.json`
- Modificar: `.github/workflows/npm-publish.yml`
- Verificar: `packages/nx-spring-boot/project.json`
- Verificar: `packages/create-nx-spring-boot/project.json`

**Interfaces:**
- Consume: los targets existentes `nx-release-publish` con `packageRoot: dist` y `dist/create-nx-spring-boot`.
- Produce: `nx.json` selecciona solo `@ladislaogarcia/nx-spring-boot` y `@ladislaogarcia/create-nx-spring-boot` en release; el workflow construye ambos antes de `nx release publish` y pasa `NODE_AUTH_TOKEN`.

- [ ] **Paso 1: Restringir el conjunto de proyectos de release**

Configurar `release.projects` en `nx.json` con solo los nombres de proyecto `@ladislaogarcia/nx-spring-boot` y `@ladislaogarcia/create-nx-spring-boot`. No incluir `libs/*`, el proyecto E2E ni la raíz.

- [ ] **Paso 2: Actualizar la Action para construir y publicar con Nx Release**

En el job de publicación activado por `release.created`, mantener setup de Node/npm y `npm ci`; ejecutar `npx nx run-many -t build --projects=@ladislaogarcia/nx-spring-boot,@ladislaogarcia/create-nx-spring-boot` y después `npx nx release publish --yes`. Mantener `NODE_AUTH_TOKEN: ${{ secrets.npm_token }}` en el paso de publicación. Eliminar `npm publish` desde la raíz.

- [ ] **Paso 3: Validar el release en modo dry-run**

Ejecutar: `npx nx release publish --dry-run --verbose`
Esperado: Nx identifica únicamente los dos paquetes indicados y resuelve sus `packageRoot` de `dist`; no se sube ningún paquete. Si el dry-run exige artefactos, construir primero los dos proyectos y repetir.

- [ ] **Paso 4: Validar el YAML y los builds**

Ejecutar: `npx nx run-many -t build --projects=@ladislaogarcia/nx-spring-boot,@ladislaogarcia/create-nx-spring-boot`
Esperado: ambos builds terminan correctamente y `dist/package.json` más `dist/create-nx-spring-boot/package.json` tienen nombres y versiones esperados.

### Tarea 3: Reorganizar el interior del plugin

**Archivos:**
- Crear directorio: `packages/nx-spring-boot/src/project-generator/`
- Mover: `src/generator.ts`, `src/interfaces.ts`, `src/project-prompter.ts`, `src/inquirer-prompter.ts`, `src/schema.ts` y sus pruebas al directorio `src/project-generator/`.
- Mantener: `src/generator.ts` como fachada de compatibilidad que reexporta `projectGenerator` y el default desde `./project-generator/generator`.
- Modificar: `src/index.ts`, `packages/nx-spring-boot/generator.ts`, `project.json`, tsconfigs/Jest config y pruebas de configuración afectados.
- Mantener: `src/lib/copy-to-tree.ts`, `src/lib/targets.ts`, `schema.json` y `generators.json` en sus ubicaciones públicas actuales.

**Interfaces:**
- Consume: exports actuales de `src/index.ts` y factory `./generator` configurada en `generators.json`.
- Produce: mismos exports, mismo factory publicado, mismo `dist/generator.js` y `dist/schema.json`; implementación agrupada bajo `src/project-generator/`.

- [ ] **Paso 1: Añadir una prueba de contrato de las rutas públicas del generador**

En `single-source-of-truth.test.ts` o `npm-publish-readiness.test.ts`, afirmar que `generators.json` resuelve `./generator`, que `schema` resuelve `./schema.json` y que la configuración de build conserva `dist/generator.js` como entrada publicada.

- [ ] **Paso 2: Ejecutar la prueba y confirmar el contrato actual**

Ejecutar: `npx nx test @ladislaogarcia/nx-spring-boot --runInBand`
Esperado: el contrato pasa antes del movimiento y protege las rutas de publicación.

- [ ] **Paso 3: Mover la implementación y sus pruebas a `src/project-generator/`**

Mover generador, interfaces, prompting, schema TypeScript y pruebas cercanas. Convertir `src/generator.ts` en fachada de exportación; actualizar imports relativos y mantener intacta la factory raíz requerida por `generators.json`.

- [ ] **Paso 4: Actualizar las configuraciones que contienen rutas**

Actualizar `project.json` (entry points y `outbase` si corresponde), `tsconfig.lib.json`, `tsconfig.spec.json`, `jest.config.ts`, `src/index.ts` y pruebas de paridad para reflejar el nuevo layout. No cambiar barrels `@libs/*` ni paths de paquete.

- [ ] **Paso 5: Ejecutar tests, type-check y build del plugin**

Ejecutar: `npx nx test @ladislaogarcia/nx-spring-boot --runInBand && npx nx run @ladislaogarcia/nx-spring-boot:typecheck && npx nx build @ladislaogarcia/nx-spring-boot`
Esperado: todos terminan correctamente; `dist/generator.js`, `dist/index.js`, `dist/index.d.ts`, `dist/generators.json` y `dist/schema.json` existen.

### Tarea 4: Organizar módulos internos de `libs`

**Archivos:**
- Inicializr: reorganizar `libs/initializr/src/lib/client.ts` y `types.ts`; modificar `src/index.ts`, pruebas, tsconfigs y `jest.config.ts`.
- Naming: separar las responsabilidades de `libs/naming/src/lib/naming.ts` en `artifact-id.ts` y `package-name.ts`; modificar `src/index.ts`, pruebas y resoluciones de Jest/TypeScript.
- ZIP: agrupar `extractor.ts` y `validator.ts` bajo `libs/zip/src/lib/archive/`; modificar `src/index.ts`, pruebas, tsconfigs y `jest.config.ts`.
- Mantener: `libs/*/project.json`, nombres de proyecto Nx, facades `libs/*/src/index.ts` y outputs `dist/libs/<lib>`.

**Interfaces:**
- Consume: exports actuales `@libs/initializr`, `@libs/naming`, `@libs/zip`.
- Produce: los mismos exports de facade; implementaciones internas organizadas en submódulos: Initializr por cliente/tipos, naming por artifact-id/package-name y ZIP por archive extraction/validation.

- [ ] **Paso 1: Registrar contratos de exportación pública de las tres libs**

Añadir/ajustar pruebas que comparen los exports de cada `src/index.ts` con las funciones/tipos disponibles antes del movimiento. Incluir `fetchInitializrMetadata`, `resolveSelections`, `getProjectZipUrl`, `clearMetadataCache`, funciones de naming y las funciones/types públicos del ZIP.

- [ ] **Paso 2: Ejecutar las tres suites para fijar el baseline**

Ejecutar: `npx nx test @ladislaogarcia/initializr && npx nx test @ladislaogarcia/naming && npx nx test @ladislaogarcia/zip`
Esperado: todas pasan antes de mover módulos.

- [ ] **Paso 3: Reorganizar Initializr sin alterar la facade**

Mover el cliente a `libs/initializr/src/lib/client/` y sus tipos a `libs/initializr/src/lib/client/types.ts`; actualizar imports internos, suite, Jest mapping y configuración de paths. `src/index.ts` debe seguir exponiendo exactamente los símbolos públicos existentes.

- [ ] **Paso 4: Separar Naming por responsabilidad**

Mover normalización de artifact id a `libs/naming/src/lib/artifact-id.ts`; mover derivación, legalización y validación de package name a `libs/naming/src/lib/package-name.ts`; conservar `src/index.ts` como facade con exports actuales y actualizar la suite/configuraciones.

- [ ] **Paso 5: Agrupar extracción y validación ZIP**

Mover extractor y validator a `libs/zip/src/lib/archive/`; corregir imports, pruebas, Jest mappings y paths. Conservar intactos exports de `src/index.ts` y comportamiento de seguridad del extractor.

- [ ] **Paso 6: Ejecutar tests, lint, type-check y builds de libs y consumidores**

Ejecutar: `npx nx run-many -t test,lint,build --projects=@ladislaogarcia/initializr,@ladislaogarcia/naming,@ladislaogarcia/zip,@ladislaogarcia/nx-spring-boot`
Esperado: todos los targets pasan; el plugin sigue compilando contra los outputs de `dist/libs` y no se introducen aliases rotos.

### Tarea 5: Verificación integral y coherencia de documentación

**Archivos:**
- Modificar si procede: `openspec/specs/repository-structure/spec.md`, `openspec/specs/code-quality/spec.md`, `openspec/changes/test-coverage-and-architecture/`.
- Verificar: workflow, manifests y outputs `dist`.

**Interfaces:**
- Consume: todas las fachadas públicas y outputs de Tasks 1–4.
- Produce: specs OpenSpec que reflejan el layout final y una verificación de CI/release reproducible sin publicar.

- [ ] **Paso 1: Actualizar specs OpenSpec para el layout final**

Actualizar requisitos de estructura que nombren rutas internas movidas, conservando explícitamente los requisitos de exports, build, targets Nx y outputs planos `dist/libs/<lib>` que aún aplican.

- [ ] **Paso 2: Ejecutar verificación completa**

Ejecutar: `npx nx run-many -t lint,test,build --all` y `npx nx run-many -t typecheck --projects=@ladislaogarcia/nx-spring-boot`.
Esperado: targets completos pasan. Si algún proyecto no declara uno de los targets, ejecutar los equivalentes disponibles y reportar la omisión con el comando exacto.

- [ ] **Paso 3: Verificar paquete y publicación sin publicar**

Ejecutar `npm pack --dry-run` desde ambos directorios de paquete construidos (los `packageRoot` de `dist`) y `npx nx release publish --dry-run --verbose`.
Esperado: solo se incluyen archivos listados por los manifests, se conservan factory/schema/entrypoints del plugin y no se sube ningún paquete.

- [ ] **Paso 4: Revisar el diff final**

Confirmar con `git diff --check` que no hay errores de whitespace; revisar el diff completo para rutas obsoletas, referencias antiguas y cambios de API involuntarios. No crear commits ni publicar salvo petición explícita.
