/**
 * Public schema of the Spring Boot project generator options.
 *
 * Kept in sync with `packages/nx-spring-boot/schema.json` (the JSON Schema
 * used by Nx generators). Only the TypeScript interface lives here; the
 * JSON Schema remains the single source of truth for validation.
 */
export interface ProjectGeneratorSchema {
  name: string;
  projectType?: string;
  buildTool?: string;
  language?: string;
  bootVersion?: string | number;
  groupId?: string;
  artifactId?: string;
  packaging?: string;
  propertiesFormat?: string;
  javaVersion?: string | number;
  dependencies?: string[];
  packageName?: string;
}
