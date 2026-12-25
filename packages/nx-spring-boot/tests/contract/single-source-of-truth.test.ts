import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '../..'); // packages/nx-spring-boot
const DIST = join(__dirname, '../../../../', 'dist'); // workspace root dist

/**
 * Guard tests for the single-source-of-truth contract:
 *
 * 1. `packages/nx-spring-boot/schema.json` is the only schema; the built
 *    `dist/schema.json` must be a byte-for-byte copy.
 * 2. Every named export in `src/index.ts` must have a corresponding
 *    declaration in `dist/index.d.ts` (so the published `.d.ts` never goes
 *    stale relative to the runtime surface).
 *
 * These tests require the build + declaration targets to have run first.
 */
describe('single source of truth', () => {
  it('keeps dist/schema.json identical to the root schema.json', () => {
    const root = readFileSync(join(ROOT, 'schema.json'), 'utf8');
    const built = readFileSync(join(DIST, 'schema.json'), 'utf8');
    expect(built).toBe(root);
  });

  it('declares every named export from src/index.ts in dist/index.d.ts', () => {
    const source = readFileSync(join(ROOT, 'src/index.ts'), 'utf8');
    const declarations = readFileSync(join(DIST, 'index.d.ts'), 'utf8');

    // Extract `export { name } from '...'` and `export type { name } from '...'`
    const exportedNames = new Set<string>();
    for (const match of source.matchAll(
      /export\s+(?:type\s+)?\{([^}]+)\}\s+from\s+['"]/g,
    )) {
      for (const name of match[1].split(',')) {
        const trimmed = name.trim();
        // Skip `as` aliases: `export { a as b }` → declared name is `b`
        const [, declared] = trimmed.split(/\s+as\s+/);
        exportedNames.add(declared ?? trimmed);
      }
    }

    // Also catch `export default projectGenerator` / `export default ...`
    const defaultMatch = source.match(/export\s+default\s+(\w+)/);
    if (defaultMatch) exportedNames.add(defaultMatch[1]);

const missingDeclarations: string[] = [];
    for (const name of exportedNames) {
      const hasDeclaration = new RegExp(
        `(?:^|\\n)export (?:type |value )?(?:\\{.*\\b)?${name}\\b`,
        'm',
      ).test(declarations);
      if (!hasDeclaration) missingDeclarations.push(name);
    }
    expect(missingDeclarations).toEqual([]);
  });
});