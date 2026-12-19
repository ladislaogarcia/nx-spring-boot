import { promises as fsp } from 'fs';
import * as path from 'path';
import type { Tree } from '@nx/devkit';

/**
 * Copies the extracted project (real filesystem) into the virtual Nx `Tree`.
 *
 * Two details matter:
 *  - File contents are read concurrently (`Promise.all`), not one by one.
 *  - Target paths are built with POSIX separators: Nx `Tree` paths are
 *    POSIX-style even on Windows, where `path.join` would produce
 *    backslashes that later reads (e.g. `tree.exists`) cannot find.
 */
export async function copyProjectToTree(
  tree: Tree,
  projectPath: string,
  sourceRoot: string,
): Promise<void> {
  const files = await getAllFiles(sourceRoot);
  const contents = await Promise.all(
    files.map(async (file) => ({
      targetPath: posixJoin(projectPath, posixRelative(sourceRoot, file)),
      content: await fsp.readFile(file),
    })),
  );
  for (const { targetPath, content } of contents) {
    tree.write(targetPath, content);
  }
}

async function getAllFiles(dir: string): Promise<string[]> {
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(dir, entry.name);
      return entry.isDirectory() ? getAllFiles(fullPath) : [fullPath];
    }),
  );
  return nested.flat();
}

/** Joins a POSIX (Nx Tree) path and a relative POSIX path with `/`. */
function posixJoin(base: string, relative: string): string {
  const cleanBase = base.replace(/\\/g, '/').replace(/\/+$/, '');
  const cleanRelative = relative.replace(/\\/g, '/').replace(/^\/+/, '');
  return cleanRelative === '' ? cleanBase : `${cleanBase}/${cleanRelative}`;
}

/** Relative path between two real-filesystem paths, normalised to `/`. */
function posixRelative(from: string, to: string): string {
  return path.relative(from, to).split(path.sep).join('/');
}
