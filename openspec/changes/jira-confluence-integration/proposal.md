## Why

This project currently lacks integration with JIRA and Confluence for project management and documentation. As the codebase grows, we need automated workflows to track work items, generate documentation, and link code changes to project management tasks. This integration will enable traceability from requirements through implementation to delivery.

## What Changes

- Add JIRA integration for issue tracking and project management
- Add Confluence integration for technical documentation
- Configure automated CI jobs (MR merge → JIRA issue transition, documentation updates)
- Set up commit/MR conventions that link to JIRA issues
- Create documentation templates and processes for Confluence

## Capabilities

### New Capabilities

- `git-jira-workflow`: Git hooks and CI/CD integration to automatically link commits/MRs to JIRA issues via MCP server
- `docs-publishing`: Automated publishing of technical documentation to Confluence from code/docs via MCP server

### Modified Capabilities

- None (this is a new integration layer)

## Impact

- **New dependencies**: GitLab MCP server (`ghcr.io/jmrplens/gitlab-mcp-server`), Atlassian MCP server
- **Configuration**: JIRA/Confluence credentials in `.env` and GitLab CI/CD variables, MCP server configuration in OpenCode's global config
- **CI/CD**: GitLab CI jobs in `.gitlab-ci.yml` for automation (MR merge → JIRA transition, docs publishing)
- **Documentation**: New Confluence spaces/pages for project documentation
- **Developer workflow**: Commit message conventions (JIRA issue keys), merge request template