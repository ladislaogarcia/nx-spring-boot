import { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { copyProjectToTree } from './copy-to-tree';

describe('copyProjectToTree', () => {
  let sourceRoot: string;
  let tree: Tree;

  beforeEach(() => {
    sourceRoot = mkdtempSync(join(tmpdir(), 'copy-project-'));
    tree = createTreeWithEmptyWorkspace();
  });

  afterEach(() => {
    rmSync(sourceRoot, { recursive: true, force: true });
  });

  it('copies root and nested files with POSIX paths and preserves contents', async () => {
    mkdirSync(join(sourceRoot, 'src', 'main', 'java'), { recursive: true });
    writeFileSync(join(sourceRoot, 'pom.xml'), '<project/>');
    writeFileSync(join(sourceRoot, 'src', 'main', 'java', 'App.java'), 'class App {}');

    await copyProjectToTree(tree, 'apps/demo', sourceRoot);

    expect(tree.exists('apps/demo/pom.xml')).toBe(true);
    expect(tree.read('apps/demo/pom.xml', 'utf-8')).toBe('<project/>');
    expect(tree.exists('apps/demo/src/main/java/App.java')).toBe(true);
    expect(tree.read('apps/demo/src/main/java/App.java', 'utf-8')).toBe('class App {}');
  });

  it('does not create the project path for an empty source directory', async () => {
    mkdirSync(join(sourceRoot, 'empty'), { recursive: true });

    await copyProjectToTree(tree, 'apps/demo', join(sourceRoot, 'empty'));

    expect(tree.exists('apps/demo')).toBe(false);
  });
});