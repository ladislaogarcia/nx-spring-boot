import { execSync } from 'child_process';
import { rmSync } from 'fs';
import { createWorkspaceWithNx, testProjectDir } from './test-project';

describe('@ladislaogarcia/nx-spring-boot', () => {
  let projectDirectory: string;

  // This hook shells out synchronously twice, so its budget has to cover both
  // installs on a cold package manager cache. Otherwise work that succeeded
  // still fails on return.
  beforeAll(() => {
    createWorkspaceWithNx();
    projectDirectory = testProjectDir();

    // The plugin has been built and published to a local registry in the globalSetup
    // Install the plugin built with the latest source code into the test repo
    execSync(`npm install -D @ladislaogarcia/nx-spring-boot@e2e`, {
      cwd: projectDirectory,
      stdio: 'inherit',
      env: process.env,
    });
  }, 300_000);

  afterAll(() => {
    if (projectDirectory) {
      // Cleanup the test project
      rmSync(projectDirectory, {
        recursive: true,
        force: true,
      });
    }
  });

  it('should be installed', () => {
    // npm ls will fail if the package is not installed properly
    execSync('npm ls @ladislaogarcia/nx-spring-boot', {
      cwd: projectDirectory,
      stdio: 'inherit',
    });
  });
});
