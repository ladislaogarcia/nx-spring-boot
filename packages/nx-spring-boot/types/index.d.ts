import type { Tree } from '@nx/devkit';

export interface ProjectGeneratorSchema {
  name: string;
  projectType?: string;
  buildTool?: string;
  language?: string;
  bootVersion?: string | number;
  groupId?: string;
  artifactId?: string;
  packaging?: string;
  propertiesFormat?: string;
  javaVersion?: string | number;
  dependencies?: string[];
  packageName?: string;
}

export declare function projectGenerator(
  tree: Tree,
  options: ProjectGeneratorSchema,
): Promise<void>;

export default projectGenerator;