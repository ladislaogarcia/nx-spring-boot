import { findDefaultOption } from '@libs/initializr';
import type { Prompter } from './interfaces';

/**
 * Encuentra la opción marcada como `default`, fallback a `fallbackId` si se
 * proporciona. Devuelve `undefined` para una lista vacía.
 */
function findDefaultOption<T extends { id: string; default?: boolean }>(
  options: readonly T[],
  fallbackId?: string,
): T | undefined {
  return options.find((o) => o.default) ?? options.find((o) => o.id === fallbackId);
}

/**
 * `inquirer` v14 ships ESM only, so it is loaded lazily on first prompt
 * instead of at import time: non-interactive runs never pay for it, and
 * tests that inject a fake {@link Prompter} never parse it (Jest cannot
 * transform ESM inside `node_modules`).
 */
type InquirerModule = typeof import('inquirer');
let inquirerPromise: Promise<InquirerModule> | null = null;

function loadInquirer(): Promise<InquirerModule> {
  inquirerPromise ??= import('inquirer');
  return inquirerPromise;
}

/**
 * Reads a prompt answer by question name and narrows it without an unchecked
 * cast: `inquirer` returns an untyped record, so the answer shape is
 * verified at runtime and a mismatch fails with an explicit message instead
 * of leaking an `undefined`/`object` into the generator flow.
 */
function stringAnswer(answers: Record<string, unknown>, name: string): string {
  const value = answers[name];
  if (typeof value !== 'string') {
    throw new Error(`Expected a text answer for prompt "${name}", got ${typeof value}`);
  }
  return value;
}

/** Same narrowing as {@link stringAnswer}, for checkbox answers. */
function stringArrayAnswer(answers: Record<string, unknown>, name: string): string[] {
  const value = answers[name];
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
    throw new Error(`Expected a list answer for prompt "${name}"`);
  }
  return value;
}

/**
 * Default {@link Prompter} backed by `inquirer`.
 *
 * Question `name`s are part of the contract: they match the original
 * one-function-per-prompt implementation, so recorded or scripted prompt
 * sequences keyed by name keep working.
 */
export const inquirerPrompter: Prompter = {
  async select(name, message, options, opts) {
    if (options.length === 0) {
      throw new Error(`Spring Initializr returned no options for "${message}"`);
    }
    const defaultOption =
      findDefaultOption(options, opts?.fallbackId) ??
      (() => {
        throw new Error(`Spring Initializr returned no options for "${message}"`);
      })();
    const inquirer = (await loadInquirer()).default;
    const answers: Record<string, unknown> = await inquirer.prompt([
      {
        type: 'select',
        name,
        message,
        choices: options.map((o) => ({ name: o.name, value: o.id })),
        default: defaultOption.id,
        pageSize: opts?.pageSize ?? 15,
      },
    ]);
    const answer = stringAnswer(answers, name);
    const found = options.find((o) => o.id === answer);
    if (!found) {
      throw new Error(`Unexpected ${message} selection: ${answer}`);
    }
    return found;
  },

  async input(name, message, opts) {
    const inquirer = (await loadInquirer()).default;
    const answers: Record<string, unknown> = await inquirer.prompt([
      {
        type: 'input',
        name,
        message,
        default: opts?.defaultValue,
        validate: opts?.validate,
      },
    ]);
    return stringAnswer(answers, name);
  },

  async checkbox(name, message, choices, opts) {
    const inquirer = (await loadInquirer()).default;
    const answers: Record<string, unknown> = await inquirer.prompt([
      {
        type: 'checkbox',
        name,
        message,
        choices: [...choices],
        pageSize: opts?.pageSize ?? 20,
        validate: (input: string[]) => input.length > 0 || 'Select at least one dependency',
      },
    ]);
    return stringArrayAnswer(answers, name);
  },
};
