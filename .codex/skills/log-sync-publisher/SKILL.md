---
name: log-sync-publisher
description: Use this skill when the automation should export SQLite-backed run summaries to JSON files and commit or push those log artifacts to a configured Git repository without touching unrelated project files.
---

# Log Sync Publisher

Use this skill to publish automation evidence to Git.

## Workflow

1. Run `npm run publish-logs`.
2. Confirm exported JSON files were written to `logs/exports/`.
3. If Git remote configuration is missing, stop after the export and leave a clear log entry.

## Guardrails

- Only commit generated log artifacts and related export files.
- Never commit `.env` or raw secrets.
- Do not revert unrelated worktree changes.
