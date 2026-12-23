import type {
  InitializrMetadata,
  ResolvedSelections,
  ResolveSelectionsOptions,
} from '@libs/initializr';
import type { ExtractedProject, ValidationResult } from '@libs/zip';

/**
 * Ports of the `project` generator: the minimal surfaces it depends on.
 *
 * Production adapters (in `generator.ts` / `inquirer-prompter.ts`) wrap the
 * `@libs/*` helpers and `inquirer`; tests substitute typed fakes through
 * `createProjectGenerator` instead of mocking modules.
 */

export interface InitializrGateway {
  fetchMetadata(): Promise<InitializrMetadata>;
  resolve(metadata: InitializrMetadata, request: ResolveSelectionsOptions): ResolvedSelections;
  zipUrl(selections: ResolvedSelections): string;
}

export interface ArchiveGateway {
  download(url: string): Promise<string>;
  extractAndFlatten(zipPath: string): Promise<ExtractedProject>;
  validate(extracted: ExtractedProject, groupId: string, artifactId: string): ValidationResult;
  cleanup(dir: string): void;
}

export interface SelectPromptOptions {
  fallbackId?: string;
  pageSize?: number;
}

export interface InputPromptOptions {
  defaultValue?: string;
  validate?: (value: string) => boolean | string;
}

export interface CheckboxChoice {
  readonly name: string;
  readonly value: string;
  readonly short?: string;
}

export interface Prompter {
  select<T extends { id: string; name: string; default?: boolean }>(
    name: string,
    message: string,
    options: readonly T[],
    opts?: SelectPromptOptions,
  ): Promise<T>;
  input(name: string, message: string, opts?: InputPromptOptions): Promise<string>;
  checkbox(
    name: string,
    message: string,
    choices: readonly CheckboxChoice[],
    opts?: { pageSize?: number },
  ): Promise<string[]>;
}

export interface GeneratorDependencies {
  initializr: InitializrGateway;
  archive: ArchiveGateway;
  prompter: Prompter;
}

export interface ProjectIdentity {
  path: string;
  name: string;
}
