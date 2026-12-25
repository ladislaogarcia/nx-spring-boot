import { resolvePresetOptions } from './preset-options';

describe('resolvePresetOptions', () => {
  it('defaults to Maven/Java at apps/demo', () => {
    expect(resolvePresetOptions()).toEqual({
      appPath: 'apps/demo',
      buildTool: 'maven-build',
      language: 'java',
      projectType: 'maven-project',
    });
    expect(resolvePresetOptions({})).toEqual(resolvePresetOptions());
  });

  it('resolves all six build-tool/language combinations', () => {
    const cases: Array<[string, string, string]> = [
      ['maven-build', 'java', 'maven-project'],
      ['maven-build', 'groovy', 'maven-project'],
      ['maven-build', 'kotlin', 'maven-project'],
      ['gradle-build', 'java', 'gradle-project'],
      ['gradle-build', 'groovy', 'gradle-project'],
      ['gradle-build', 'kotlin', 'gradle-project-kotlin'],
    ];

    for (const [buildTool, language, projectType] of cases) {
      expect(resolvePresetOptions({ buildTool, language })).toEqual({
        appPath: 'apps/demo',
        buildTool,
        language,
        projectType,
      });
    }
  });

  it('honors an explicit coherent projectType', () => {
    expect(
      resolvePresetOptions({
        buildTool: 'gradle-build',
        language: 'kotlin',
        projectType: 'gradle-project-kotlin',
      }),
    ).toEqual({
      appPath: 'apps/demo',
      buildTool: 'gradle-build',
      language: 'kotlin',
      projectType: 'gradle-project-kotlin',
    });

    expect(
      resolvePresetOptions({
        buildTool: 'maven-build',
        language: 'groovy',
        projectType: 'maven-project',
      }),
    ).toEqual({
      appPath: 'apps/demo',
      buildTool: 'maven-build',
      language: 'groovy',
      projectType: 'maven-project',
    });
  });

  it('normalizes incoherent projectType values instead of passing them through', () => {
    expect(
      resolvePresetOptions({
        buildTool: 'gradle-build',
        language: 'kotlin',
        projectType: 'maven-project',
      }),
    ).toMatchObject({ buildTool: 'gradle-build', language: 'kotlin', projectType: 'gradle-project-kotlin' });

    expect(
      resolvePresetOptions({
        buildTool: 'gradle-build',
        language: 'kotlin',
        projectType: 'gradle-project',
      }),
    ).toMatchObject({ projectType: 'gradle-project-kotlin' });

    expect(
      resolvePresetOptions({
        buildTool: 'maven-build',
        language: 'java',
        projectType: 'gradle-project-kotlin',
      }),
    ).toMatchObject({ projectType: 'maven-project' });
  });

  it('applies a custom appPath without changing the defaults', () => {
    expect(resolvePresetOptions({ appPath: 'services/demo' })).toEqual({
      appPath: 'services/demo',
      buildTool: 'maven-build',
      language: 'java',
      projectType: 'maven-project',
    });
  });

  it('rejects unsupported build tools, languages and project types', () => {
    expect(() => resolvePresetOptions({ buildTool: 'ant' })).toThrow(/Unsupported buildTool/);
    expect(() => resolvePresetOptions({ language: 'rust' })).toThrow(/Unsupported language/);
    expect(() => resolvePresetOptions({ projectType: 'unknown-project' })).toThrow(
      /Unsupported projectType/,
    );
  });
});