---
name: true-rank-email-reporter
description: Use this skill when the automation should turn newly discovered GOOD or POSITIVE signals into a True Rank Digital themed HTML email, send it with the integrated Gmail connector, and mark the findings as reported.
---

# True Rank Email Reporter

Use this skill for positive-only alert delivery.

## Workflow

1. Queue the report with `npm run queue-report -- --client <client-id>`.
2. Load the payload with `npm run report-payload -- --client <client-id>`.
3. Use the Gmail connector to send the HTML body to the queued recipient with the queued subject.
4. Mark it sent with `npm run mark-report-sent -- --client <client-id> --report-id <report-id> [--message-id <gmail-message-id>]`.
5. If there are no queued findings, do not send an email.

## Expected behavior

- Only unsent positive findings are included.
- The email should feel human, short, and client-facing.
- Successful sends mark included signals as sent in SQLite.

## Notes

- The default recipient falls back to the client config, then `DEFAULT_REPORT_RECIPIENT`.
- Delivery should use the integrated Gmail plugin, not SMTP credentials.
