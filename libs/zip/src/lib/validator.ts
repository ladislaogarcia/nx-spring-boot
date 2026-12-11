import * as fs from 'fs';
import * as path from 'path';
import type { BuildTool, ExtractedProject } from './extractor';

/**
 * Outcome of {@link validateExtractedProject} as a discriminated union: a
 * valid result carries no error list, and an invalid one always carries the
 * reasons, so fail/success cannot be mixed up at call sites.
 */
export type ValidationResult =
  | { readonly valid: true; readonly buildTool: BuildTool }
  | { readonly valid: false; readonly errors: string[]; readonly buildTool: BuildTool };

export function validateExtractedProject(
  extracted: ExtractedProject,
  expectedGroupId: string,
  expectedArtifactId: string
): ValidationResult {
  const errors: string[] = [];
  const { projectRoot, buildTool } = extracted;

  if (extracted.files.length === 0) {
    return { valid: false, errors: ['ZIP is empty'], buildTool };
  }

  if (buildTool === 'maven') {
    validateMavenProject(projectRoot, expectedGroupId, expectedArtifactId, errors);
  } else {
    validateGradleProject(projectRoot, expectedGroupId, expectedArtifactId, errors);
  }

  return errors.length === 0
    ? { valid: true, buildTool }
    : { valid: false, errors, buildTool };
}

function validateMavenProject(
  projectRoot: string,
  expectedGroupId: string,
  expectedArtifactId: string,
  errors: string[]
): void {
  const requiredFiles = ['mvnw', 'mvnw.cmd', 'pom.xml'];
  const sourceRoots = ['src/main/java', 'src/main/kotlin', 'src/main/groovy'];

  for (const file of requiredFiles) {
    if (!fs.existsSync(path.join(projectRoot, file))) {
      errors.push(`Missing Maven wrapper: ${file}`);
    }
  }

  let hasSourceRoot = false;
  for (const src of sourceRoots) {
    if (fs.existsSync(path.join(projectRoot, src))) {
      hasSourceRoot = true;
      break;
    }
  }
  if (!hasSourceRoot) {
    errors.push('Missing source root: src/main/java or src/main/kotlin or src/main/groovy');
  }

  const pomPath = path.join(projectRoot, 'pom.xml');
  if (fs.existsSync(pomPath)) {
    const pomContent = fs.readFileSync(pomPath, 'utf8');
    validateMavenCoordinates(pomContent, expectedGroupId, expectedArtifactId, errors);
  } else {
    errors.push('Missing pom.xml');
  }
}

function validateGradleProject(
  projectRoot: string,
  expectedGroupId: string,
  expectedArtifactId: string,
  errors: string[]
): void {
  const requiredFiles = ['gradlew', 'gradlew.bat'];
  const buildFiles = ['build.gradle.kts', 'build.gradle'];
  const sourceRoots = ['src/main/kotlin', 'src/main/java', 'src/main/groovy'];

  for (const file of requiredFiles) {
    if (!fs.existsSync(path.join(projectRoot, file))) {
      errors.push(`Missing Gradle wrapper: ${file}`);
    }
  }

  let hasBuildFile = false;
  for (const file of buildFiles) {
    if (fs.existsSync(path.join(projectRoot, file))) {
      hasBuildFile = true;
      break;
    }
  }
  if (!hasBuildFile) {
    errors.push('Missing build file: build.gradle.kts or build.gradle');
  }

  let hasSourceRoot = false;
  for (const src of sourceRoots) {
    if (fs.existsSync(path.join(projectRoot, src))) {
      hasSourceRoot = true;
      break;
    }
  }
  if (!hasSourceRoot) {
    errors.push('Missing source root: src/main/kotlin or src/main/java or src/main/groovy');
  }

  for (const file of buildFiles) {
    const buildPath = path.join(projectRoot, file);
    if (fs.existsSync(buildPath)) {
      const content = fs.readFileSync(buildPath, 'utf8');
      validateGradleCoordinates(content, file, expectedGroupId, expectedArtifactId, errors);
      break;
    }
  }
}

function validateMavenCoordinates(
  pomContent: string,
  expectedGroupId: string,
  expectedArtifactId: string,
  errors: string[]
): void {
  // The generated pom inherits from `spring-boot-starter-parent`; those
  // coordinates appear first and must not be mistaken for the project's own.
  const ownCoordinates = pomContent.replace(/<parent>[\s\S]*?<\/parent>/g, '');

  const groupIdMatch = ownCoordinates.match(/<groupId>([^<]+)<\/groupId>/);
  const artifactIdMatch = ownCoordinates.match(/<artifactId>([^<]+)<\/artifactId>/);

  // A missing coordinate is a validation failure too, not a pass: silently
  // tolerating it let a pom without <groupId>/<artifactId> be accepted as long
  // as the wrapper and source roots were present.
  if (!groupIdMatch) {
    errors.push('Missing groupId in pom.xml');
  } else if (groupIdMatch[1].trim() !== expectedGroupId) {
    errors.push(`pom.xml groupId mismatch: expected ${expectedGroupId}`);
  }

  if (!artifactIdMatch) {
    errors.push('Missing artifactId in pom.xml');
  } else if (artifactIdMatch[1].trim() !== expectedArtifactId) {
    errors.push(`pom.xml artifactId mismatch: expected ${expectedArtifactId}`);
  }
}

function validateGradleCoordinates(
  buildContent: string,
  buildFile: string,
  expectedGroupId: string,
  expectedArtifactId: string,
  errors: string[]
): void {
  // Both DSLs emitted by Initializr use `key = 'value'` assignments
  // (`build.gradle.kts` with double quotes, `build.gradle` with single).
  const actualGroupId = buildContent.match(/\bgroup\s*=\s*["']([^"']+)["']/)?.[1] ?? null;

  // The generated build files contain no `name` assignment: Gradle derives the
  // project name from the root directory. Only validate it when one is present.
  const actualArtifactId = buildContent.match(/\bname\s*=\s*["']([^"']+)["']/)?.[1] ?? null;

  // Unlike `name`, the group assignment is always emitted by Initializr, so a
  // missing one means the coordinates could not be verified at all.
  if (actualGroupId === null) {
    errors.push(`${buildFile} groupId missing`);
  } else if (actualGroupId !== expectedGroupId) {
    errors.push(`${buildFile} groupId mismatch: expected ${expectedGroupId}`);
  }

  if (actualArtifactId !== null && actualArtifactId !== expectedArtifactId) {
    errors.push(`${buildFile} artifactId mismatch: expected ${expectedArtifactId}`);
  }
}