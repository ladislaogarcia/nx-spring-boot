/**
 * A target that runs a Maven or Gradle command via a dedicated Nx executor
 * (@nx/maven:maven or @nx/gradle:gradle). Nx executes the executor in the
 * project's root directory by default, so no manual `cd` wrapping is needed.
 *
 * @nx/maven and @nx/gradle are NOT declared as dependencies of this plugin.
 * They are optional Nx plugins that the workspace user installs separately
 * (e.g. `nx add @nx/maven` and `nx add @nx/gradle`). The executors are
 * referenced by name string in `getTargetsForBuildTool`, so no import is
 * needed here.
 */
export interface ExecutorTargetConfig {
  executor: string;
  options: Record<string, unknown>;
  cache: boolean;
}

/** A target that only wires onto another target of the same project. */
export interface DependsOnTargetConfig {
  dependsOn: string[];
  cache: boolean;
}

/**
 * A project target is always exactly one of the two shapes: the old
 * `{ command?: string; dependsOn?: string[] }` allowed a target with neither
 * or with both, which Nx would reject or misinterpret downstream.
 */
export type TargetConfig = ExecutorTargetConfig | DependsOnTargetConfig;

/**
 * The named targets every generated project carries, plus a string index
 * signature so the map can be assigned directly to Nx's
 * `ProjectConfiguration['targets']` (`{ [targetName: string]: TargetConfiguration }`).
 */
export type TargetsMap = {
  run: TargetConfig;
  serve: TargetConfig;
  build: TargetConfig;
  test: TargetConfig;
  clean: TargetConfig;
  start?: TargetConfig;
  stop?: TargetConfig;
  'install-dependencies'?: TargetConfig;
} & Record<string, TargetConfig>;

export function getTargetsForBuildTool(buildTool: 'maven' | 'gradle'): TargetsMap {
  if (buildTool === 'maven') {
    return {
      run: { executor: '@nx/maven:maven', options: { goals: ['spring-boot:run'] }, cache: false },
      serve: { dependsOn: ['run'], cache: false },
      start: { executor: '@nx/maven:maven', options: { goals: ['spring-boot:start'] }, cache: false },
      stop: { executor: '@nx/maven:maven', options: { goals: ['spring-boot:stop'] }, cache: false },
      build: { executor: '@nx/maven:maven', options: { phase: 'package' }, cache: true },
      test: { executor: '@nx/maven:maven', options: { phase: 'test' }, cache: true },
      clean: { executor: '@nx/maven:maven', options: { phase: 'clean' }, cache: false },
      'install-dependencies': { executor: '@nx/maven:maven', options: { phase: 'install' }, cache: false },
    };
  }

  return {
    run: { executor: '@nx/gradle:gradle', options: { tasks: ['bootRun'] }, cache: false },
    serve: { dependsOn: ['run'], cache: false },
    build: { executor: '@nx/gradle:gradle', options: { tasks: ['build'] }, cache: true },
    test: { executor: '@nx/gradle:gradle', options: { tasks: ['test'] }, cache: true },
    clean: { executor: '@nx/gradle:gradle', options: { tasks: ['clean'] }, cache: false },
  };
}
