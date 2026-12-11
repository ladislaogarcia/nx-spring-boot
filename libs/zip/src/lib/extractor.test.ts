import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { downloadZip, extractAndFlatten, cleanupTempDir } from './extractor';
import type { ExtractedProject } from './extractor';

// Mock fetch and fs
jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  mkdtempSync: jest.fn(),
  writeFileSync: jest.fn(),
  readdirSync: jest.fn(),
  existsSync: jest.fn(),
  rmSync: jest.fn(),
  readFileSync: jest.fn(),
}));

jest.mock('path', () => ({
  ...jest.requireActual('path'),
  join: jest.fn((...args: string[]) => args.join('/')),
  dirname: jest.fn((p: string) => p.split('/').slice(0, -1).join('/')),
  relative: jest.fn((from: string, to: string) => to.replace(from + '/', '')),
}));

jest.mock('os', () => ({
  ...jest.requireActual('os'),
  tmpdir: jest.fn(() => '/tmp'),
}));

// Hoisted mock so individual tests can control the archive entries (e.g. to
// simulate a zip-slip entry) and verify the guard rejects them.
const mockGetEntries = jest.fn(() => [] as Array<{ entryName: string }>);

jest.mock('adm-zip', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    extractAllTo: jest.fn(),
    getEntries: mockGetEntries,
  })),
}));

global.fetch = jest.fn();

interface MockDirEntry {
  name: string;
  isDirectory: () => boolean;
}

/**
 * `extractAndFlatten` makes three different kinds of `readdirSync` call: the
 * archive root as Dirents, the project root as plain names (for build-tool
 * detection), and a recursive Dirent walk. Modelling them separately keeps the
 * mock faithful and stops `getAllFiles` recursing forever.
 */
function mockReadDir(options: {
  rootEntries: MockDirEntry[];
  projectFiles: string[];
  leafEntries?: MockDirEntry[];
}): void {
  const leafEntries = options.leafEntries ?? [{ name: 'file.txt', isDirectory: () => false }];
  let direntCalls = 0;

  (fs.readdirSync as jest.Mock).mockImplementation(
    (_dir: string, opts?: { withFileTypes?: boolean }) => {
      if (!opts?.withFileTypes) {
        return options.projectFiles;
      }
      direntCalls += 1;
      return direntCalls === 1 ? options.rootEntries : leafEntries;
    }
  );
}

describe('ZIP Handler - Extractor', () => {
  const mockZipPath = '/tmp/spring-boot-xyz/project.zip';
  const mockTempDir = '/tmp/spring-boot-extract-abc';
  const mockProjectRoot = '/tmp/spring-boot-extract-abc/demo';

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetEntries.mockReturnValue([]);
    (fs.mkdtempSync as jest.Mock).mockImplementation((prefix: string) =>
      prefix.includes('extract') ? mockTempDir : '/tmp/spring-boot-xyz'
    );
  });

  describe('downloadZip', () => {
    it('should download and save ZIP to temp directory', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(100),
      });

      const result = await downloadZip('https://example.com/project.zip');

      expect(result).toBe(mockZipPath);
      expect(fs.mkdtempSync).toHaveBeenCalledWith(expect.stringContaining('spring-boot-'));
      expect(fs.writeFileSync).toHaveBeenCalledWith(mockZipPath, expect.any(Buffer));
    });

    it('should throw on HTTP error', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      });

      await expect(downloadZip('https://example.com/project.zip'))
        .rejects.toThrow('Failed to download ZIP: 404 Not Found');
    });

    it('should throw on network error', async () => {
      (fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      await expect(downloadZip('https://example.com/project.zip'))
        .rejects.toThrow('Network error');
    });
  });

  describe('extractAndFlatten', () => {
    it('should extract and flatten single root directory', async () => {
      mockReadDir({
        rootEntries: [{ name: 'demo', isDirectory: () => true }],
        projectFiles: ['pom.xml'],
        leafEntries: [{ name: 'pom.xml', isDirectory: () => false }],
      });
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => p.includes('pom.xml'));

      const result = await extractAndFlatten(mockZipPath);

      expect(result.projectRoot).toBe(mockProjectRoot);
      // The extraction dir is exposed so callers can clean the whole tree up,
      // even though flattening moves the project one level below it.
      expect(result.extractDir).toBe(mockTempDir);
      expect(result.buildTool).toBe('maven');
      expect(result.files).toBeDefined();
    });

    it('should detect gradle project', async () => {
      mockReadDir({
        rootEntries: [{ name: 'demo', isDirectory: () => true }],
        projectFiles: ['build.gradle'],
        leafEntries: [{ name: 'build.gradle', isDirectory: () => false }],
      });
      (fs.existsSync as jest.Mock).mockImplementation((p: string) => p.includes('build.gradle'));

      const result = await extractAndFlatten(mockZipPath);

      expect(result.buildTool).toBe('gradle');
    });

    it('should not flatten when multiple root directories', async () => {
      mockReadDir({
        rootEntries: [
          { name: 'project1', isDirectory: () => true },
          { name: 'project2', isDirectory: () => true },
        ],
        // The archive root itself is the project, so it holds a build file.
        projectFiles: ['pom.xml'],
      });
      (fs.existsSync as jest.Mock).mockReturnValue(false);

      const result = await extractAndFlatten(mockZipPath);

      expect(result.projectRoot).toBe(mockTempDir);
    });

    it('should not flatten when the root holds files alongside a directory', async () => {
      mockReadDir({
        rootEntries: [
          { name: 'pom.xml', isDirectory: () => false },
          { name: 'src', isDirectory: () => true },
        ],
        projectFiles: ['pom.xml'],
      });
      (fs.existsSync as jest.Mock).mockReturnValue(true);

      const result = await extractAndFlatten(mockZipPath);

      expect(result.projectRoot).toBe(mockTempDir);
    });

    it('should throw when no build file is recognised', async () => {
      mockReadDir({
        rootEntries: [{ name: 'demo', isDirectory: () => true }],
        projectFiles: ['README.md'],
      });

      await expect(extractAndFlatten(mockZipPath)).rejects.toThrow(
        'Unrecognised project ZIP at /tmp/spring-boot-extract-abc/demo',
      );
    });

    it('should reject a zip-slip entry before extracting', async () => {
      mockGetEntries.mockReturnValue([{ entryName: '../evil.txt' }]);

      await expect(extractAndFlatten(mockZipPath)).rejects.toThrow(
        'ZIP entry escapes the extraction directory: ../evil.txt',
      );
    });
  });

  describe('cleanupTempDir', () => {
    it('should remove directory when it exists', () => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);

      cleanupTempDir(mockTempDir);

      expect(fs.rmSync).toHaveBeenCalledWith(mockTempDir, { recursive: true, force: true });
    });

    it('should not throw when directory does not exist', () => {
      (fs.existsSync as jest.Mock).mockReturnValue(false);

      expect(() => cleanupTempDir(mockTempDir)).not.toThrow();
      expect(fs.rmSync).not.toHaveBeenCalled();
    });
  });
});