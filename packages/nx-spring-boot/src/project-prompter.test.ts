import type { InitializrMetadata } from '@libs/initializr';
import type { CheckboxChoice, Prompter } from './interfaces';
import { promptForSelectionRequest } from './project-prompter';

const metadata: InitializrMetadata = {
  types: [
    { id: 'maven-project', name: 'Maven Project', build: 'maven', dialect: 'java', default: true },
    { id: 'gradle-project-kotlin', name: 'Gradle Kotlin', build: 'gradle', dialect: 'kotlin' },
  ],
  buildTools: [{ id: 'maven-build', name: 'Maven', default: true }],
  languages: [{ id: 'java', name: 'Java', default: true }],
  packagings: [
    { id: 'jar', name: 'Jar', default: true },
    { id: 'war', name: 'War' },
  ],
  bootVersions: [
    { id: '3.3.0', name: '3.3.0' },
    { id: '3.2.0', name: '3.2.0', default: true },
  ],
  javaVersions: [
    { id: '21', name: '21' },
    { id: '17', name: '17', default: true },
  ],
  propertiesFormats: [
    { id: 'yaml', name: 'YAML' },
    { id: 'properties', name: 'Properties', default: true },
  ],
  dependencies: [
    {
      name: 'Web',
      dependencies: [
        { id: 'web', name: 'Spring Web' },
        { id: 'security', name: 'Spring Security' },
      ],
    },
    { name: 'SQL', dependencies: [{ id: 'data-jpa', name: 'Data JPA' }] },
  ],
};

interface PromptCall {
  name: string;
  kind: 'select' | 'input' | 'checkbox';
  message: string;
  choices?: readonly CheckboxChoice[];
  options?: { defaultValue?: string; fallbackId?: string; pageSize?: number; validate?: (value: string) => boolean | string };
}

function createFakePrompter(
  answers: {
    select?: Record<string, string>;
    input?: Record<string, string>;
    checkbox?: string[];
  },
) {
  const calls: PromptCall[] = [];
  const prompter: Prompter = {
    async select(name, message, options, opts) {
      calls.push({ name, kind: 'select', message, options: opts });
      const id = answers.select?.[name] ?? options.find((option) => option.default)?.id ?? options[0].id;
      const option = options.find((candidate) => candidate.id === id);
      if (!option) throw new Error(`Unknown option id: ${id}`);
      return option;
    },
    async input(name, message, opts) {
      calls.push({ name, kind: 'input', message, options: opts });
      return answers.input?.[name] ?? opts?.defaultValue ?? '';
    },
    async checkbox(name, message, choices, opts) {
      calls.push({ name, kind: 'checkbox', message, choices, options: opts });
      return answers.checkbox ?? [];
    },
  };
  return { prompter, calls };
}

function findCall(calls: PromptCall[], name: string): PromptCall {
  const call = calls.find((candidate) => candidate.name === name);
  if (!call) throw new Error(`Prompt "${name}" was not asked`);
  return call;
}

function findInputValidator(
  calls: PromptCall[],
  name: string,
): (value: string) => boolean | string {
  const validate = findCall(calls, name).options?.validate;
  if (!validate) throw new Error(`Prompt "${name}" has no validator`);
  return validate;
}

describe('promptForSelectionRequest', () => {
  it('asks the fixed questions in order and builds the request', async () => {
    const { prompter, calls } = createFakePrompter({
      select: {
        projectType: 'gradle-project-kotlin',
        bootVersion: '3.2.0',
        packaging: 'war',
        propertiesFormat: 'yaml',
        javaVersion: '21',
      },
      input: { groupId: 'com.acme', artifactId: 'orders-api', packageName: 'acme.orders' },
      checkbox: ['web', 'data-jpa'],
    });

    const result = await promptForSelectionRequest(
      metadata,
      { path: 'apps/demo', name: 'demo' },
      prompter,
    );

    expect(calls.map((call) => call.name)).toEqual([
      'projectType',
      'bootVersion',
      'packaging',
      'propertiesFormat',
      'javaVersion',
      'dependencies',
      'groupId',
      'artifactId',
      'packageName',
    ]);
    expect(calls.map((call) => call.kind)).toEqual([
      'select',
      'select',
      'select',
      'select',
      'select',
      'checkbox',
      'input',
      'input',
      'input',
    ]);
    expect(result).toEqual({
      projectPath: 'apps/demo',
      projectType: 'gradle-project-kotlin',
      buildTool: 'gradle-build',
      language: 'kotlin',
      bootVersion: '3.2.0',
      packaging: 'war',
      propertiesFormat: 'yaml',
      javaVersion: '21',
      dependencies: ['web', 'data-jpa'],
      groupId: 'com.acme',
      artifactId: 'orders-api',
      packageName: 'acme.orders',
    });
  });

  it('flattens dependencies with their group name and selects only the given ids', async () => {
    const { prompter, calls } = createFakePrompter({
      checkbox: ['security'],
    });

    const result = await promptForSelectionRequest(
      metadata,
      { path: 'apps/demo', name: 'demo' },
      prompter,
    );

    const dependencyCall = findCall(calls, 'dependencies');
    expect(dependencyCall.kind).toBe('checkbox');
    expect(dependencyCall.choices).toEqual([
      { name: 'Spring Web (Web)', value: 'web', short: 'web' },
      { name: 'Spring Security (Web)', value: 'security', short: 'security' },
      { name: 'Data JPA (SQL)', value: 'data-jpa', short: 'data-jpa' },
    ]);
    expect(result.dependencies).toEqual(['security']);
  });

  it('uses the documented defaults and falls back to the derived package name', async () => {
    const { prompter, calls } = createFakePrompter({
      input: {
        groupId: 'com.example',
        artifactId: 'orders-api',
        packageName: '',
      },
    });

    const result = await promptForSelectionRequest(
      metadata,
      { path: 'apps/my-app', name: 'my-app' },
      prompter,
    );

    const projectType = findCall(calls, 'projectType');
    const packaging = findCall(calls, 'packaging');
    const propertiesFormat = findCall(calls, 'propertiesFormat');
    const javaVersion = findCall(calls, 'javaVersion');
    expect(projectType.options?.fallbackId).toBe('maven-project');
    expect(packaging.options?.fallbackId).toBe('jar');
    expect(propertiesFormat.options?.fallbackId).toBe('properties');
    expect(javaVersion.options?.fallbackId).toBe('17');

    expect(result).toEqual({
      projectPath: 'apps/my-app',
      projectType: 'maven-project',
      buildTool: 'maven-build',
      language: 'java',
      bootVersion: '3.2.0',
      packaging: 'jar',
      propertiesFormat: 'properties',
      javaVersion: '17',
      dependencies: [],
      groupId: 'com.example',
      artifactId: 'orders-api',
      packageName: 'com.example.ordersapi',
    });
  });

  it('derives the artifactId and packageName defaults from the identity and answers', async () => {
    const { prompter, calls } = createFakePrompter({
      input: { groupId: 'com.acme' },
    });

    const result = await promptForSelectionRequest(
      metadata,
      { path: 'apps/my-app', name: 'my-app' },
      prompter,
    );

    const groupIdCall = findCall(calls, 'groupId');
    const artifactIdCall = findCall(calls, 'artifactId');
    const packageNameCall = findCall(calls, 'packageName');
    expect(groupIdCall.options?.defaultValue).toBe('com.example');
    expect(artifactIdCall.options?.defaultValue).toBe('my-app');
    expect(packageNameCall.options?.defaultValue).toBe('com.acme.myapp');

    expect(result.groupId).toBe('com.acme');
    expect(result.artifactId).toBe('my-app');
    expect(result.packageName).toBe('com.acme.myapp');
  });

  it('validates groupId, artifactId and packageName through the prompt options', async () => {
    const { prompter, calls } = createFakePrompter({});

    await promptForSelectionRequest(metadata, { path: 'apps/demo', name: 'demo' }, prompter);

    const groupIdValidation = findInputValidator(calls, 'groupId');
    const artifactIdValidation = findInputValidator(calls, 'artifactId');
    const packageNameValidation = findInputValidator(calls, 'packageName');

    expect(groupIdValidation('not valid')).toEqual(expect.any(String));
    expect(groupIdValidation('com.acme')).toBe(true);
    expect(artifactIdValidation('MyApp')).toEqual(expect.any(String));
    expect(artifactIdValidation('my-app')).toBe(true);
    expect(packageNameValidation('com.class')).toEqual(expect.any(String));
    expect(packageNameValidation('com.acme.orders')).toBe(true);
  });
});