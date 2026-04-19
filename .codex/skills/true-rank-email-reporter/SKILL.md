---
name: true-rank-email-reporter
description: Use this skill when the automation should turn newly discovered GOOD or POSITIVE signals into a True Rank Digital themed HTML email, send it over SMTP, and mark the findings as reported.
---

# True Rank Email Reporter

Use this skill for positive-only alert delivery.

## Workflow

1. Queue the report with `npm run queue-report -- --client <client-id>`.
2. Inspect the generated preview in `data/reports/`.
3. Send the report with `npm run send-report -- --client <client-id>`.
4. If there are no queued findings, do not send an email.

## Expected behavior

- Only unsent positive findings are included.
- The email should feel human, short, and client-facing.
- Successful sends mark included signals as sent in SQLite.

## Notes

- SMTP credentials come from `.env`.
- The default recipient falls back to the client config, then `DEFAULT_REPORT_RECIPIENT`.
