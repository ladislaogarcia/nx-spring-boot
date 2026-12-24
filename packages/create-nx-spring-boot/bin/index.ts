#!/usr/bin/env node

import { createWorkspace } from 'create-nx-workspace';
import { assertValidWorkspaceName, readPresetVersion } from './workspace';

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