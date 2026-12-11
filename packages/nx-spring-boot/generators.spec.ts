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

  it('should expose only the project generator', () => {
    const content = JSON.parse(fs.readFileSync(generatorsPath, 'utf-8'));
    const generators = content.generators;
    
    expect(generators).toHaveProperty('project');
    expect(generators).not.toHaveProperty('preset');
    expect(Object.keys(generators)).toHaveLength(1);
  });

  it('should have correct project generator configuration', () => {
    const content = JSON.parse(fs.readFileSync(generatorsPath, 'utf-8'));
    const projectGen = content.generators.project;
    
    expect(projectGen).toHaveProperty('factory');
    expect(projectGen).toHaveProperty('schema');
    expect(projectGen).toHaveProperty('description');
    expect(projectGen.factory).toContain('./src/generators/generator');
    expect(projectGen.schema).toContain('./src/generators/schema.json');
  });
});