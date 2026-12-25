import { addProjectConfiguration, readProjectConfiguration, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type {
  InitializrMetadata,
  ResolvedSelections,
  ResolveSelectionsOptions,
} from '@libs/initializr';
import type { ExtractedProject, ValidationResult } from '@libs/zip';
import { SpringBootProjectGenerator } from './generator';
import type { GeneratorDependencies } from './interfaces';
import type { ProjectGeneratorSchema } from './schema';

/**
 * Typed fakes injected through `SpringBootProjectGenerator`. No module mocking:
 * the generator's ports (`InitializrGateway`, `ArchiveGateway`, `Prompter`)
 * are substituted directly, so a signature change breaks compilation here
 * instead of silently passing through a `jest.mock`.
 */

const mockMetadata: InitializrMetadata = {
  types: [
    {
      id: 'maven-project',
      name: 'Maven Project',
      default: true,
      build: 'maven',
      dialect: 'java',
    },
    {
      id: 'gradle-project-kotlin',
      name: 'Gradle Project (Kotlin)',
      build: 'gradle',
      dialect: 'kotlin',
    },
  ],
  buildTools: [
    { id: 'maven-build', name: 'Maven', default: true },
    { id: 'gradle-build', name: 'Gradle' },
  ],
  languages: [
    { id: 'java', name: 'Java', default: true },
    { id: 'kotlin', name: 'Kotlin' },
  ],
  packagings: [
    { id: 'jar', name: 'Jar', default: true },
    { id: 'war', name: 'War' },
  ],
  bootVersions: [
    { id: '4.2.0-SNAPSHOT', name: '4.2.0 (SNAPSHOT)' },
    { id: '4.1.1', name: '4.1.1', default: true },
  ],
  javaVersions: [
    { id: '21', name: '21' },
    { id: '17', name: '17', default: true },
  ],
  propertiesFormats: [
    { id: 'properties', name: 'Properties', default: true },
    { id: 'yaml', name: 'YAML' },
  ],
  dependencies: [
    {
      name: 'Web',
      dependencies: [{ id: 'web', name: 'Spring Web' }],
    },
  ],
};

const baseOptions: ProjectGeneratorSchema = {
  name: 'apps/test-app',
  projectType: 'maven-project',
  buildTool: 'maven-build',
  language: 'java',
  bootVersion: '4.1.1',
  packaging: 'jar',
  javaVersion: '17',
  propertiesFormat: 'properties',
  dependencies: [],
  groupId: 'com.example',
  artifactId: 'test-app',
  packageName: 'com.example.testapp',
};

const resolvedSelections: ResolvedSelections = {
  projectPath: 'apps/test-app',
  projectType: 'maven-project',
  buildTool: 'maven-build',
  language: 'java',
  bootVersion: '4.1.1',
  packaging: 'jar',
  propertiesFormat: 'properties',
  javaVersion: '17',
  dependencies: [],
  groupId: 'com.example',
  artifactId: 'test-app',
  packageName: 'com.example.testapp',
};

interface FakeDeps {
  deps: GeneratorDependencies;
  resolveRequests: ResolveSelectionsOptions[];
  cleanupCalls: string[];
  promptCalls: string[];
  downloadUrls: string[];
}

/**
 * Builds a fully fake dependency set. The archive fake points at a real
 * temporary directory holding a `pom.xml`, so the Tree copy is exercised
 * against the real filesystem (the one boundary that stays real).
 */
function createFakeDeps(extractRoot: string, projectRoot: string): FakeDeps {
  const resolveRequests: ResolveSelectionsOptions[] = [];
  const cleanupCalls: string[] = [];
  const promptCalls: string[] = [];
  const downloadUrls: string[] = [];

  const extracted: ExtractedProject = {
    projectRoot,
    extractDir: extractRoot,
    buildTool: 'maven',
    files: ['pom.xml', 'src/main/java/App.java'],
  };

  const selectAnswers: Record<string, string> = {
    projectType: 'maven-project',
    bootVersion: '4.1.1',
    packaging: 'jar',
    propertiesFormat: 'properties',
    javaVersion: '17',
  };
  const inputAnswers: Record<string, string> = {
    groupId: 'com.example',
    artifactId: 'test-app',
    packageName: 'com.example.testapp',
  };

  const deps: GeneratorDependencies = {
    initializr: {
      fetchMetadata: async () => mockMetadata,
      resolve: (_metadata, request) => {
        resolveRequests.push(request);
        return {
          ...resolvedSelections,
          ...request,
          projectPath: request.projectPath,
          bootVersion: request.bootVersion ?? resolvedSelections.bootVersion,
          packaging: request.packaging ?? resolvedSelections.packaging,
          propertiesFormat: request.propertiesFormat ?? resolvedSelections.propertiesFormat,
          javaVersion: request.javaVersion ?? resolvedSelections.javaVersion,
          dependencies: request.dependencies ?? [],
          groupId: request.groupId ?? resolvedSelections.groupId,
          artifactId: request.artifactId ?? resolvedSelections.artifactId,
          packageName: request.packageName ?? resolvedSelections.packageName,
        };
      },
      zipUrl: () => 'https://start.spring.io/starter.zip?test=1',
    },
    archive: {
      download: async (url) => {
        downloadUrls.push(url);
        return join(extractRoot, '..', 'project.zip');
      },
      extractAndFlatten: async () => extracted,
      validate: (): ValidationResult => ({ valid: true, buildTool: 'maven' }),
      cleanup: (dir) => {
        cleanupCalls.push(dir);
      },
    },
    prompter: {
      select: async (name, _message, options) => {
        promptCalls.push(name);
        const wanted = selectAnswers[name];
        const found = options.find((o) => o.id === wanted) ?? options[0];
        if (!found) throw new Error(`fake prompter: no option for "${name}" (${wanted})`);
        return found;
      },
      input: async (name, _message, opts) => {
        promptCalls.push(name);
        const answer = inputAnswers[name] ?? opts?.defaultValue ?? '';
        const verdict = opts?.validate?.(answer);
        if (verdict !== true && verdict !== undefined) {
          throw new Error(`fake prompter: validation failed for "${name}": ${String(verdict)}`);
        }
        return answer;
      },
      checkbox: async (name) => {
        promptCalls.push(name);
        return ['web'];
      },
    },
  };

  return { deps, resolveRequests, cleanupCalls, promptCalls, downloadUrls };
}

describe('projectGenerator', () => {
  let extractRoot: string;
  let projectRoot: string;
  let fake: FakeDeps;
  let generate: (tree: Tree, options: ProjectGeneratorSchema) => Promise<void>;

  beforeEach(() => {
    extractRoot = mkdtempSync(join(tmpdir(), 'spring-boot-extract-'));
    projectRoot = join(extractRoot, 'demo');
    mkdirSync(join(projectRoot, 'src', 'main', 'java'), { recursive: true });
    writeFileSync(join(projectRoot, 'pom.xml'), '<project/>');
    writeFileSync(join(projectRoot, 'src', 'main', 'java', 'App.java'), 'class App {}');
    fake = createFakeDeps(extractRoot, projectRoot);
    const generator = new SpringBootProjectGenerator(fake.deps);
    generate = (tree, options) => generator.generate(tree, options);
  });

  afterEach(() => {
    rmSync(extractRoot, { recursive: true, force: true });
  });

  describe('input validation', () => {
    it('should throw when the target path already exists', async () => {
      const tree = createTreeWithEmptyWorkspace();
      tree.write('apps/test-app/existing.txt', 'x');

      await expect(generate(tree, { ...baseOptions })).rejects.toThrow(
        'Path "apps/test-app" already exists in workspace',
      );
    });

    it('should throw when an Nx project with the same name already exists', async () => {
      const tree = createTreeWithEmptyWorkspace();
      addProjectConfiguration(tree, 'test-app', {
        root: 'apps/other',
        projectType: 'application',
      });

      await expect(generate(tree, { ...baseOptions })).rejects.toThrow(
        'Nx project "test-app" already exists',
      );
    });

    it('should throw for an invalid packageName', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await expect(
        generate(tree, { ...baseOptions, packageName: 'invalid' }),
      ).rejects.toThrow('Invalid packageName');
    });

    it('should reject a Java-literal package segment', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await expect(
        generate(tree, { ...baseOptions, packageName: 'com.true' }),
      ).rejects.toThrow('Invalid packageName');
    });

    it('should throw for a non-kebab-case artifactId', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await expect(
        generate(tree, { ...baseOptions, artifactId: 'Test_App' }),
      ).rejects.toThrow('artifactId must be lowercase kebab-case');
    });

    it.each([
      ['../outside', 'parent traversal'],
      ['apps/../../outside', 'parent traversal outside the workspace'],
      ['/tmp/outside', 'absolute POSIX path'],
      ['C:\\outside', 'absolute Windows path'],
      ['apps/./demo', 'current-directory segment'],
      ['apps//demo', 'empty segment'],
    ])('should reject an invalid project path (%s)', async (name: string) => {
      const tree = createTreeWithEmptyWorkspace();

      await expect(generate(tree, { ...baseOptions, name })).rejects.toThrow('Invalid project path');
      expect(fake.resolveRequests).toHaveLength(0);
      expect(fake.downloadUrls).toHaveLength(0);
      expect(fake.cleanupCalls).toHaveLength(0);
    });

    it('should accept a valid nested workspace-relative path', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { ...baseOptions, name: 'services/orders/api', artifactId: 'api' });

      expect(tree.exists('services/orders/api/pom.xml')).toBe(true);
      expect(readProjectConfiguration(tree, 'api').root).toBe('services/orders/api');
    });
  });

  describe('non-interactive mode', () => {
    it('should pass the provided options through to resolveSelections', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { ...baseOptions });

      expect(fake.resolveRequests).toHaveLength(1);
      expect(fake.resolveRequests[0]).toEqual(
        expect.objectContaining({
          projectPath: 'apps/test-app',
          projectType: 'maven-project',
          buildTool: 'maven-build',
          language: 'java',
          bootVersion: '4.1.1',
          packaging: 'jar',
          javaVersion: '17',
          propertiesFormat: 'properties',
          dependencies: [],
          groupId: 'com.example',
          artifactId: 'test-app',
          packageName: 'com.example.testapp',
        }),
      );
    });

    it('should coerce a numeric javaVersion back to string', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { ...baseOptions, javaVersion: 21 });

      expect(fake.resolveRequests[0].javaVersion).toBe('21');
    });

    it('should not prompt when every selection is provided', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { ...baseOptions });

      expect(fake.promptCalls).toEqual([]);
    });
  });

  describe('archive handling and Tree copy', () => {
    it('should download from the resolved zip URL', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { ...baseOptions });

      expect(fake.downloadUrls).toEqual(['https://start.spring.io/starter.zip?test=1']);
    });

    it('should copy the extracted files into the Tree with POSIX paths', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { ...baseOptions });

      expect(tree.exists('apps/test-app/pom.xml')).toBe(true);
      expect(tree.read('apps/test-app/pom.xml', 'utf-8')).toBe('<project/>');
      expect(tree.exists('apps/test-app/src/main/java/App.java')).toBe(true);
    });

    it('should clean up the zip dir and the extraction dir on success', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { ...baseOptions });

      // Zip dir: the parent of the downloaded project.zip.
      expect(fake.cleanupCalls).toContain(join(extractRoot, '..'));
      // Extraction dir: cleaned by the orchestrator after the copy.
      expect(fake.cleanupCalls).toContain(extractRoot);
    });

    it('should register the project configuration', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { ...baseOptions });

      const config = readProjectConfiguration(tree, 'test-app');
      expect(config.root).toBe('apps/test-app');
      expect(config.projectType).toBe('application');
      expect(config.sourceRoot).toBe('apps/test-app/src');
      expect(config.targets).toBeDefined();
    });

    it('should throw and still clean the zip dir when validation fails', async () => {
      const failing: GeneratorDependencies = {
        ...fake.deps,
        archive: {
          ...fake.deps.archive,
          validate: (): ValidationResult => ({
            valid: false,
            errors: ['Missing pom.xml'],
            buildTool: 'maven',
          }),
        },
      };
      const tree = createTreeWithEmptyWorkspace();

      await expect(new SpringBootProjectGenerator(failing).generate(tree, { ...baseOptions })).rejects.toThrow(
        'ZIP validation failed',
      );
      expect(fake.cleanupCalls).toContain(join(extractRoot, '..'));
    });
  });

  describe('target parity in generated projects', () => {
    it('registers the Maven and Gradle target sets for every preset combination', async () => {
      const cases = [
        {
          buildTool: 'maven-build',
          projectType: 'maven-project',
          language: 'java',
          validationBuildTool: 'maven' as const,
          expected: ['build', 'clean', 'install-dependencies', 'run', 'serve', 'start', 'stop', 'test'],
        },
        {
          buildTool: 'gradle-build',
          projectType: 'gradle-project',
          language: 'java',
          validationBuildTool: 'gradle' as const,
          expected: ['build', 'clean', 'run', 'serve', 'test'],
        },
        {
          buildTool: 'gradle-build',
          projectType: 'gradle-project-kotlin',
          language: 'kotlin',
          validationBuildTool: 'gradle' as const,
          expected: ['build', 'clean', 'run', 'serve', 'test'],
        },
      ];

      for (const testCase of cases) {
        const tree = createTreeWithEmptyWorkspace();
        const deps: GeneratorDependencies = {
          ...fake.deps,
          archive: {
            ...fake.deps.archive,
            validate: (): ValidationResult => ({
              valid: true,
              buildTool: testCase.validationBuildTool,
            }),
          },
        };

        await new SpringBootProjectGenerator(deps).generate(tree, {
          ...baseOptions,
          buildTool: testCase.buildTool,
          projectType: testCase.projectType,
          language: testCase.language,
        });

        const project = readProjectConfiguration(tree, 'test-app');
        const targets = project.targets ?? {};
        expect(Object.keys(targets).sort()).toEqual(testCase.expected);
        if (testCase.validationBuildTool === 'gradle') {
          expect(targets).not.toHaveProperty('start');
          expect(targets).not.toHaveProperty('stop');
          expect(targets).not.toHaveProperty('install-dependencies');
        }
      }
    });
  });

  describe('Maven root aggregator', () => {
    it('should create a root POM aggregator with the generated module', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { ...baseOptions });

      const rootPom = tree.read('pom.xml', 'utf-8') ?? '';
      expect(rootPom).toContain('<packaging>pom</packaging>');
      expect(rootPom).toContain('<module>apps/test-app</module>');
      expect(rootPom).toContain('<groupId>com.example</groupId>');
      expect(rootPom).toContain('<artifactId>test-app-aggregator</artifactId>');
    });

    it('should add new Maven modules to an existing aggregator without duplicates', async () => {
      const tree = createTreeWithEmptyWorkspace();
      tree.write(
        'pom.xml',
        `<project>
  <modelVersion>4.0.0</modelVersion>
  <groupId>com.example</groupId>
  <artifactId>root</artifactId>
  <version>1.0.0</version>
  <packaging>pom</packaging>
  <modules>
    <module>apps/first</module>
  </modules>
</project>`,
      );

      await generate(tree, { ...baseOptions });
      await generate(tree, { ...baseOptions, name: 'apps/second', artifactId: 'second' });

      const rootPom = tree.read('pom.xml', 'utf-8') ?? '';
      expect(rootPom.match(/<module>apps\/first<\/module>/g)).toHaveLength(1);
      expect(rootPom.match(/<module>apps\/test-app<\/module>/g)).toHaveLength(1);
      expect(rootPom.match(/<module>apps\/second<\/module>/g)).toHaveLength(1);
    });

    it('should leave a non-aggregator root POM unchanged', async () => {
      const tree = createTreeWithEmptyWorkspace();
      tree.write('pom.xml', '<project><artifactId>standalone</artifactId></project>');

      await generate(tree, { ...baseOptions });

      expect(tree.read('pom.xml', 'utf-8')).toBe(
        '<project><artifactId>standalone</artifactId></project>',
      );
    });
  });

  describe('interactive mode', () => {
    it('should prompt for every selection in order and derive buildTool/language from the type', async () => {
      const tree = createTreeWithEmptyWorkspace();

      await generate(tree, { name: 'apps/test-app' });

      expect(fake.promptCalls).toEqual([
        'projectType',
        'bootVersion',
        'packaging',
        'propertiesFormat',
        'javaVersion',
        'dependencies',
        'groupId',
        'artifactId',
        'packageName',
      ]);
      expect(fake.resolveRequests).toHaveLength(1);
      expect(fake.resolveRequests[0]).toEqual(
        expect.objectContaining({
          projectPath: 'apps/test-app',
          projectType: 'maven-project',
          buildTool: 'maven-build',
          language: 'java',
          bootVersion: '4.1.1',
          packaging: 'jar',
          propertiesFormat: 'properties',
          javaVersion: '17',
          dependencies: ['web'],
          groupId: 'com.example',
          artifactId: 'test-app',
          packageName: 'com.example.testapp',
        }),
      );
    });
  });
});
