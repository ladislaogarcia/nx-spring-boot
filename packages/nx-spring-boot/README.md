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
  --bootVersion 3.3.0 \
  --javaVersion 21 \
  --groupId com.example \
  --artifactId demo \
  --packageName com.example.demo \
  --dependencies web
```

Los targets Maven/Gradle generados se ejecutan dentro del proyecto generado
(`apps/demo`), no en la raíz del workspace.

## Archivos

El paquete publicado contiene el compilado plano en la raíz de `dist`:

- `index.js` / `index.d.ts`: API pública.
- `generator.js`: implementación del generador usada por Nx.
- `schema.json`: JSON Schema del generador.
- `generators.json`: registro del generador para Nx.
- `package.json`: manifiesto del paquete.

## Licencia

MIT