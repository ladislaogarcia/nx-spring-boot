## Context

This project is an Nx workspace with a Spring Boot plugin (`@ladislaogarcia/nx-spring-boot`) that generates Spring Boot applications from Spring Initializr. The workspace has no integration with JIRA or Confluence for project management and documentation. We need to establish automated CI jobs connecting Git operations (commits, merge requests) to JIRA issues and publish technical documentation to Confluence using MCP servers.

## Goals / Non-Goals

**Goals:**
- Configure GitLab CI jobs for automation (MR merge → JIRA transition via MCP)
- Establish commit message conventions with JIRA issue keys
- Create Confluence space structure for project documentation
- Set up GitLab MCP server and Atlassian MCP server for JIRA/Confluence operations
- Implement docs-publisher library for markdown-to-Confluence conversion

**Non-Goals:**
- Replace existing project management processes entirely
- Build a full JIRA/Confluence UI in the codebase
- Migrate existing issues/documentation automatically
- Support multiple JIRA/Confluence instances simultaneously
- Build custom JIRA/Confluence REST API client libraries

## Decisions

1. **JIRA/Confluence Access**: Use MCP servers (`@modelcontextprotocol/server-jira`, `@modelcontextprotocol/server-confluence`) for all JIRA/Confluence operations
   - *Rationale*: Standardized protocol, handles auth/rate limits, matches the existing GitLab MCP pattern
   - *Alternative considered*: Custom REST API clients - more maintenance, duplicate effort

2. **GitLab Operations**: Use the GitLab REST API (`GITLAB_TOKEN`) for merge request and commit lookups in CI jobs
   - *Rationale*: First-party API, single credential already required by the GitLab MCP server

3. **Authentication**: Store credentials in `.env` (gitignored) locally and GitLab CI/CD variables in CI; use MCP servers for runtime access
   - *Rationale*: Secure, supports rotation, works the same locally and in CI
   - *Alternative considered*: CI/CD variables only - less flexible for local development

4. **Commit Convention**: Conventional Commits with JIRA issue keys (e.g., `feat(JIRA-123): add feature`)
   - *Rationale*: Industry standard, parseable, links directly to JIRA
   - *Alternative considered*: Custom format - less tooling support

5. **MR Workflow**: A GitLab CI job triggers on merge request merge → uses MCP server to transition linked JIRA issue to "Done"
   - *Rationale*: Automates manual step, provides traceability
   - *Alternative considered*: Manual transition - error-prone, forgotten

6. **Documentation Structure**: Confluence space per project, pages per capability/spec
   - *Rationale*: Organized, searchable, matches spec-driven development
   - *Alternative considered*: Single page - unmaintainable

7. **Documentation Publishing**: Custom `docs-publisher` library converts markdown specs to Confluence storage format, publishes via MCP
   - *Rationale*: Control over formatting, versioning, cross-references
   - *Alternative considered*: Direct markdown upload - limited formatting control

## Risks / Trade-offs

| Risk | Mitigation |
|------|------------|
| MCP server availability | Pin MCP server versions, fallback to REST API if needed |
| Credential leakage | Use `.env` + MCP servers, never commit secrets, rotate tokens |
| CI job failures | Implement retry logic, monitoring, alerting |
| Breaking MCP/API changes | Pin versions, integration tests, gradual rollout |
| Network latency in CI | Async operations where possible, timeout configuration |
| Multiple team members editing Confluence | Use page locking, version control, review process |

## Migration Plan

1. **Phase 1**: Configure MCP servers (GitLab, Atlassian, JIRA, Confluence) and environment
2. **Phase 2**: Implement GitLab CI jobs for MR→JIRA automation using MCP
3. **Phase 3**: Create Confluence space and initial documentation structure
4. **Phase 4**: Implement docs-publisher library for markdown-to-Confluence conversion
5. **Phase 5**: Add commit/MR templates and validation
6. **Phase 6**: Document processes and train team
7. **Rollback**: Remove the jobs from `.gitlab-ci.yml` and the MCP server configs

## Open Questions

- Which JIRA project(s) and issue types to use?
- Confluence space key and permissions model?
- Should we sync both directions (JIRA ↔ Git) or only Git → JIRA?
- Do we need Jira Service Management integration?