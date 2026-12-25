# initializr-client

## Purpose

Fetch and normalize Spring Initializr metadata, resolve user selections with defaults, and build the starter ZIP URL. Implemented by the `InitializrClient` singleton, with functional facades that preserve the previous API.

## Requirements

### Requirement: Fetch metadata from Spring Initializr

The client SHALL send `GET https://start.spring.io` with `Accept: application/vnd.initializr.v2.3+json`, parse the JSON response as an object, and normalize it to `InitializrMetadata`.

#### Scenario: Successful metadata fetch
- **WHEN** metadata is fetched
- **THEN** the request uses the URL and Accept header above and the response is returned as normalized metadata

#### Scenario: Non-object JSON response
- **WHEN** the endpoint returns valid JSON that is not an object (for example an array or string)
- **THEN** the promise rejects with `Initializr metadata response is not a JSON object`

#### Scenario: HTTP error status
- **WHEN** the endpoint returns a non-ok response
- **THEN** the promise rejects with `Failed to fetch Initializr metadata: <status> <statusText>`

#### Scenario: Network error
- **WHEN** the fetch rejects
- **THEN** the rejection propagates the original network error

### Requirement: Normalize grouped metadata

The client SHALL map the standard Initializr grouped payload (`type`, `language`, `packaging`, `bootVersion`, `javaVersion`, `configurationFileFormat`, `dependencies`) into `InitializrMetadata`. It SHALL keep only entries tagged `format: project` as types, lift their `build` and `dialect` tags (defaulting a missing dialect to `java`), derive build tools from build-tagged entries (falling back to `<build>-build` names derived from project types), mark each group's default, unwrap dependency groups, and tolerate missing or empty groups.

#### Scenario: Only project entries become types
- **WHEN** metadata contains project and build entries
- **THEN** `types` contains only the entries with `format: project`, with `build`/`dialect` lifted and `default` set from the group default

#### Scenario: Build tools are derived
- **WHEN** build-tagged entries exist
- **THEN** `buildTools` contains them; if none exist, build tools are derived from the project types' `build` values as `<build>-build`

#### Scenario: Dependency groups are unwrapped
- **WHEN** metadata contains dependency groups
- **THEN** `dependencies` contains one entry per group with its dependencies normalized and the group default applied

#### Scenario: Empty or missing metadata
- **WHEN** the payload is empty or omits groups
- **THEN** every category is an empty array and normalization does not throw

### Requirement: Resolve selections with defaults

The client SHALL resolve selections against metadata, applying defaults: `projectPath` `apps/demo`, build tool `maven-build`, language `java`, packaging `jar`, Java version `17`, properties format from metadata (falling back to `properties`), boot version from metadata, dependencies `[]`, groupId `com.example`, artifactId from the last path segment, and packageName derived from groupId and artifactId. When `projectType` is omitted, it SHALL be derived from the build tool and language. When `projectType` is explicit, its `build` tag SHALL determine the resolved build tool (`<build>-build`), and its `dialect` SHALL be the default language when `language` is omitted. An explicit `language` MAY override the type's default dialect as long as the build tool matches; an explicit `buildTool` that does not match the type's build SHALL be rejected. When `projectType` is omitted and no type matches the build tool and language exactly, the build tool's default project type SHALL be used with the resolved language. An explicit project type without a build tag SHALL be rejected rather than falling back to a default build tool.

#### Scenario: Initializr defaults are used
- **WHEN** only `projectPath` is provided
- **THEN** the result uses Maven Java, the metadata defaults, `com.example`, the path-derived artifactId, and a derived packageName

#### Scenario: Build tool and language derive the project type
- **WHEN** `buildTool` and `language` are provided but `projectType` is not
- **THEN** the project type is the metadata type with that build and dialect

#### Scenario: Fall back to the build default project type
- **WHEN** the build tool and language have no exact project type
- **THEN** the build tool's default project type is used with the resolved language (for example `maven-build` with `kotlin` resolves to `maven-project` with `kotlin`)

#### Scenario: Explicit project type derives build tool and language
- **WHEN** `projectType` is `gradle-project` and `buildTool`/`language` are omitted
- **THEN** the result uses `gradle-build`, `groovy`, and `gradle-project`

#### Scenario: Incompatible explicit project type and build tool
- **WHEN** `projectType` is `gradle-project` and `buildTool` is `maven-build`
- **THEN** resolution throws an error naming the incompatible project type and build tool

#### Scenario: Explicit language overrides the project type default
- **WHEN** `projectType` is `gradle-project` and `language` is `java`
- **THEN** the result uses `gradle-build` and `java` (the explicit language overrides the type's `groovy` default, and the build tool still matches the project type)

#### Scenario: Project type without a build tag
- **WHEN** an explicit project type has no build tag
- **THEN** resolution throws instead of falling back to a default build tool

#### Scenario: Unknown explicit id
- **WHEN** an explicit option has an id absent from metadata
- **THEN** resolution throws `Could not find <label> with id "<id>"`

#### Scenario: Missing default
- **WHEN** a default id cannot be found and no fallback is available
- **THEN** resolution throws `Could not resolve a default <label> from Initializr metadata`

#### Scenario: Explicit options override defaults
- **WHEN** all selections are provided
- **THEN** every field uses the explicit value, including dependencies, groupId, artifactId, and packageName

#### Scenario: artifactId and packageName derivation
- **WHEN** `artifactId` is omitted
- **THEN** it is the final path segment and `packageName` is `derivePackageName(groupId, artifactId)`, with separators in the artifactId removed

### Requirement: Build the starter ZIP URL

`zipUrl(selections)` SHALL return `https://start.spring.io/starter.zip?<params>` containing `type`, `build`, `language`, `bootVersion`, `packaging`, `javaVersion`, `dependencies` (comma-joined), `groupId`, `artifactId`, `packageName`, and `configurationFileFormat` (the endpoint parameter that carries the properties format). Values are URL-encoded by `URLSearchParams`.

#### Scenario: All parameters are present
- **WHEN** a complete selection set is passed
- **THEN** the URL contains every parameter, with multiple dependencies joined by `%2C` and the properties format under `configurationFileFormat`

#### Scenario: Empty dependencies
- **WHEN** the dependency list is empty
- **THEN** the URL contains an empty `dependencies` parameter

### Requirement: In-memory caching and shared in-flight requests

The client SHALL cache normalized metadata in memory for the process lifetime. Concurrent fetches SHALL share one in-flight request; a failed request SHALL clear the in-flight promise so the next call retries, and a failed fetch SHALL NOT be cached. `clearMetadataCache()` SHALL clear both the cache and the in-flight promise.

#### Scenario: Cache hit
- **WHEN** metadata is fetched twice after a successful fetch
- **THEN** the second call performs no network request and returns the cached object

#### Scenario: Concurrent callers share one request
- **WHEN** two fetches start before the first completes
- **THEN** only one network request is made and both calls resolve to the same metadata object

#### Scenario: Failed fetch is not cached
- **WHEN** a fetch fails
- **THEN** the in-flight promise is cleared and the next call retries the request

#### Scenario: Cache clearing
- **WHEN** `clearMetadataCache()` is called and metadata is fetched again
- **THEN** a new network request is made

### Requirement: Client API and compatibility facades

`InitializrClient` SHALL be a singleton created by `getInstance()` and expose `fetchMetadata()`, `resolve(metadata, options)`, `zipUrl(selections)`, `normalizeMetadata(raw)`, `clearMetadataCache()`, and `findTypeFor(metadata, buildToolId, languageId)`. The module SHALL also export the facades `fetchInitializrMetadata()`, `resolveSelections(metadata, options)`, `getProjectZipUrl(selections)`, `normalizeMetadata(raw)`, `findTypeFor(metadata, buildToolId, languageId)`, and `clearMetadataCache()`, delegating to the singleton, plus the standalone helper `findDefaultOption(options, fallbackId?)`. `findDefaultOption` SHALL return the first option flagged `default`, else the option with `fallbackId`, else `undefined`; it SHALL NOT return a non-default first option.

#### Scenario: Facades share the singleton cache
- **WHEN** a facade fetches metadata and the client then fetches metadata
- **THEN** both use the same cached instance and the same singleton

#### Scenario: findDefaultOption with an empty list
- **WHEN** the options array is empty
- **THEN** the helper returns `undefined` rather than the first element

#### Scenario: findDefaultOption fallback
- **WHEN** no option is flagged default and a fallback id is supplied
- **THEN** the helper returns the option with that id