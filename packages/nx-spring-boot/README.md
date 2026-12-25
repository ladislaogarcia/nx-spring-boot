# @ladislaogarcia/nx-spring-boot

Genera una aplicación Spring Boot desde [Spring Initializr](https://start.spring.io/)
dentro de un workspace Nx.

## Instalación

```bash
npm i @ladislaogarcia/nx-spring-boot
# o
npm add @ladislaogarcia/nx-spring-boot
# o
nx add @ladislaogarcia/nx-spring-boot
```

## Tipos de aplicación combinados

El generador soporta las seis combinaciones de build tool e idioma que ofrece
Spring Initializr (Maven/Gradle × Java/Groovy/Kotlin). La combinación se
resuelve así:

| Build tool | Idioma | Project Type de Initializr |
| --- | --- | --- |
| Maven | Java | `maven-project` |
| Maven | Groovy | `maven-project` (idioma Groovy) |
| Maven | Kotlin | `maven-project` (idioma Kotlin) |
| Gradle | Java | `gradle-project` (idioma Java) |
| Gradle | Groovy | `gradle-project` |
| Gradle | Kotlin | `gradle-project-kotlin` |

El build tool debe coincidir con el del project Type; si se indica uno
incompatible, el generador lo rechaza. Cuando no hay un project Type exacto
para la combinación (por ejemplo, Maven + Kotlin), se usa el project Type
por defecto del build tool con el idioma indicado.

## Uso

```bash
nx generate @ladislaogarcia/nx-spring-boot:project apps/demo
```

El generador pide la configuración interactivamente o acepta los parámetros en
la línea de comandos. Ejemplo no interactivo:

```bash
nx generate @ladislaogarcia/nx-spring-boot:project apps/demo \
  --projectType maven-project \
  --buildTool maven-build \
  --language java \
  --javaVersion 21 \
  --groupId com.example \
  --artifactId demo \
  --packageName com.example.demo \
  --dependencies web
```

Si no se pasa `--bootVersion`, se usa la versión por defecto de Initializr
(actualmente 4.2.1). Para fijarla, añade `--bootVersion 4.2.1`.

## Targets

Los targets generados son `run`, `serve`, `build`, `test` y `clean`; los de
Maven añaden `start`, `stop` e `install-dependencies`.

- **Gradle**: los targets ejecutan el wrapper Gradle del proyecto generado
  (`apps/demo`), no la raíz del workspace.
- **Maven**: los targets usan el ejecutor `@nx/maven:maven` y requieren un
  agregador POM en la raíz del workspace. El generador crea `pom.xml` en la
  raíz (o lo actualiza) con el módulo de la aplicación, de modo que la
  compilación se resuelve en el reactor raíz. Si la raíz ya es un agregador,
  el generador añade el módulo sin duplicarlo; si no lo es, no lo modifica.

## Preset y creador

El paquete incluye un generador `preset` que crea una aplicación Maven/Java por
defecto en `apps/demo` reutilizando el generador de proyectos:

```bash
nx generate @ladislaogarcia/nx-spring-boot:preset --appPath apps/demo
```

El creador `@ladislaogarcia/create-nx-spring-boot` usa ese preset para crear un
workspace Nx completo (plugin instalado, aplicación por defecto y agregador
Maven):

```bash
npx @ladislaogarcia/create-nx-spring-boot mi-workspace
cd mi-workspace
nx build demo
```

El CLI del creador usa la versión propia del paquete como versión del preset
`@ladislaogarcia/nx-spring-boot`, de modo que el creador y el plugin deben
publicarse con la misma versión.

## Archivos

El paquete publicado contiene el compilado plano en la raíz de `dist`:

- `index.js` / `index.d.ts`: API pública.
- `generator.js`: implementación del generador de proyectos.
- `preset.js`: generador `preset` (aplicación Maven/Java por defecto).
- `ng-add.js`: generador `ng-add` (sin operaciones; `nx add` instala y
  registra el paquete).
- `preset-schema.json`: esquema del generador `preset`.
- `schema.json`: JSON Schema del generador de proyectos.
- `generators.json`: registro de los generadores (`project`, `preset`,
  `ng-add`) para Nx.
- `package.json`: manifiesto del paquete.

## Licencia

MIT