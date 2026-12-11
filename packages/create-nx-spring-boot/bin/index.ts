#!/usr/bin/env node

import { readFileSync } from 'fs';
import { join } from 'path';
import { createWorkspace } from 'create-nx-workspace';

/**
 * Reads the version from the sibling `package.json` without a bare `require`:
 * the build is CommonJS (`@nx/js:tsc`), so `__dirname` points at the compiled
 * `bin/` directory and `../package.json` is the published manifest in both
 * the source and the dist layouts. The value is validated instead of trusted.
 */
function readPresetVersion(): string {
  const manifestPath = join(__dirname, '..', 'package.json');
  const parsed: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof (parsed as { version?: unknown }).version !== 'string'
  ) {
    throw new Error(`Could not read a version from ${manifestPath}`);
  }
  return (parsed as { version: string }).version;
}

/**
 * Minimal local sanity check on the workspace name, ahead of
 * `create-nx-workspace`'s own validation: rejects blanks, whitespace and
 * path separators so `./my app` or `../elsewhere` fail here with a clear
 * message instead of creating a misplaced directory.
 */
function assertValidWorkspaceName(name: string): void {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new Error('Please provide a name for the workspace');
  }
  if (/[\s/\\]/.test(trimmed)) {
    throw new Error(
      `Invalid workspace name "${name}": it must not contain whitespace or path separators`,
    );
  }
}

async function main() {
  const name = process.argv[2]; // TODO: use libraries like yargs, enquirer, or another prompting library to set your workspace name
  if (!name) {
    throw new Error('Please provide a name for the workspace');
  }
  assertValidWorkspaceName(name);

  console.log(`Creating the workspace: ${name}`);

  // This assumes "@ladislaogarcia/nx-spring-boot" and "@ladislaogarcia/create-nx-spring-boot" are at the same version
  const presetVersion = readPresetVersion();

  // TODO: update below to customize the workspace
  const { directory } = await createWorkspace(
    `@ladislaogarcia/nx-spring-boot@${presetVersion}`,
    {
      name,
      nxCloud: 'skip',
      packageManager: 'npm',
    }
  );

  console.log(`Successfully created the workspace: ${directory}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
