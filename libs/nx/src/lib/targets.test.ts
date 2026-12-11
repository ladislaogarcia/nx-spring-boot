import { getTargetsForBuildTool } from './targets';
import type { TargetConfig } from './targets';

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

      it('run should use spring-boot:run', () => {
        expect(targets.run).toEqual({ command: './mvnw spring-boot:run', cache: false });
      });

      it('serve should depend on run', () => {
        expect(targets.serve).toEqual({ dependsOn: ['run'], cache: false });
      });

      it('start should use spring-boot:start', () => {
        expect(targets.start).toEqual({ command: './mvnw spring-boot:start', cache: false });
      });

      it('stop should use spring-boot:stop', () => {
        expect(targets.stop).toEqual({ command: './mvnw spring-boot:stop', cache: false });
      });

      it('build should use package', () => {
        expect(targets.build).toEqual({ command: './mvnw package', cache: true });
      });

      it('test should use test', () => {
        expect(targets.test).toEqual({ command: './mvnw test', cache: true });
      });

      it('clean should use clean', () => {
        expect(targets.clean).toEqual({ command: './mvnw clean', cache: false });
      });

      it('install-dependencies should use install', () => {
        expect(targets['install-dependencies']).toEqual({ command: './mvnw install', cache: false });
      });
    });

    describe('Gradle targets', () => {
      const targets = getTargetsForBuildTool('gradle');

      it('run should use bootRun', () => {
        expect(targets.run).toEqual({ command: './gradlew bootRun', cache: false });
      });

      it('serve should depend on run', () => {
        expect(targets.serve).toEqual({ dependsOn: ['run'], cache: false });
      });

      it('build should use build', () => {
        expect(targets.build).toEqual({ command: './gradlew build', cache: true });
      });

      it('test should use test', () => {
        expect(targets.test).toEqual({ command: './gradlew test', cache: true });
      });

      it('clean should use clean', () => {
        expect(targets.clean).toEqual({ command: './gradlew clean', cache: false });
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
        expect(gradleTargets.serve).toHaveProperty('dependsOn');
        expect(gradleTargets.serve).not.toHaveProperty('command');
      });

      it('all command-based targets should have command string', () => {
        Object.values(mavenTargets).forEach((target: TargetConfig) => {
          if ('command' in target) {
            expect(target.command).toContain('./mvnw');
          } else {
            expect(target).toHaveProperty('dependsOn');
          }
        });
        Object.values(gradleTargets).forEach((target: TargetConfig) => {
          if ('command' in target) {
            expect(target.command).toContain('./gradlew');
          } else {
            expect(target).toHaveProperty('dependsOn');
          }
        });
      });
    });
  });
});