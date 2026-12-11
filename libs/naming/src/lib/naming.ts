/**
 * Outcome of {@link validatePackageName} as a discriminated union: a valid
 * result can never carry an `error`, and an invalid one always does. The old
 * `{ valid: boolean; error?: string }` shape allowed both contradictions.
 */
export type PackageNameValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: string };

const JAVA_KEYWORDS = new Set([
  'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char',
  'class', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum',
  'extends', 'final', 'finally', 'float', 'for', 'goto', 'if', 'implements',
  'import', 'instanceof', 'int', 'interface', 'long', 'native', 'new', 'package',
  'private', 'protected', 'public', 'return', 'short', 'static', 'strictfp',
  'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient',
  'try', 'void', 'volatile', 'while', 'record', 'var', 'yield',
  // Restricted literals: not keywords, but Java forbids them as identifiers
  // exactly the same way, so a package segment may not use them either.
  'true', 'false', 'null',
  // A lone underscore has been a reserved word since Java 9.
  '_',
]);

/** Java identifiers allow letters, digits, `_` and `$`, but not a leading digit. */
function isValidJavaIdentifierSyntax(name: string): boolean {
  return !!name && /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name);
}

export function normalizeArtifactId(input: string): string {
  if (!input) return '';

  return (
    input
      // Split camelCase / PascalCase words before folding case, otherwise
      // `MyProject` would collapse to `myproject` instead of `my-project`.
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-+/g, '-')
  );
}

/**
 * The one place that turns a groupId + artifactId into a package name.
 *
 * Every separator an artifactId may carry (`-`, `_`, `.`) is stripped, not
 * just `-`: for `my_service` the `-`-only rule produced the segment
 * `my_service`, which is a different package than the `myservice` every other
 * derivation in the repo produced. All callers (the Initializr client, the
 * interactive prompt default) go through this function so there is exactly
 * one answer to "what package does this artifact get".
 */
export function derivePackageName(groupId: string, artifactId: string): string {
  const normalizedArtifact = artifactId.replace(/[^a-zA-Z0-9]+/g, '').toLowerCase();
  return `${groupId.toLowerCase()}.${normalizedArtifact}`;
}

export function validatePackageName(packageName: string): PackageNameValidationResult {
  if (!packageName || packageName.trim() === '') {
    return { valid: false, error: 'Package name cannot be empty' };
  }

  const parts = packageName.split('.');
  
  if (parts.length < 2) {
    return { valid: false, error: 'Package name must have at least two parts (e.g., com.example)' };
  }

  for (const part of parts) {
    // Keywords are checked first so the caller gets the specific reason rather
    // than a misleading "invalid segment" message.
    if (JAVA_KEYWORDS.has(part)) {
      return { valid: false, error: `Package name segment "${part}" is a Java keyword` };
    }

    // The syntax check also rejects segments starting with a digit.
    if (!isValidJavaIdentifierSyntax(part)) {
      return { valid: false, error: `Invalid package name segment: "${part}"` };
    }
  }

  return { valid: true };
}