import {
  normalizeArtifactId,
  derivePackageName,
  validatePackageName,
} from './naming';

describe('Naming Utilities', () => {
  describe('normalizeArtifactId', () => {
    const testCases = [
      { input: 'Customer_Service', expected: 'customer-service' },
      { input: 'MyProject', expected: 'my-project' },
      { input: 'my__project--name', expected: 'my-project-name' },
      { input: '-my-project-', expected: 'my-project' },
      { input: 'already-normalized', expected: 'already-normalized' },
      { input: 'UPPERCASE', expected: 'uppercase' },
      { input: '123numbers', expected: '123numbers' },
      { input: 'special!@#chars', expected: 'special-chars' },
      { input: '', expected: '' },
      { input: '---', expected: '' },
    ];

    testCases.forEach(({ input, expected }) => {
      it(`should convert "${input}" to "${expected}"`, () => {
        expect(normalizeArtifactId(input)).toBe(expected);
      });
    });

    it('should be idempotent', () => {
      const input = 'My_Project-Name';
      const normalized = normalizeArtifactId(input);
      expect(normalizeArtifactId(normalized)).toBe(normalized);
    });
  });

  describe('derivePackageName', () => {
    it('should combine groupId and artifactId', () => {
      expect(derivePackageName('com.acme', 'orders-api')).toBe('com.acme.ordersapi');
    });

    it('should handle artifactId with hyphens', () => {
      expect(derivePackageName('org.example', 'my-service-name')).toBe('org.example.myservicename');
    });

    it('should lowercase everything', () => {
      expect(derivePackageName('COM.ACME', 'ORDERS')).toBe('com.acme.orders');
    });

    it('should strip every separator, not only hyphens', () => {
      // The single derivation rule shared with the Initializr client and the
      // interactive prompt: `_` and `.` are separators too.
      expect(derivePackageName('com.example', 'my_service')).toBe('com.example.myservice');
      expect(derivePackageName('com.example', 'my.service-name')).toBe('com.example.myservicename');
    });
  });

  describe('validatePackageName', () => {
    const validCases = [
      'com.example',
      'com.acme.orders',
      'org.example.project',
      'io.github.user.repo',
      'com.example.a_b',
      'com.example.a1',
    ];

    validCases.forEach((pkg) => {
      it(`should accept valid package: ${pkg}`, () => {
        expect(validatePackageName(pkg)).toEqual({ valid: true });
      });
    });

    const invalidCases: Array<{ input: string; errorContains: string }> = [
      { input: '', errorContains: 'cannot be empty' },
      { input: 'com', errorContains: 'at least two parts' },
      { input: '1com.example', errorContains: 'Invalid package name segment' },
      { input: 'com.1example', errorContains: 'Invalid package name segment' },
      { input: 'com.ex@mple', errorContains: 'Invalid package name segment' },
      { input: 'com.class', errorContains: 'Java keyword' },
      { input: 'com.abstract', errorContains: 'Java keyword' },
      { input: 'com.public', errorContains: 'Java keyword' },
      { input: 'com.var', errorContains: 'Java keyword' },
      { input: 'com.record', errorContains: 'Java keyword' },
      // Restricted literals are forbidden as identifiers just like keywords.
      { input: 'com.true', errorContains: 'Java keyword' },
      { input: 'com.false', errorContains: 'Java keyword' },
      { input: 'com.null', errorContains: 'Java keyword' },
      { input: 'com._', errorContains: 'Java keyword' },
    ];

    invalidCases.forEach(({ input, errorContains }) => {
      it(`should reject invalid package: ${input}`, () => {
        const result = validatePackageName(input);
        // Assert the whole result: only the invalid branch carries an `error`.
        expect(result).toEqual(
          expect.objectContaining({
            valid: false,
            error: expect.stringContaining(errorContains),
          }),
        );
      });
    });
  });
});