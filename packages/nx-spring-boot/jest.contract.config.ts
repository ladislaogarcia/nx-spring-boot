import type { JestConfigWithTsJest } from 'ts-jest';

/**
 * Contract test suite: verifies the built `dist` artifacts and package
 * metadata. Requires `build` and `declaration` to have run first; the
 * `contract` target in `project.json` declares that dependency so a plain
 * `nx run-many -t test` stays independent of build artifacts.
 */
const config: JestConfigWithTsJest = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  testMatch: ['**/tests/contract/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
};

export default config;
