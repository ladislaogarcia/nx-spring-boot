import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

/** Build system of a generated project, detected from its build file. */
export type BuildTool = 'maven' | 'gradle';

export interface ExtractedProject {
  /** Directory holding the project itself (after flattening a wrapper dir). */
  projectRoot: string;
  /**
   * Temporary directory the archive was extracted into. Exposed so the caller
   * can delete the whole extraction once the files have been copied out:
   * `projectRoot` alone does not identify it, because flattening means the
   * project lives one level below it.
   */
  extractDir: string;
  buildTool: BuildTool;
  files: string[];
}

export async function downloadZip(url: string): Promise<string> {
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Failed to download ZIP: ${response.status} ${response.statusText}`);
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spring-boot-'));
  const zipPath = path.join(tempDir, 'project.zip');
  
  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  fs.writeFileSync(zipPath, buffer);
  
  return zipPath;
}

function getAllFiles(dir: string): string[] {
  const files: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...getAllFiles(fullPath));
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

export async function extractAndFlatten(zipPath: string): Promise<ExtractedProject> {
  const extractDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spring-boot-extract-'));

  const zipBuffer = fs.readFileSync(zipPath);

  const AdmZip = (await import('adm-zip')).default;
  const zip = new AdmZip(zipBuffer);

  // Reject entries that would escape the extraction directory (zip-slip)
  // BEFORE writing anything: the archive comes from a network endpoint, and
  // `extractAllTo` happily honours `../` names.
  for (const entry of zip.getEntries()) {
    const target = path.resolve(extractDir, entry.entryName);
    if (target !== extractDir && !target.startsWith(extractDir + path.sep)) {
      // Best effort: do not leave the partially created directory behind.
      cleanupTempDir(extractDir);
      throw new Error(`ZIP entry escapes the extraction directory: ${entry.entryName}`);
    }
  }

  zip.extractAllTo(extractDir, true);

  const rootEntries = fs.readdirSync(extractDir, { withFileTypes: true });
  const directories = rootEntries.filter((e) => e.isDirectory());

  // Only descend into the wrapper directory when it is the *sole* entry in the
  // archive. A real project root also contains files (pom.xml, mvnw, ...), so a
  // lone directory sitting next to files is part of the project itself.
  const hasSingleRootDirectory = rootEntries.length === 1 && directories.length === 1;
  const projectRoot = hasSingleRootDirectory ? path.join(extractDir, directories[0].name) : extractDir;

  const buildTool = detectBuildTool(projectRoot);

  const files = getAllFiles(projectRoot).map((f) => path.relative(projectRoot, f));

  return { projectRoot, extractDir, buildTool, files };
}

function detectBuildTool(projectRoot: string): BuildTool {
  const entries = fs.readdirSync(projectRoot);
  if (entries.includes('pom.xml')) {
    return 'maven';
  }
  if (entries.includes('build.gradle') || entries.includes('build.gradle.kts')) {
    return 'gradle';
  }
  // No recognised build file: the archive is not a project Initializr would
  // produce. Fail here, at the boundary, instead of defaulting to 'maven' and
  // letting the validator report a confusing cascade of missing-file errors.
  throw new Error(
    `Unrecognised project ZIP at ${projectRoot}: no pom.xml, build.gradle or build.gradle.kts found`,
  );
}

export function cleanupTempDir(dir: string): void {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}