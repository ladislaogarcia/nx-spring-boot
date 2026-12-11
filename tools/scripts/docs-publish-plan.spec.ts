import { existsSync } from 'node:fs';
import { allSpecDocs, deriveCapability, toSpecDoc } from './docs-publish-plan';

/**
 * Covers the derivations the former embedded `--self-check` mode guarded:
 * capability extraction for every real layout, and push/manual agreement.
 */
describe('docs-publish-plan helpers', () => {
  const cases: Array<{ file: string; expected: string }> = [
    { file: 'openspec/specs/git-jira-workflow/spec.md', expected: 'git-jira-workflow' },
    {
      file: 'openspec/changes/jira-confluence-integration/specs/git-jira-workflow/spec.md',
      expected: 'git-jira-workflow',
    },
    {
      file: 'openspec/changes/archive/2026-09-25-implement-project-generator/specs/zip-handler/spec.md',
      expected: 'zip-handler',
    },
    { file: 'docs/architecture/overview.md', expected: 'docs' },
  ];

  it.each(cases)('derives capability $expected for $file', ({ file, expected }) => {
    const capability = deriveCapability(file);
    expect(capability).toBe(expected);
    expect(capability).not.toContain('/');
  });

  it('keeps push and manual derivations in agreement on a real spec', () => {
    const real = 'openspec/specs/git-jira-workflow/spec.md';
    if (!existsSync(real)) {
      // The canonical spec may not exist in every working tree; the pure
      // `deriveCapability` cases above still cover the agreement logic.
      return;
    }

    const viaPush = toSpecDoc(real);
    const viaManual = allSpecDocs().find((doc) => doc.path === real.replace(/\\/g, '/'));

    expect(viaPush).toBeDefined();
    expect(viaManual).toBeDefined();
    expect(viaManual?.capability).toBe(viaPush?.capability);
    expect(viaManual?.title).toBe(viaPush?.title);
  });

  it('includes active change specs in the manual enumeration, excluding archive', () => {
    const docs = allSpecDocs();
    const paths = docs.map((doc) => doc.path);

    // Canonical specs are always part of the manual plan.
    expect(paths.some((p) => /^openspec\/specs\//.test(p))).toBe(true);
    // Archived changes are history, never pages to publish.
    expect(paths.some((p) => p.includes('/changes/archive/'))).toBe(false);
    // Every enumerated doc comes through `toSpecDoc`, so capability/title
    // agree with the push path by construction.
    for (const doc of docs) {
      expect(doc.path).not.toContain('\\');
      expect(doc.capability).not.toContain('/');
    }
  });
});
