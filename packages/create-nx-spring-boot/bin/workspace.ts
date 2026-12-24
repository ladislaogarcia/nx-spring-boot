import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

/**
 * Minimal local sanity check on the workspace name, ahead of
 * `create-nx-workspace`'s own validation: rejects blanks, whitespace and
 * path separators so `./my app` or `../elsewhere` fail here with a clear
 * message instead of creating a misplaced directory.
 */
export function assertValidWorkspaceName(name: string): void {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new Error('Please provide a name for the workspace');
  }
  if (trimmed !== name) {
    throw new Error(
      `Invalid workspace name "${name}": it must not contain leading or trailing whitespace`,
    );
  }
  if (/[\s/\\]/.test(trimmed)) {
    throw new Error(
      `Invalid workspace name "${name}": it must not contain whitespace or path separators`,
    );
  }
  if (trimmed === '.' || trimmed === '..') {
    throw new Error(`Invalid workspace name "${name}": it must not be a path`);
  }
}

function defaultManifestPath(): string {
  const localManifest = join(__dirname, 'package.json');
  if (existsSync(localManifest)) return localManifest;
  return join(__dirname, '..', 'package.json');
}

/**
 * Reads the preset version from the sibling `package.json` without a bare
 * `require`: the build is CommonJS (`@nx/js:tsc`), and the helper resolves
 * either the source layout (`bin/../package.json`) or the bundled CLI
 * (`package.json` next to the bundle). The value is validated instead of
 * trusted, and the manifest path is injectable so tests can cover malformed
 * manifests without touching the real package.
 */
export function readPresetVersion(manifestPath = defaultManifestPath()): string {
  const parsed: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof (parsed as { version?: unknown }).version !== 'string' ||
    (parsed as { version: string }).version.trim().length === 0
  ) {
    throw new Error(`Could not read a version from ${manifestPath}`);
  }
  return (parsed as { version: string }).version;
}