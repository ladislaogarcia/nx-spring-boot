import * as fs from 'fs';
import * as path from 'path';

describe('Generators configuration', () => {
  const generatorsPath = path.join(__dirname, 'generators.json');

  it('should exist', () => {
    expect(fs.existsSync(generatorsPath)).toBe(true);
  });

  it('should be valid JSON', () => {
    const content = fs.readFileSync(generatorsPath, 'utf-8');
    expect(() => JSON.parse(content)).not.toThrow();
  });

  it('should expose only the project and preset generators', () => {
    const content = JSON.parse(fs.readFileSync(generatorsPath, 'utf-8'));
    const generators = content.generators;

    expect(Object.keys(generators).sort()).toEqual(['preset', 'project']);
    expect(generators).not.toHaveProperty('ng-add');
  });

  it('should have correct preset generator configuration', () => {
    const content = JSON.parse(fs.readFileSync(generatorsPath, 'utf-8'));
    const presetGen = content.generators.preset;

    expect(presetGen).toHaveProperty('factory');
    expect(presetGen).toHaveProperty('schema');
    expect(presetGen.factory).toContain('./preset');
    expect(presetGen.schema).toContain('./preset-schema.json');
  });

  it('should resolve the preset factory to the root shim and its schema', () => {
    const root = path.join(__dirname);
    expect(fs.existsSync(path.join(root, 'preset.ts'))).toBe(true);
    expect(fs.readFileSync(path.join(root, 'preset.ts'), 'utf-8')).toContain('./src/preset');
    expect(fs.existsSync(path.join(root, 'preset-schema.json'))).toBe(true);

    const schema = JSON.parse(fs.readFileSync(path.join(root, 'preset-schema.json'), 'utf-8'));
    for (const option of ['appPath', 'buildTool', 'language', 'projectType']) {
      expect(schema.properties).toHaveProperty(option);
    }
  });

  it('should not include an ng-add implementation or published entry', () => {
    const root = path.join(__dirname);
    expect(fs.existsSync(path.join(root, 'ng-add.ts'))).toBe(false);

    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf-8'));
    expect(pkg.files).not.toContain('ng-add.js');
    expect(pkg.files).toContain('preset.js');
  });

  it('should have correct project generator configuration', () => {
    const content = JSON.parse(fs.readFileSync(generatorsPath, 'utf-8'));
    const projectGen = content.generators.project;

    expect(projectGen).toHaveProperty('factory');
    expect(projectGen).toHaveProperty('schema');
    expect(projectGen).toHaveProperty('description');
    expect(projectGen.factory).toContain('./generator');
    expect(projectGen.schema).toContain('./schema.json');
  });
});