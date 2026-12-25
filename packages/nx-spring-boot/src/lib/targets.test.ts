import { getTargetsForBuildTool } from './targets';
import type { TargetConfig, TargetsMap } from './targets';

function isExecutorConfig(
  target: TargetConfig,
): target is Extract<TargetConfig, { executor: string }> {
  return 'executor' in target;
}

function isDependsOnConfig(
  target: TargetConfig,
): target is Extract<TargetConfig, { dependsOn: string[] }> {
  return 'dependsOn' in target;
}

describe('getTargetsForBuildTool', () => {
  it('returns the full Maven target map', () => {
    expect(getTargetsForBuildTool('maven')).toEqual({
      run: { executor: '@nx/maven:maven', options: { goals: ['spring-boot:run'] }, cache: false },
      serve: { dependsOn: ['run'], cache: false },
      start: { executor: '@nx/maven:maven', options: { goals: ['spring-boot:start'] }, cache: false },
      stop: { executor: '@nx/maven:maven', options: { goals: ['spring-boot:stop'] }, cache: false },
      build: { executor: '@nx/maven:maven', options: { phase: 'package' }, cache: true },
      test: { executor: '@nx/maven:maven', options: { phase: 'test' }, cache: true },
      clean: { executor: '@nx/maven:maven', options: { phase: 'clean' }, cache: false },
      'install-dependencies': {
        executor: '@nx/maven:maven',
        options: { phase: 'install' },
        cache: false,
      },
    });
  });

  it('returns the Gradle map without Maven-only targets', () => {
    const gradle = getTargetsForBuildTool('gradle');

    expect(gradle).toEqual({
      run: { executor: '@nx/gradle:gradle', options: { taskName: 'bootRun' }, cache: false },
      serve: { dependsOn: ['run'], cache: false },
      build: { executor: '@nx/gradle:gradle', options: { taskName: 'build' }, cache: true },
      test: { executor: '@nx/gradle:gradle', options: { taskName: 'test' }, cache: true },
      clean: { executor: '@nx/gradle:gradle', options: { taskName: 'clean' }, cache: false },
    });
    expect(gradle).not.toHaveProperty('start');
    expect(gradle).not.toHaveProperty('stop');
    expect(gradle).not.toHaveProperty('install-dependencies');
  });

  it('uses exactly one target shape per target', () => {
    const maps: TargetsMap[] = [
      getTargetsForBuildTool('maven'),
      getTargetsForBuildTool('gradle'),
    ];

    for (const map of maps) {
      for (const [name, target] of Object.entries(map)) {
        const hasExecutor = isExecutorConfig(target);
        const hasDependsOn = isDependsOnConfig(target);

        expect({ name, shape: hasExecutor === hasDependsOn ? 'invalid' : 'valid' }).toEqual({
          name,
          shape: 'valid',
        });
        expect(target.cache).toBeDefined();
        if (hasExecutor) {
          expect(typeof target.executor).toBe('string');
          expect(target.options).toBeDefined();
        }
        if (hasDependsOn) {
          expect(Array.isArray(target.dependsOn)).toBe(true);
          expect(target.dependsOn.length).toBeGreaterThan(0);
        }
      }
    }
  });
});
