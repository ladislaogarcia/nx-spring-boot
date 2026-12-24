import { readFileSync } from 'fs';
import { join } from 'path';
import Ajv = require('ajv');

interface GeneratorSchema {
  type: string;
  required: string[];
  properties: Record<string, { type: string | string[]; items?: { type: string } }>;
  additionalProperties: boolean;
}

const schema = JSON.parse(
  readFileSync(join(__dirname, '..', 'schema.json'), 'utf8'),
) as GeneratorSchema & { $schema?: string };

// Ajv 6 only knows the draft-07 meta-schema, while this file declares the
// 2020-12 URI. The keywords used are draft-07 compatible, so compile the
// same object without the header instead of weakening the assertions.
const draftSchema = JSON.parse(JSON.stringify(schema)) as GeneratorSchema & {
  $schema?: string;
};
delete draftSchema.$schema;

function createValidator() {
  const ajv = new Ajv({ allErrors: true });
  return ajv.compile(draftSchema);
}

describe('project generator schema', () => {
  it('accepts a minimal payload and numeric versions', () => {
    const validate = createValidator();

    expect(validate({ name: 'apps/demo', bootVersion: 3.2, javaVersion: 21 })).toBe(true);
  });

  it('rejects a payload without name', () => {
    const validate = createValidator();

    expect(validate({ groupId: 'com.acme' })).toBe(false);
    expect(validate.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          keyword: 'required',
          params: { missingProperty: 'name' },
        }),
      ]),
    );
  });

  it('rejects additional properties', () => {
    const validate = createValidator();

    expect(validate({ name: 'apps/demo', unexpected: true })).toBe(false);
    expect(validate.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ keyword: 'additionalProperties' })]),
    );
  });

  it('accepts optional packageName and an empty dependencies array', () => {
    const validate = createValidator();

    expect(
      validate({ name: 'apps/demo', packageName: 'com.acme.app', dependencies: ['web'] }),
    ).toBe(true);
    expect(validate({ name: 'apps/demo', dependencies: [] })).toBe(true);
  });

  it('rejects wrong types for string fields and dependency items', () => {
    const validate = createValidator();

    expect(validate({ name: 42 })).toBe(false);
    expect(validate({ name: 'apps/demo', groupId: 3 })).toBe(false);
    expect(validate({ name: 'apps/demo', dependencies: 'web' })).toBe(false);
    expect(validate({ name: 'apps/demo', dependencies: [1] })).toBe(false);
  });
});