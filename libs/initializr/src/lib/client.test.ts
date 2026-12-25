import {
  fetchInitializrMetadata,
  normalizeMetadata,
  resolveSelections,
  getProjectZipUrl,
  clearMetadataCache,
  findTypeFor,
} from './client';
import { RawInitializrMetadata, ResolveSelectionsOptions } from './types';

// Mock fetch globally
global.fetch = jest.fn();

/**
 * Trimmed copy of the real `start.spring.io` metadata payload. The shape matters:
 * every option list lives under `values`, the chosen default is a group-level id,
 * and the build/dialect relationship is expressed through `tags`.
 */
const rawMetadata: RawInitializrMetadata = {
  type: {
    default: 'maven-project',
    values: [
      { id: 'maven-project', name: 'Maven', description: 'Maven project', tags: { build: 'maven', format: 'project' } },
      { id: 'gradle-project', name: 'Gradle - Groovy', tags: { build: 'gradle', dialect: 'groovy', format: 'project' } },
      { id: 'gradle-project-kotlin', name: 'Gradle - Kotlin', tags: { build: 'gradle', dialect: 'kotlin', format: 'project' } },
      { id: 'maven-build', name: 'Maven POM', tags: { build: 'maven', format: 'build' } },
      { id: 'gradle-build', name: 'Gradle Config', tags: { build: 'gradle', format: 'build' } },
    ],
  },
  language: {
    default: 'java',
    values: [
      { id: 'java', name: 'Java' },
      { id: 'kotlin', name: 'Kotlin' },
      { id: 'groovy', name: 'Groovy' },
    ],
  },
  packaging: {
    default: 'jar',
    values: [
      { id: 'jar', name: 'Jar' },
      { id: 'war', name: 'War' },
    ],
  },
  bootVersion: {
    default: '4.1.1',
    values: [
      { id: '4.2.0-SNAPSHOT', name: '4.2.0 (SNAPSHOT)' },
      { id: '4.1.1', name: '4.1.1' },
    ],
  },
  javaVersion: {
    default: '17',
    values: [
      { id: '21', name: '21' },
      { id: '17', name: '17' },
    ],
  },
  configurationFileFormat: {
    default: 'properties',
    values: [
      { id: 'properties', name: 'Properties' },
      { id: 'yaml', name: 'YAML' },
    ],
  },
  dependencies: {
    values: [
      {
        name: 'Web',
        values: [{ id: 'web', name: 'Spring Web', description: 'Build web applications' }],
      },
    ],
  },
};

const metadata = normalizeMetadata(rawMetadata);

describe('Initializr Client', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearMetadataCache();
    (fetch as jest.Mock).mockReset();
  });

  describe('normalizeMetadata', () => {
    it('should keep only project entries as types', () => {
      expect(metadata.types.map((t) => t.id)).toEqual([
        'maven-project',
        'gradle-project',
        'gradle-project-kotlin',
      ]);
    });

    it('should lift build and dialect tags onto types', () => {
      expect(metadata.types).toEqual([
        { id: 'maven-project', name: 'Maven', description: 'Maven project', default: true, build: 'maven', dialect: 'java' },
        { id: 'gradle-project', name: 'Gradle - Groovy', description: undefined, default: false, build: 'gradle', dialect: 'groovy' },
        { id: 'gradle-project-kotlin', name: 'Gradle - Kotlin', description: undefined, default: false, build: 'gradle', dialect: 'kotlin' },
      ]);
    });

    it('should default a missing dialect to java', () => {
      // Initializr omits the dialect tag for plain Maven/Java projects.
      expect(metadata.types[0].dialect).toBe('java');
    });

    it('should derive build tools from the build-tagged entries', () => {
      expect(metadata.buildTools).toEqual([
        { id: 'maven-build', name: 'Maven POM', description: undefined, default: false },
        { id: 'gradle-build', name: 'Gradle Config', description: undefined, default: false },
      ]);
    });

    it('should keep boot versions separate from packagings', () => {
      expect(metadata.bootVersions.map((v) => v.id)).toEqual(['4.2.0-SNAPSHOT', '4.1.1']);
      expect(metadata.packagings.map((v) => v.id)).toEqual(['jar', 'war']);
    });

    it('should mark the group-level default', () => {
      expect(metadata.bootVersions.find((v) => v.default)?.id).toBe('4.1.1');
      expect(metadata.javaVersions.find((v) => v.default)?.id).toBe('17');
      expect(metadata.propertiesFormats.find((v) => v.default)?.id).toBe('properties');
      expect(metadata.packagings.find((v) => v.default)?.id).toBe('jar');
    });

    it('should unwrap dependency groups', () => {
      expect(metadata.dependencies).toEqual([
        {
          name: 'Web',
          dependencies: [{ id: 'web', name: 'Spring Web', description: 'Build web applications', default: false }],
        },
      ]);
    });

    it('should tolerate an empty payload', () => {
      expect(normalizeMetadata({})).toEqual({
        types: [],
        buildTools: [],
        languages: [],
        packagings: [],
        bootVersions: [],
        javaVersions: [],
        propertiesFormats: [],
        dependencies: [],
      });
    });
  });

  describe('findTypeFor', () => {
    it('should map build tool and language to a project type', () => {
      expect(findTypeFor(metadata, 'maven-build', 'java')?.id).toBe('maven-project');
      expect(findTypeFor(metadata, 'gradle-build', 'kotlin')?.id).toBe('gradle-project-kotlin');
    });

    it('should return undefined for an unsupported combination', () => {
      expect(findTypeFor(metadata, 'maven-build', 'kotlin')).toBeUndefined();
    });
  });

  describe('fetchInitializrMetadata', () => {
    it('should normalize the raw payload and cache it', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => rawMetadata,
      });

      const result = await fetchInitializrMetadata();

      // The raw payload has no `types`/`buildTools` keys; callers rely on them existing.
      expect(result).toEqual(metadata);
      expect(result.types.map((t) => t.id)).toContain('maven-project');
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch).toHaveBeenCalledWith(
        'https://start.spring.io',
        expect.objectContaining({ headers: expect.objectContaining({ Accept: 'application/vnd.initializr.v2.3+json' }) })
      );

      // Second call is served from cache.
      await fetchInitializrMetadata();
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('should share a single in-flight request between concurrent callers', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => rawMetadata,
      });

      const [a, b] = await Promise.all([fetchInitializrMetadata(), fetchInitializrMetadata()]);

      expect(a).toBe(b);
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('should reject a non-object JSON payload', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => 'not an object',
      });

      await expect(fetchInitializrMetadata()).rejects.toThrow(
        'Initializr metadata response is not a JSON object',
      );
    });

    it('should throw on network error', async () => {
      (fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      await expect(fetchInitializrMetadata()).rejects.toThrow('Network error');
    });

    it('should throw on HTTP error', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      });

      await expect(fetchInitializrMetadata()).rejects.toThrow('Failed to fetch Initializr metadata: 500 Internal Server Error');
    });
  });

  describe('resolveSelections', () => {
    const baseOptions: ResolveSelectionsOptions = {
      projectPath: 'apps/test-app',
    };

    it('should use Initializr defaults for unspecified options', () => {
      const result = resolveSelections(metadata, baseOptions);

      expect(result).toEqual({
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
      });
    });

    it('should derive the project type from the build tool and language', () => {
      const result = resolveSelections(metadata, { ...baseOptions, buildTool: 'gradle-build', language: 'kotlin' });

      expect(result.projectType).toBe('gradle-project-kotlin');
      expect(result.buildTool).toBe('gradle-build');
      expect(result.language).toBe('kotlin');
    });

    it('should fall back to the build default project type when build and language have no exact match', () => {
      const result = resolveSelections(metadata, { ...baseOptions, buildTool: 'maven-build', language: 'kotlin' });

      expect(result.projectType).toBe('maven-project');
      expect(result.buildTool).toBe('maven-build');
      expect(result.language).toBe('kotlin');
      expect(getProjectZipUrl(result)).toContain('type=maven-project');
      expect(getProjectZipUrl(result)).toContain('language=kotlin');
    });

    it.each([
      ['maven-build', 'java', 'maven-project'],
      ['maven-build', 'groovy', 'maven-project'],
      ['maven-build', 'kotlin', 'maven-project'],
      ['gradle-build', 'java', 'gradle-project'],
      ['gradle-build', 'groovy', 'gradle-project'],
      ['gradle-build', 'kotlin', 'gradle-project-kotlin'],
    ])('should resolve buildTool "%s" with language "%s" as %s', (buildTool, language, projectType) => {
      const result = resolveSelections(metadata, { ...baseOptions, buildTool, language });

      expect(result.projectType).toBe(projectType);
      expect(result.buildTool).toBe(buildTool);
      expect(result.language).toBe(language);
    });

    it.each([
      ['maven-project', 'groovy', 'maven-build'],
      ['maven-project', 'kotlin', 'maven-build'],
      ['gradle-project', 'java', 'gradle-build'],
    ])('should allow projectType "%s" with language "%s" on the matching build tool', (projectType, language, buildTool) => {
      const result = resolveSelections(metadata, { ...baseOptions, projectType, language });

      expect(result.projectType).toBe(projectType);
      expect(result.buildTool).toBe(buildTool);
      expect(result.language).toBe(language);
    });

    it('should derive build tool and language from an explicit project type', () => {
      const result = resolveSelections(metadata, { ...baseOptions, projectType: 'gradle-project' });

      expect(result.projectType).toBe('gradle-project');
      expect(result.buildTool).toBe('gradle-build');
      expect(result.language).toBe('groovy');
      expect(getProjectZipUrl(result)).toContain('build=gradle-build');
      expect(getProjectZipUrl(result)).toContain('language=groovy');
    });

    it('should reject an explicit project type that is incompatible with an explicit build tool', () => {
      expect(() =>
        resolveSelections(metadata, { ...baseOptions, projectType: 'gradle-project', buildTool: 'maven-build' })
      ).toThrow('Incompatible projectType "gradle-project" with buildTool "maven-build"');
    });

    it('should allow an explicit language override of the project type default dialect', () => {
      const result = resolveSelections(metadata, { ...baseOptions, projectType: 'gradle-project', language: 'java' });

      expect(result.projectType).toBe('gradle-project');
      expect(result.buildTool).toBe('gradle-build');
      expect(result.language).toBe('java');
      expect(getProjectZipUrl(result)).toContain('build=gradle-build');
      expect(getProjectZipUrl(result)).toContain('language=java');
    });

    it('should reject an explicit project type without a build tag', () => {
      const metadataWithoutBuild = normalizeMetadata({
        type: { values: [{ id: 'weird-project', name: 'Weird', tags: { format: 'project' } }] },
      });

      expect(() =>
        resolveSelections(metadataWithoutBuild, { ...baseOptions, projectType: 'weird-project' })
      ).toThrow('does not define a build tool');
    });

    it('should throw for an unknown explicit id', () => {
      expect(() => resolveSelections(metadata, { ...baseOptions, bootVersion: '1.2.3' })).toThrow(
        'Could not find bootVersion with id "1.2.3"'
      );
    });

    it('should override defaults with explicit options', () => {
      const result = resolveSelections(metadata, {
        ...baseOptions,
        projectType: 'gradle-project',
        buildTool: 'gradle-build',
        language: 'groovy',
        bootVersion: '4.2.0-SNAPSHOT',
        packaging: 'war',
        javaVersion: '21',
        propertiesFormat: 'yaml',
        dependencies: ['web'],
        groupId: 'com.acme',
        artifactId: 'orders',
        packageName: 'com.acme.orders',
      });

      expect(result).toEqual({
        projectPath: 'apps/test-app',
        projectType: 'gradle-project',
        buildTool: 'gradle-build',
        language: 'groovy',
        bootVersion: '4.2.0-SNAPSHOT',
        packaging: 'war',
        propertiesFormat: 'yaml',
        javaVersion: '21',
        dependencies: ['web'],
        groupId: 'com.acme',
        artifactId: 'orders',
        packageName: 'com.acme.orders',
      });
    });

    it('should derive artifactId from projectPath when not specified', () => {
      const result = resolveSelections(metadata, { projectPath: 'apps/my-service' });
      expect(result.artifactId).toBe('my-service');
    });

    it('should handle artifactId with special characters', () => {
      const result = resolveSelections(metadata, {
        projectPath: 'apps/My_Service',
        artifactId: 'My_Service',
      });
      expect(result.packageName).toBe('com.example.myservice');
    });
  });

  describe('getProjectZipUrl', () => {
    it('should generate correct URL with all parameters', () => {
      const url = getProjectZipUrl({
        projectPath: 'apps/test',
        projectType: 'maven-project',
        buildTool: 'maven-build',
        language: 'java',
        bootVersion: '4.1.1',
        packaging: 'jar',
        propertiesFormat: 'properties',
        javaVersion: '17',
        dependencies: ['web', 'devtools'],
        groupId: 'com.example',
        artifactId: 'test',
        packageName: 'com.example.test',
      });

      expect(url).toContain('https://start.spring.io/starter.zip?');
      expect(url).toContain('type=maven-project');
      expect(url).toContain('build=maven-build');
      expect(url).toContain('language=java');
      expect(url).toContain('bootVersion=4.1.1');
      expect(url).toContain('packaging=jar');
      expect(url).toContain('javaVersion=17');
      expect(url).toContain('dependencies=web%2Cdevtools');
      expect(url).toContain('groupId=com.example');
      expect(url).toContain('artifactId=test');
      expect(url).toContain('packageName=com.example.test');
      expect(url).toContain('configurationFileFormat=properties');
    });
  });

  describe('clearMetadataCache', () => {
    it('should allow fresh fetch after clearing', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => rawMetadata,
      });

      await fetchInitializrMetadata();
      clearMetadataCache();
      await fetchInitializrMetadata();

      expect(fetch).toHaveBeenCalledTimes(2);
    });
  });
});