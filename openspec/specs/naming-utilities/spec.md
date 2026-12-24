# naming-utilities

## Purpose

Naming helpers shared by the Initializr client, the interactive prompt, and the generator: normalize an artifactId, derive a package-name candidate, and explicitly validate a packageName without silent rewriting.

## Requirements

### Requirement: Derive a package-name candidate from groupId and artifactId

`derivePackageName(groupId, artifactId)` SHALL lowercase the groupId, remove every non-alphanumeric character from the artifactId (not only hyphens), and return `<lowercased groupId>.<artifactWithoutSeparators>`. It is a pure derivation: it does not validate either input, legalize segments, or guarantee a valid Java package name.

#### Scenario: Standard combination
- **WHEN** groupId=`com.acme`, artifactId=`orders-api`
- **THEN** the result is `com.acme.ordersapi`

#### Scenario: Hyphens are removed
- **WHEN** groupId=`org.example`, artifactId=`my-service-name`
- **THEN** the result is `org.example.myservicename`

#### Scenario: All separators are removed
- **WHEN** groupId=`com.example`, artifactId=`my_service`
- **THEN** the result is `com.example.myservice`; with `my.service-name` it is `com.example.myservicename`

#### Scenario: Lowercasing
- **WHEN** groupId=`COM.ACME`, artifactId=`ORDERS`
- **THEN** the result is `com.acme.orders`

#### Scenario: Derivation is not validation
- **WHEN** inputs contain characters or segments that would make the result invalid
- **THEN** the function still returns the concatenated candidate and the caller decides whether to validate

### Requirement: Normalize artifactId to lowercase kebab-case

`normalizeArtifactId(input)` SHALL split camelCase/PascalCase words, lowercase the result, replace every run of non-alphanumeric characters with a hyphen, trim leading/trailing hyphens, and collapse repeated hyphens. Empty or separator-only input returns an empty string. It is idempotent and preserves digits.

#### Scenario: Underscore converted to hyphen
- **WHEN** input is `Customer_Service`
- **THEN** output is `customer-service`

#### Scenario: Mixed case normalized to lowercase
- **WHEN** input is `MyProject`
- **THEN** output is `my-project`

#### Scenario: Multiple separators collapsed
- **WHEN** input is `my__project--name`
- **THEN** output is `my-project-name`

#### Scenario: Leading/trailing separators removed
- **WHEN** input is `-my-project-`
- **THEN** output is `my-project`

#### Scenario: Uppercase and special characters
- **WHEN** input is `UPPERCASE` or `special!@#chars`
- **THEN** output is `uppercase` and `special-chars` respectively

#### Scenario: Digits and empty input
- **WHEN** input is `123numbers`, `''`, or `---`
- **THEN** output is `123numbers`, `''`, and `''` respectively

#### Scenario: Idempotence
- **WHEN** an already normalized value is passed again
- **THEN** the output is unchanged

### Requirement: Explicit packageName validation

The generator SHALL validate a non-empty explicit `packageName` with `validatePackageName` and reject invalid values with a controlled error instead of rewriting them. A derived packageName is used as-is; the generator does not revalidate it. `validatePackageName` SHALL return the discriminated union `{ valid: true }` or `{ valid: false, error }`, SHALL reject empty input, fewer than two dot-separated parts, empty segments (e.g. double dots), segments that are Java keywords/restricted literals (`true`, `false`, `null`, `_`), and segments that are not valid Java identifiers (leading digit or invalid characters). It SHALL NOT prefix keywords or digits with `_`.

#### Scenario: Valid explicit packageName accepted
- **WHEN** the user provides `--packageName=com.acme.orders`
- **THEN** validation returns `{ valid: true }` with no error

#### Scenario: Valid segments with underscore/digit
- **WHEN** the package is `com.example.a_b` or `com.example.a1`
- **THEN** validation returns `{ valid: true }`

#### Scenario: Empty or single-part package
- **WHEN** the package is empty or `com`
- **THEN** validation returns an error about empty input or at least two parts

#### Scenario: Invalid segment
- **WHEN** a segment starts with a digit or contains an invalid character (e.g. `com.1example`, `com.ex@mple`, `com..example`)
- **THEN** validation returns an `Invalid package name segment` error

#### Scenario: Java keyword or restricted literal
- **WHEN** a segment is `class`, `abstract`, `public`, `var`, `record`, `true`, `false`, `null`, or `_`
- **THEN** validation returns a `Java keyword` error and does not rewrite the segment

#### Scenario: Derived packageName is not revalidated
- **WHEN** the generator generates without an explicit packageName
- **THEN** it derives the packageName and uses it without a second validation call