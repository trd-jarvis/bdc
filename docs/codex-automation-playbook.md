# Codex Automation Playbook

These are the recommended recurring jobs for this repo. They assume the automation runs inside this workspace and has access to the `.env` values.

## 1. Positive Monitor

Goal: run the Apify workers for one client and stop quietly when no positive results appear.

Suggested prompt:

```text
Use the local skill apify-positive-signal-monitor. Run the monitor for client <client-id>. If the run produces zero positive findings, stop without sending any external update. If a worker fails, continue with the remaining workers and summarize the failure in the final note.
```

Suggested command path:

```bash
npm run run-monitor -- --client <client-id>
```

## 2. Report Builder + Sender

Goal: package unsent positive signals into a humanized True Rank Digital HTML email and send it through the Gmail connector.

Suggested prompt:

```text
Use the local skill true-rank-email-reporter. Queue the report for client <client-id>, load the queued payload, send it with the integrated Gmail connector, and mark it sent only after Gmail succeeds. Do not send an email when there are no pending wins.
```

Suggested command path:

```bash
npm run queue-report -- --client <client-id>
npm run report-payload -- --client <client-id>
npm run mark-report-sent -- --client <client-id> --report-id <report-id> [--message-id <gmail-message-id>]
```

## 3. Log Publisher

Goal: export recent run history into Git-friendly JSON and push it to the configured log repository.

Suggested prompt:

```text
Use the local skill log-sync-publisher. Export the latest run summaries and push them to the configured Git remote if the remote is available. Do not touch unrelated workspace files.
```

Suggested command path:

```bash
npm run publish-logs
```

## 4. Strategy Refresh

Goal: update client seed queries, brand terms, and competitor phrases when campaign strategy changes.

Suggested prompt:

```text
Review the current client config and update seed queries, brand terms, domains, and competitors for client <client-id>. Keep the worker list aligned to the services we want to monitor, then stop without running the monitor.
```

## Suggested cadence

- Morning monitor: weekdays at 8:00 AM local time
- Midday monitor: weekdays at 1:00 PM local time
- Report sender: weekdays at 4:30 PM local time
- Log publisher: once nightly after the last report run
