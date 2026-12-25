# create-nx-spring-boot

Crea un workspace Nx ya configurado con el plugin
`@ladislaogarcia/nx-spring-boot` y una aplicación Spring Boot por defecto.

## Uso

```bash
npx @ladislaogarcia/create-nx-spring-boot mi-workspace
```

El comando crea el workspace `mi-workspace` con npm y sin Nx Cloud, instala el
plugin `@ladislaogarcia/nx-spring-boot` y ejecuta el generador `preset` del
plugin para crear la aplicación `apps/demo` (Maven/Java, con la versión por
defecto de Initializr) y el agregador POM de la raíz.

## Verificar

```bash
cd mi-workspace
nx build demo
```

Debe terminar con `Successfully ran target build for project demo`.

## Requisitos

- Node.js >= 18 y npm.
- Acceso a npm (para instalar el plugin y el preset) y a Spring Initializr
  (para descargar el proyecto de la aplicación).

El CLI usa la versión propia del paquete como versión del preset
`@ladislaogarcia/nx-spring-boot`, de modo que el creador y el plugin deben
publicarse con la misma versión.

## Personalizar

Tras crear el workspace, se pueden generar más aplicaciones con cualquier
combinación de build tool e idioma:

```bash
nx generate @ladislaogarcia/nx-spring-boot:project apps/otra \
  --projectType gradle-project-kotlin \
  --buildTool gradle-build \
  --language kotlin
```

También se puede volver a ejecutar el preset en un workspace existente con
otra ruta:

```bash
nx generate @ladislaogarcia/nx-spring-boot:preset --appPath apps/otra
```