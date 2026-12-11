import { execSync } from 'child_process';
import { rmSync } from 'fs';
import { createWorkspaceWithCreator, testProjectDir } from './test-project';

describe('@ladislaogarcia/create-nx-spring-boot', () => {
  let projectDirectory: string;

  afterAll(() => {
    if (projectDirectory) {
      // Cleanup the test project
      rmSync(projectDirectory, {
        recursive: true,
        force: true,
      });
    }
  });

  // This test shells out synchronously, so its budget has to cover a cold
  // package manager cache. Otherwise work that succeeded still fails on return.
  it('should be installed', () => {
    createWorkspaceWithCreator();
    projectDirectory = testProjectDir();

    // npm ls will fail if the package is not installed properly. The creator
    // installs the `@ladislaogarcia/nx-spring-boot` preset, so that is the
    // package whose presence proves the workspace was created correctly
    // (the previous unscoped `nx-spring-boot` name never resolved).
    execSync('npm ls @ladislaogarcia/nx-spring-boot', {
      cwd: projectDirectory,
      stdio: 'inherit',
    });
  }, 180_000);
});
