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

  it('should expose the project, preset and ng-add generators', () => {
    const content = JSON.parse(fs.readFileSync(generatorsPath, 'utf-8'));
    const generators = content.generators;

    expect(Object.keys(generators).sort()).toEqual(['ng-add', 'preset', 'project']);
  });

  it('should have correct preset generator configuration', () => {
    const content = JSON.parse(fs.readFileSync(generatorsPath, 'utf-8'));
    const presetGen = content.generators.preset;

    expect(presetGen).toHaveProperty('factory');
    expect(presetGen).toHaveProperty('schema');
    expect(presetGen.factory).toContain('./preset');
    expect(presetGen.schema).toContain('./preset-schema.json');
  });

  it('should have correct ng-add generator configuration', () => {
    const content = JSON.parse(fs.readFileSync(generatorsPath, 'utf-8'));
    const ngAddGen = content.generators['ng-add'];

    expect(ngAddGen).toHaveProperty('factory');
    expect(ngAddGen.factory).toContain('./ng-add');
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