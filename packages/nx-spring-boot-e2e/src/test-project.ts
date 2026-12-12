import { execSync } from 'child_process';
import { existsSync, mkdirSync, rmSync } from 'fs';
import { dirname, join } from 'path';

/**
 * Shared e2e helpers: creating the throwaway workspace both specs generate
 * into. Kept in one place so the two specs cannot drift apart on how the
 * test workspace is created or where it lives.
 */

export const TEST_PROJECT_NAME = 'test-project';

export function testProjectDir(): string {
  return join(process.cwd(), 'tmp', TEST_PROJECT_NAME);
}

/** Removes any previous test workspace and creates a fresh Nx workspace. */
export function createTestProject(command: string): void {
  const dir = testProjectDir();
  if (existsSync(dir)) {
    rmSync(dir, { recursive: true, force: true });
  }
  // The create commands name the workspace themselves (`... test-project`),
  // so they run from the parent directory; running them inside `dir` would
  // nest a second `test-project` inside the first.
  mkdirSync(dirname(dir), { recursive: true });

  execSync(command, {
    cwd: dirname(dir),
    stdio: 'inherit',
    env: process.env,
  });
}

/**
 * Runs `create-nx-workspace` with the `apps` preset. `extraArgs` is appended
 * verbatim for the preset variations under test.
 */
export function createWorkspaceWithNx(extraArgs = ''): void {
  createTestProject(
    `npx create-nx-workspace@latest ${TEST_PROJECT_NAME} --preset apps --nxCloud=skip --no-interactive ${extraArgs}`,
  );
}

/** Runs the `@ladislaogarcia/create-nx-spring-boot` creator, appending `extraArgs`. */
export function createWorkspaceWithCreator(extraArgs = ''): void {
  createTestProject(`npx @ladislaogarcia/create-nx-spring-boot@e2e ${TEST_PROJECT_NAME} ${extraArgs}`);
}
