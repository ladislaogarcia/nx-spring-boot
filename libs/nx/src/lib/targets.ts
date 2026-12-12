/** A target that runs a command directly. */
export interface CommandTargetConfig {
  command: string;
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
export type TargetConfig = CommandTargetConfig | DependsOnTargetConfig;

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
      run: { command: './mvnw spring-boot:run', cache: false },
      serve: { dependsOn: ['run'], cache: false },
      start: { command: './mvnw spring-boot:start', cache: false },
      stop: { command: './mvnw spring-boot:stop', cache: false },
      build: { command: './mvnw package', cache: true },
      test: { command: './mvnw test', cache: true },
      clean: { command: './mvnw clean', cache: false },
      'install-dependencies': { command: './mvnw install', cache: false },
    };
  }

  return {
    run: { command: './gradlew bootRun', cache: false },
    serve: { dependsOn: ['run'], cache: false },
    build: { command: './gradlew build', cache: true },
    test: { command: './gradlew test', cache: true },
    clean: { command: './gradlew clean', cache: false },
  };
}