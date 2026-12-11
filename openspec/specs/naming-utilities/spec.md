# naming-utilities

## Purpose

TBD - specification derived from archived change.

## Requirements

### Requirement: Derive packageName from groupId + artifactId using Java conventions
The `derivePackageName` function SHALL combine groupId and normalized artifactId into a valid Java package name.

### Requirement: Normalize artifactId to lowercase kebab-case
The `normalizeArtifactId` function SHALL convert input to lowercase kebab-case, removing separators and special characters.

### Requirement: Explicit packageName validation (no silent rewrite)
The generator SHALL validate explicitly provided `packageName` against Java package rules and reject invalid values rather than rewriting.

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

#### Scenario: Standard combination
- **WHEN** groupId=`com.acme`, artifactId=`orders-api`
- **THEN** packageName=`com.acme.ordersapi`

#### Scenario: Java keywords legalized
- **WHEN** artifactId contains Java keyword (e.g., `class`)
- **THEN** keyword prefixed with `_` (e.g., `_class`)

#### Scenario: Leading digit components prefixed with underscore
- **WHEN** artifactId component starts with digit (e.g., `2fa`)
- **THEN** component prefixed with `_` (e.g., `_2fa`)

#### Scenario: Separators removed in package components
- **WHEN** artifactId=`my-service`
- **THEN** package component=`myservice` (not `my.service`)

#### Scenario: Valid explicit packageName accepted
- **WHEN** user provides `--packageName=com.acme.orders`
- **THEN** value accepted if valid Java package

#### Scenario: Invalid explicit packageName rejected
- **WHEN** user provides `--packageName=com.acme.123invalid`
- **THEN** controlled error with clear message; no silent correction


