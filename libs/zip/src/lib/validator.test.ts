import * as fs from 'fs';
import * as path from 'path';
import { validateExtractedProject } from './validator';
import type { ValidationResult } from './validator';
import type { ExtractedProject } from './extractor';

/**
 * Asserts that `result` is invalid and carries `expectedError`. The invalid
 * branch is the only one with an `errors` property on the `ValidationResult`
 * union, so the check lives here instead of being spelled out per test.
 */
function expectErrors(result: ValidationResult, expectedError: string): void {
  expect(result).toEqual(
    expect.objectContaining({
      valid: false,
      errors: expect.arrayContaining([expectedError]),
    }),
  );
}

jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  existsSync: jest.fn(),
  readFileSync: jest.fn(),
}));

jest.mock('path', () => ({
  ...jest.requireActual('path'),
  join: jest.fn((...args: string[]) => args.join('/')),
}));

describe('ZIP Handler - Validator', () => {
  const mockProjectRoot = '/tmp/project/demo';
  const mockExtracted: ExtractedProject = {
    projectRoot: mockProjectRoot,
    extractDir: '/tmp/spring-boot-extract-abc',
    buildTool: 'maven',
    files: ['pom.xml', 'src/main/java/App.java'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Maven projects', () => {
    it('should validate valid Maven project', () => {
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => {
        const files = ['mvnw', 'mvnw.cmd', 'pom.xml', 'src/main/java'];
        return files.some(f => p.includes(f));
      });
      (fs.readFileSync as jest.Mock).mockReturnValue('<groupId>com.example</groupId>\n<artifactId>demo</artifactId>');

      const result = validateExtractedProject(mockExtracted, 'com.example', 'demo');

      expect(result.valid).toBe(true);
      expect(result.buildTool).toBe('maven');
    });

    it('should fail when mvnw is missing', () => {
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => 
        p.includes('mvnw.cmd') || p.includes('pom.xml') || p.includes('src/main/java')
      );

      const result = validateExtractedProject(mockExtracted, 'com.example', 'demo');

      expectErrors(result, 'Missing Maven wrapper: mvnw');
    });

    it('should fail when mvnw.cmd is missing', () => {
      // `includes('mvnw')` would also match the `mvnw.cmd` path, so match the
      // wrapper script by its exact suffix.
      (fs.existsSync as jest.Mock).mockImplementation((p: string) =>
        p.endsWith('mvnw') || p.includes('pom.xml') || p.includes('src/main/java')
      );

      const result = validateExtractedProject(mockExtracted, 'com.example', 'demo');

      expectErrors(result, 'Missing Maven wrapper: mvnw.cmd');
    });

    it('should fail when pom.xml is missing', () => {
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => 
        p.includes('mvnw') || p.includes('mvnw.cmd') || p.includes('src/main/java')
      );

      const result = validateExtractedProject(mockExtracted, 'com.example', 'demo');

      expectErrors(result, 'Missing pom.xml');
    });

    it('should fail when source root is missing', () => {
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => 
        p.includes('mvnw') || p.includes('mvnw.cmd') || p.includes('pom.xml')
      );

      const result = validateExtractedProject(mockExtracted, 'com.example', 'demo');

      expectErrors(result, 'Missing source root: src/main/java or src/main/kotlin or src/main/groovy');
    });

    it('should validate Maven coordinates', () => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue('<groupId>wrong</groupId>\n<artifactId>demo</artifactId>');

      const result = validateExtractedProject(mockExtracted, 'com.example', 'demo');

      expectErrors(result, 'pom.xml groupId mismatch: expected com.example');
    });

    it('should validate artifactId in pom.xml', () => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue('<groupId>com.example</groupId>\n<artifactId>wrong</artifactId>');

      const result = validateExtractedProject(mockExtracted, 'com.example', 'demo');

      expectErrors(result, 'pom.xml artifactId mismatch: expected demo');
    });

    it('should fail when pom.xml coordinates are missing', () => {
      // No <groupId>/<artifactId> at all: coordinates cannot be verified, so
      // this must fail instead of silently passing on wrapper/source checks.
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue('<project><modelVersion>4.0.0</modelVersion></project>');

      const result = validateExtractedProject(mockExtracted, 'com.example', 'demo');

      expectErrors(result, 'Missing groupId in pom.xml');
      expectErrors(result, 'Missing artifactId in pom.xml');
    });
  });

  describe('Gradle projects', () => {
    const gradleExtracted: ExtractedProject = {
      ...mockExtracted,
      buildTool: 'gradle',
    };

    it('should validate valid Gradle project with .kts', () => {
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => {
        const files = ['gradlew', 'gradlew.bat', 'build.gradle.kts', 'src/main/kotlin'];
        return files.some(f => p.includes(f));
      });
      (fs.readFileSync as jest.Mock).mockReturnValue('group = "com.example"\nname = "demo"');

      const result = validateExtractedProject(gradleExtracted, 'com.example', 'demo');

      expect(result.valid).toBe(true);
      expect(result.buildTool).toBe('gradle');
    });

    it('should validate valid Gradle project with .gradle', () => {
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => {
        const files = ['gradlew', 'gradlew.bat', 'build.gradle', 'src/main/kotlin'];
        return files.some(f => p.includes(f));
      });
      (fs.readFileSync as jest.Mock).mockReturnValue("group = 'com.example'");

      const result = validateExtractedProject(gradleExtracted, 'com.example', 'demo');

      expect(result.valid).toBe(true);
    });

    it('should fail when gradlew is missing', () => {
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => 
        p.includes('gradlew.bat') || p.includes('build.gradle.kts') || p.includes('src/main/kotlin')
      );

      const result = validateExtractedProject(gradleExtracted, 'com.example', 'demo');

      expectErrors(result, 'Missing Gradle wrapper: gradlew');
    });

    it('should fail when build file is missing', () => {
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => 
        p.includes('gradlew') || p.includes('gradlew.bat') || p.includes('src/main/kotlin')
      );

      const result = validateExtractedProject(gradleExtracted, 'com.example', 'demo');

      expectErrors(result, 'Missing build file: build.gradle.kts or build.gradle');
    });

    it('should validate Gradle coordinates', () => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue('group = "wrong"');

      const result = validateExtractedProject(gradleExtracted, 'com.example', 'demo');

      expectErrors(result, 'build.gradle.kts groupId mismatch: expected com.example');
    });

    it('should not fail on a Gradle artifact mismatch', () => {
      // Initializr omits `name` from the generated build files: Gradle takes the
      // project name from the root directory, so there is nothing to compare.
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue('group = "com.example"');

      const result = validateExtractedProject(gradleExtracted, 'com.example', 'demo');

      expect(result.valid).toBe(true);
    });

    it('should fail when the Gradle group assignment is missing', () => {
      // Unlike `name`, `group` is always emitted by Initializr, so its
      // absence means the coordinates could not be verified.
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue('plugins { java }');

      const result = validateExtractedProject(gradleExtracted, 'com.example', 'demo');

      expectErrors(result, 'build.gradle.kts groupId missing');
    });
  });

  describe('Edge cases', () => {
    it('should fail for empty ZIP', () => {
      const emptyExtracted: ExtractedProject = {
        projectRoot: mockProjectRoot,
        extractDir: '/tmp/spring-boot-extract-abc',
        buildTool: 'maven',
        files: [],
      };

      const result = validateExtractedProject(emptyExtracted, 'com.example', 'demo');

      expectErrors(result, 'ZIP is empty');
    });
  });
});