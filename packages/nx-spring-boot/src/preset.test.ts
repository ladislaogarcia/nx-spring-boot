import type { Tree } from '@nx/devkit';

jest.mock('./generator', () => ({ projectGenerator: jest.fn() }));

import { projectGenerator } from './generator';
import preset from './preset';

const mockedProjectGenerator = projectGenerator as jest.Mock;

describe('preset generator', () => {
  beforeEach(() => {
    mockedProjectGenerator.mockClear();
  });

  it('passes Maven/Java defaults to the project generator', async () => {
    const tree = {} as Tree;

    await preset(tree, {});

    expect(mockedProjectGenerator).toHaveBeenCalledTimes(1);
    expect(mockedProjectGenerator).toHaveBeenCalledWith(tree, {
      name: 'apps/demo',
      projectType: 'maven-project',
      buildTool: 'maven-build',
      language: 'java',
    });
  });

  it('passes resolved options for a Gradle/Kotlin combination', async () => {
    const tree = {} as Tree;

    await preset(tree, {
      appPath: 'services/demo',
      buildTool: 'gradle-build',
      language: 'kotlin',
    });

    expect(mockedProjectGenerator).toHaveBeenCalledWith(tree, {
      name: 'services/demo',
      projectType: 'gradle-project-kotlin',
      buildTool: 'gradle-build',
      language: 'kotlin',
    });
  });

  it('normalizes an incoherent projectType before delegating', async () => {
    const tree = {} as Tree;

    await preset(tree, {
      buildTool: 'gradle-build',
      language: 'kotlin',
      projectType: 'maven-project',
    });

    expect(mockedProjectGenerator).toHaveBeenCalledWith(tree, {
      name: 'apps/demo',
      projectType: 'gradle-project-kotlin',
      buildTool: 'gradle-build',
      language: 'kotlin',
    });
  });
});