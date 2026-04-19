---
name: apify-positive-signal-monitor
description: Use this skill when the automation should run Apify-based search, brand, review, or SEO monitoring for one or more configured clients, save raw results to SQLite, and keep only GOOD or POSITIVE findings for downstream reporting.
---

# Apify Positive Signal Monitor

Use this skill when the task is to collect niche SEO, AIO/GEO, AI visibility, or brand wins for configured clients.

## Workflow

1. Run `npm run bootstrap` if the database and runtime directories do not exist yet.
2. Confirm the target client exists in `config/clients.json` or use `config/clients.example.json` as the schema.
3. Run `npm run run-monitor -- --client <client-id>`.
4. Review the summary emitted by the command.
5. If the automation only reports positive findings, stop when the run created zero positive signals.

## Expected outputs

- New run rows in `data/bdc-signals.sqlite`
- Raw JSON snapshots under `data/raw/`
- Positive-only signal rows for the client

## Notes

- Worker definitions live in `config/workers.json`.
- Do not hardcode API tokens. Use environment variables from `.env`.
- If a worker Actor is missing or fails, leave the failure in the run log and continue with the remaining workers.
