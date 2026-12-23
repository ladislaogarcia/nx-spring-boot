import { getTargetsForBuildTool } from './targets';
import type { TargetConfig } from './targets';

function expectedWrapper(buildTool: 'maven' | 'gradle'): string {
  const isWin = process.platform === 'win32';
  if (buildTool === 'maven') {
    return isWin ? 'mvnw.cmd' : './mvnw';
  }
  return isWin ? 'gradlew.bat' : './gradlew';
}

function expectedCommand(wrapper: string, subcommand: string, cwd?: string): string {
  const base = `${wrapper} ${subcommand}`;
  if (!cwd) return base;
  if (process.platform === 'win32') {
    return `cd /d ${cwd} && call ${base}`;
  }
  return `cd "${cwd}" && ${base}`;
}

describe('Nx Target Generator', () => {
  describe('getTargetsForBuildTool', () => {
    it('should return Maven targets with correct structure', () => {
      const targets = getTargetsForBuildTool('maven');

      expect(targets).toHaveProperty('run');
      expect(targets).toHaveProperty('serve');
      expect(targets).toHaveProperty('start');
      expect(targets).toHaveProperty('stop');
      expect(targets).toHaveProperty('build');
      expect(targets).toHaveProperty('test');
      expect(targets).toHaveProperty('clean');
      expect(targets).toHaveProperty('install-dependencies');
    });

    it('should return Gradle targets with correct structure', () => {
      const targets = getTargetsForBuildTool('gradle');

      expect(targets).toHaveProperty('run');
      expect(targets).toHaveProperty('serve');
      expect(targets).toHaveProperty('build');
      expect(targets).toHaveProperty('test');
      expect(targets).toHaveProperty('clean');
      expect(targets).not.toHaveProperty('start');
      expect(targets).not.toHaveProperty('stop');
      expect(targets).not.toHaveProperty('install-dependencies');
    });

    describe('Maven targets', () => {
      const targets = getTargetsForBuildTool('maven');
      const mvn = expectedWrapper('maven');

      it('run should use spring-boot:run via nx:run-commands', () => {
        expect(targets.run).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(mvn, 'spring-boot:run') },
          cache: false,
        });
      });

      it('serve should depend on run', () => {
        expect(targets.serve).toEqual({ dependsOn: ['run'], cache: false });
      });

      it('start should use spring-boot:start via nx:run-commands', () => {
        expect(targets.start).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(mvn, 'spring-boot:start') },
          cache: false,
        });
      });

      it('stop should use spring-boot:stop via nx:run-commands', () => {
        expect(targets.stop).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(mvn, 'spring-boot:stop') },
          cache: false,
        });
      });

      it('build should use package via nx:run-commands', () => {
        expect(targets.build).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(mvn, 'package') },
          cache: true,
        });
      });

      it('test should use test via nx:run-commands', () => {
        expect(targets.test).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(mvn, 'test') },
          cache: true,
        });
      });

      it('clean should use clean via nx:run-commands', () => {
        expect(targets.clean).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(mvn, 'clean') },
          cache: false,
        });
      });

      it('install-dependencies should use install via nx:run-commands', () => {
        expect(targets['install-dependencies']).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(mvn, 'install') },
          cache: false,
        });
      });
    });

    describe('Gradle targets', () => {
      const targets = getTargetsForBuildTool('gradle');
      const gradle = expectedWrapper('gradle');

      it('run should use bootRun via nx:run-commands', () => {
        expect(targets.run).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(gradle, 'bootRun') },
          cache: false,
        });
      });

      it('serve should depend on run', () => {
        expect(targets.serve).toEqual({ dependsOn: ['run'], cache: false });
      });

      it('build should use build via nx:run-commands', () => {
        expect(targets.build).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(gradle, 'build') },
          cache: true,
        });
      });

      it('test should use test via nx:run-commands', () => {
        expect(targets.test).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(gradle, 'test') },
          cache: true,
        });
      });

      it('clean should use clean via nx:run-commands', () => {
        expect(targets.clean).toEqual({
          executor: 'nx:run-commands',
          options: { command: expectedCommand(gradle, 'clean') },
          cache: false,
        });
      });

      it('should not have start', () => {
        expect(targets).not.toHaveProperty('start');
      });

      it('should not have stop', () => {
        expect(targets).not.toHaveProperty('stop');
      });

      it('should not have install-dependencies', () => {
        expect(targets).not.toHaveProperty('install-dependencies');
      });
    });

    describe('Common properties', () => {
      const mavenTargets = getTargetsForBuildTool('maven');
      const gradleTargets = getTargetsForBuildTool('gradle');

      it('all targets should have cache property', () => {
        Object.values({ ...mavenTargets, ...gradleTargets }).forEach((target: TargetConfig) => {
          expect(target).toHaveProperty('cache');
          expect(typeof target.cache).toBe('boolean');
        });
      });

      it('serve should have dependsOn but no command', () => {
        expect(mavenTargets.serve).toHaveProperty('dependsOn');
        expect(mavenTargets.serve).not.toHaveProperty('command');
        expect(mavenTargets.serve).not.toHaveProperty('executor');
        expect(gradleTargets.serve).toHaveProperty('dependsOn');
        expect(gradleTargets.serve).not.toHaveProperty('command');
        expect(gradleTargets.serve).not.toHaveProperty('executor');
      });

      it('all command-based targets should use nx:run-commands executor', () => {
        Object.values(mavenTargets).forEach((target: TargetConfig) => {
          if ('executor' in target) {
            expect(target.executor).toBe('nx:run-commands');
            expect(target.options.command).toContain('mvnw');
          } else {
            expect(target).toHaveProperty('dependsOn');
          }
        });
        Object.values(gradleTargets).forEach((target: TargetConfig) => {
          if ('executor' in target) {
            expect(target.executor).toBe('nx:run-commands');
            expect(target.options.command).toContain('gradlew');
          } else {
            expect(target).toHaveProperty('dependsOn');
          }
        });
      });

      it('should wrap command with cd when cwd is provided (Maven)', () => {
        const targets = getTargetsForBuildTool('maven', 'apps/demo-app');
        Object.values(targets).forEach((target: TargetConfig) => {
          if ('executor' in target) {
            expect(target.options.command).toContain('apps/demo-app');
          } else {
            expect(target).toHaveProperty('dependsOn');
          }
        });
      });

      it('should wrap command with cd when cwd is provided (Gradle)', () => {
        const targets = getTargetsForBuildTool('gradle', 'apps/demo-app');
        Object.values(targets).forEach((target: TargetConfig) => {
          if ('executor' in target) {
            expect(target.options.command).toContain('apps/demo-app');
          } else {
            expect(target).toHaveProperty('dependsOn');
          }
        });
      });

      it('should not wrap command when cwd is not provided', () => {
        const targets = getTargetsForBuildTool('maven');
        Object.values(targets).forEach((target: TargetConfig) => {
          if ('executor' in target) {
            expect(target.options.command).not.toContain('cd ');
          } else {
            expect(target).toHaveProperty('dependsOn');
          }
        });
      });
    });
  });
});
