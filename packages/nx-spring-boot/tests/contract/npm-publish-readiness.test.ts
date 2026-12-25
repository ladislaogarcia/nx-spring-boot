import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const WORKSPACE_ROOT = join(__dirname, '../../../..');
const PLUGIN_ROOT = join(WORKSPACE_ROOT, 'packages/nx-spring-boot');
const CREATOR_ROOT = join(WORKSPACE_ROOT, 'packages/create-nx-spring-boot');
const PLUGIN_DIST = join(WORKSPACE_ROOT, 'dist');
const CREATOR_DIST = join(WORKSPACE_ROOT, 'dist/create-nx-spring-boot');

const REQUIRED_FIELDS = ['name', 'version', 'description', 'license', 'files', 'publishConfig'];

describe('npm publish readiness', () => {
  it('plugin package.json has all required fields', () => {
    const pkg = JSON.parse(readFileSync(join(PLUGIN_ROOT, 'package.json'), 'utf8'));
    for (const field of REQUIRED_FIELDS) {
      expect(pkg[field]).toBeDefined();
    }
    expect(pkg.main).toBeDefined();
    expect(pkg.types).toBeDefined();
    expect(pkg.generators).toBeDefined();
    expect(pkg.publishConfig.access).toBe('public');
  });

  it('creator package.json has all required fields', () => {
    const pkg = JSON.parse(readFileSync(join(CREATOR_ROOT, 'package.json'), 'utf8'));
    for (const field of REQUIRED_FIELDS) {
      expect(pkg[field]).toBeDefined();
    }
    expect(pkg.main).toBeDefined();
    expect(pkg.bin).toBeDefined();
    expect(pkg.publishConfig.access).toBe('public');
  });

  it('plugin files array entries exist in dist', () => {
    const pkg = JSON.parse(readFileSync(join(PLUGIN_DIST, 'package.json'), 'utf8'));
    for (const file of pkg.files) {
      expect(existsSync(join(PLUGIN_DIST, file))).toBe(true);
    }
  });

  it('plugin dist exposes the types entry declared in package.json', () => {
    const pkg = JSON.parse(readFileSync(join(PLUGIN_DIST, 'package.json'), 'utf8'));
    expect(existsSync(join(PLUGIN_DIST, pkg.types))).toBe(true);
  });

  it('creator files array entries exist in dist', () => {
    const pkg = JSON.parse(readFileSync(join(CREATOR_DIST, 'package.json'), 'utf8'));
    for (const file of pkg.files) {
      expect(existsSync(join(CREATOR_DIST, file))).toBe(true);
    }
  });

  it('plugin dist has no forbidden files', () => {
    const forbidden = (name: string) =>
      name.includes('src/') ||
      name.endsWith('.test.js') ||
      name.endsWith('.spec.js') ||
      name.startsWith('jest.config') ||
      name.startsWith('tsconfig');

    const entries = readdirSync(PLUGIN_DIST);
    for (const entry of entries) {
      expect(forbidden(entry)).toBe(false);
    }
  });

  it('creator dist has no forbidden files', () => {
    const forbidden = (name: string) =>
      name.includes('src/') ||
      name.endsWith('.test.js') ||
      name.endsWith('.spec.js') ||
      name.startsWith('jest.config') ||
      name.startsWith('tsconfig');

    const entries = readdirSync(CREATOR_DIST);
    for (const entry of entries) {
      expect(forbidden(entry)).toBe(false);
    }
  });

  it('creator bin entry points to existing file with shebang', () => {
    const pkg = JSON.parse(readFileSync(join(CREATOR_DIST, 'package.json'), 'utf8'));
    const binPath = Object.values(pkg.bin)[0] as string;
    const fullPath = join(CREATOR_DIST, binPath.replace(/^\.\//, ''));
    expect(existsSync(fullPath)).toBe(true);
    const content = readFileSync(fullPath, 'utf8');
    expect(content.startsWith('#!')).toBe(true);
  });
});
