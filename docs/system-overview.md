# BDC Apify Signal Engine

This project is a positive-signal monitoring pipeline for AI visibility, GEO/AIO search coverage, ultra-niche SEO wins, and brand reputation alerts.

## Core flow

1. Codex automation runs `npm run run-monitor -- --client <client-id>`.
2. The monitor selects the configured Apify token, triggers each configured Actor, waits for completion, and pulls dataset items.
3. Raw results are stored in SQLite and written to timestamped JSON snapshots.
4. The scorer filters to GOOD or POSITIVE findings only.
5. `npm run queue-report -- --client <client-id>` compiles unsent positive findings into a True Rank Digital themed HTML email.
6. `npm run send-report -- --client <client-id>` sends the email with SMTP credentials and marks included findings as sent.
7. `npm run publish-logs` exports Git-friendly summaries and pushes log artifacts to the configured Git remote.

## Current project boundaries

- Runtime collection is config-driven. You can swap Actor IDs without changing code.
- Signal detection is heuristic-first and deterministic. Add an LLM classifier later if you want finer sentiment and category tagging.
- Codex automations are expected to run the commands above on a schedule. This repo includes local skills and prompts to support those automations.

## Recommended automation split

- `Morning Monitor`: run the monitor for all active clients.
- `Positive Report Dispatch`: queue and send reports only when new positive findings exist.
- `Log Publisher`: export and push JSON summaries to GitHub.
- `Seed Maintenance`: refresh client seed queries and competitor lists when strategy changes.

## Data locations

- Runtime database: `data/bdc-signals.sqlite`
- Raw snapshots: `data/raw/`
- Email previews: `data/reports/`
- Git-friendly exported logs: `logs/exports/`
