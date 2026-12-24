import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { assertValidWorkspaceName, readPresetVersion } from './workspace';

function readVersionFromManifest(contents: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'creator-workspace-'));
  try {
    const manifestPath = join(dir, 'package.json');
    writeFileSync(manifestPath, contents);
    return readPresetVersion(manifestPath);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('assertValidWorkspaceName', () => {
  it.each(['', '   ', '\t\n'])('rejects the blank name %j', (name) => {
    expect(() => assertValidWorkspaceName(name)).toThrow(/Please provide a name/);
  });

  it.each(['my app', 'my\tapp', 'my\napp', ' myapp', 'myapp '])(
    'rejects whitespace in %j',
    (name) => {
      expect(() => assertValidWorkspaceName(name)).toThrow(/whitespace/);
    },
  );

  it.each(['../elsewhere', '/abs/path', 'C:\\tmp', 'my/app', '..\\win'])(
    'rejects path separators in %j',
    (name) => {
      expect(() => assertValidWorkspaceName(name)).toThrow(/path separators/);
    },
  );

  it.each(['.', '..'])('rejects the path segment %j', (name) => {
    expect(() => assertValidWorkspaceName(name)).toThrow(/must not be a path/);
  });

  it.each(['my-app', 'my_app', 'app123', 'a'])('accepts the valid name %j', (name) => {
    expect(() => assertValidWorkspaceName(name)).not.toThrow();
  });
});

describe('readPresetVersion', () => {
  it('reads a valid version from an injected manifest', () => {
    expect(readVersionFromManifest(JSON.stringify({ name: 'x', version: '1.2.3' }))).toBe('1.2.3');
  });

  it.each([
    '{}',
    '{"version":1}',
    '{"version":""}',
    '{"version":"   "}',
    '[]',
    'null',
  ])('rejects the malformed manifest %s', (contents) => {
    expect(() => readVersionFromManifest(contents)).toThrow(/Could not read a version/);
  });

  it('reads the real preset manifest by default', () => {
    expect(readPresetVersion()).toMatch(/^\d+\.\d+\.\d+/);
  });
});