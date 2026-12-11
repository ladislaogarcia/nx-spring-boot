# initializr-client

## Purpose

TBD - specification derived from archived change.

## Requirements

### Requirement: Fetch Initializr metadata with correct Accept header
The client SHALL send `GET /` to configured Initializr URL with `Accept: application/vnd.initializr.v2.3+json`.

#### Scenario: Successful metadata fetch
- **WHEN** client calls fetchMetadata()
- **THEN** HTTP GET with correct Accept header; returns parsed metadata object

#### Scenario: Network error handled gracefully
- **WHEN** Initializr is unreachable
- **THEN** controlled error with clear message; no partial data returned

#### Scenario: HTTP error status handled
- **WHEN** Initializr returns 4xx/5xx
- **THEN** controlled error with status code and message

### Requirement: Parse grouped metadata structure
The client SHALL parse the standard grouped metadata representation (types, buildTools, languages, packagings, javaVersions, dependencies) and equivalent nested nodes.

#### Scenario: All metadata categories parsed
- **WHEN** metadata received
- **THEN** client returns object with: projectTypes, buildTools, languages, packagings, javaVersions, dependencies arrays

#### Scenario: Nested node format supported
- **WHEN** metadata uses equivalent nested structure
- **THEN** parser produces same typed output as grouped format

### Requirement: Resolve *-project links for ZIP download
The client SHALL ignore `*-build` links and use matching `*-project` link for starter ZIP generation.

#### Scenario: Correct link selected for Maven project
- **WHEN** Maven project type selected
- **THEN** client returns `maven-project` link URL

#### Scenario: Correct link selected for Gradle project
- **WHEN** Gradle project type selected
- **THEN** client returns `gradle-project` link URL

### Requirement: Optional metadata caching with TTL
The client SHALL support optional caching of metadata responses with configurable TTL to avoid repeated fetches in same session.

#### Scenario: Cache hit returns stored metadata
- **WHEN** fetchMetadata() called twice within TTL
- **THEN** second call returns cached data without network request

#### Scenario: Cache miss fetches fresh data
- **WHEN** fetchMetadata() called after TTL expiry
- **THEN** new network request made; cache updated


