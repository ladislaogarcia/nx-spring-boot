/** A target that runs a command directly via the nx:run-commands executor. */
export interface CommandTargetConfig {
  executor: 'nx:run-commands';
  options: {
    command: string;
  };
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

function isWindows(): boolean {
  return process.platform === 'win32';
}

function mavenWrapper(): string {
  return isWindows() ? 'mvnw.cmd' : './mvnw';
}

function gradleWrapper(): string {
  return isWindows() ? 'gradlew.bat' : './gradlew';
}

/**
 * Wraps a command so it executes in the given working directory, using a
 * platform-native shell change-directory so it works on Windows (cmd.exe),
 * Linux and macOS (bash/sh) alike.
 *
 * Nx already shells out through `cmd /c "..."` on Windows, so we must not
 * nest another `cmd /c` or quote the directory path — both break cmd.exe's
 * argument parsing. On Windows, `.cmd`/`.bat` wrapper scripts invoked after
 * `&&` also need `call`, otherwise cmd.exe fails to find them.
 */
function wrapCommand(command: string, cwd?: string): string {
  if (!cwd) return command;
  if (isWindows()) {
    return `cd /d ${cwd} && call ${command}`;
  }
  return `cd "${cwd}" && ${command}`;
}

export function getTargetsForBuildTool(
  buildTool: 'maven' | 'gradle',
  cwd?: string,
): TargetsMap {
  if (buildTool === 'maven') {
    const mvn = mavenWrapper();
    return {
      run: { executor: 'nx:run-commands', options: { command: wrapCommand(`${mvn} spring-boot:run`, cwd) }, cache: false },
      serve: { dependsOn: ['run'], cache: false },
      start: { executor: 'nx:run-commands', options: { command: wrapCommand(`${mvn} spring-boot:start`, cwd) }, cache: false },
      stop: { executor: 'nx:run-commands', options: { command: wrapCommand(`${mvn} spring-boot:stop`, cwd) }, cache: false },
      build: { executor: 'nx:run-commands', options: { command: wrapCommand(`${mvn} package`, cwd) }, cache: true },
      test: { executor: 'nx:run-commands', options: { command: wrapCommand(`${mvn} test`, cwd) }, cache: true },
      clean: { executor: 'nx:run-commands', options: { command: wrapCommand(`${mvn} clean`, cwd) }, cache: false },
      'install-dependencies': { executor: 'nx:run-commands', options: { command: wrapCommand(`${mvn} install`, cwd) }, cache: false },
    };
  }

  const gradle = gradleWrapper();
  return {
    run: { executor: 'nx:run-commands', options: { command: wrapCommand(`${gradle} bootRun`, cwd) }, cache: false },
    serve: { dependsOn: ['run'], cache: false },
    build: { executor: 'nx:run-commands', options: { command: wrapCommand(`${gradle} build`, cwd) }, cache: true },
    test: { executor: 'nx:run-commands', options: { command: wrapCommand(`${gradle} test`, cwd) }, cache: true },
    clean: { executor: 'nx:run-commands', options: { command: wrapCommand(`${gradle} clean`, cwd) }, cache: false },
  };
}