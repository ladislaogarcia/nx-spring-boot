import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = process.cwd();

const PACKAGES = [
  {
    dir: join(ROOT, 'dist'),
    name: '@ladislaogarcia/nx-spring-boot',
    manifest: join(ROOT, 'packages/nx-spring-boot/package.json'),
  },
  {
    dir: join(ROOT, 'dist/create-nx-spring-boot'),
    name: '@ladislaogarcia/create-nx-spring-boot',
    manifest: join(ROOT, 'packages/create-nx-spring-boot/package.json'),
  },
];

const forbidden = (entry) =>
  entry.includes('src/') ||
  entry.endsWith('.test.js') ||
  entry.endsWith('.spec.js') ||
  entry.startsWith('jest.config') ||
  entry.startsWith('tsconfig');

const versions = new Set();

for (const { dir, name, manifest } of PACKAGES) {
  const distPkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const sourcePkg = JSON.parse(readFileSync(manifest, 'utf8'));

  if (distPkg.version !== sourcePkg.version) {
    throw new Error(`${name}: dist version ${distPkg.version} differs from manifest ${sourcePkg.version}`);
  }
  versions.add(distPkg.version);

  for (const file of distPkg.files ?? []) {
    if (!existsSync(join(dir, file))) {
      throw new Error(`${name}: files entry missing from dist: ${file}`);
    }
  }

  for (const entry of readdirSync(dir)) {
    if (forbidden(entry)) {
      throw new Error(`${name}: forbidden file in dist: ${entry}`);
    }
  }
}

if (versions.size !== 1) {
  throw new Error(`Package versions differ: ${[...versions].join(', ')}`);
}

const outDir = mkdtempSync(join(tmpdir(), 'npm-publish-check-'));
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
// Git for Windows' tar mishandles drive-letter paths when spawned by Node;
// the system bsdtar handles them, and Linux/macOS use the tar on PATH.
const tarCommand = process.platform === 'win32' ? 'C:/Windows/System32/tar.exe' : 'tar';

for (const { dir, name } of PACKAGES) {
  const [packed] = JSON.parse(
    execFileSync(npmCommand, ['pack', '--pack-destination', outDir, '--json'], {
      cwd: dir,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    }),
  );

  const entries = execFileSync(tarCommand, ['-tzf', join(outDir, packed.filename).replaceAll('\\', '/')], {
    encoding: 'utf8',
  }).split('\n');

  for (const entry of entries) {
    if (forbidden(entry)) {
      throw new Error(`${name}: forbidden file in tarball: ${entry}`);
    }
  }

  console.log(`${name}@${[...versions][0]}: tarball OK (${entries.length} entries)`);
}

console.log(`Versions match: ${[...versions][0]}`);