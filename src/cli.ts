import { Command } from "commander";
import { getClientById, getWorkerMap } from "./config.js";
import { runWorker } from "./lib/apify.js";
import {
  completeRun,
  initDb,
  insertPositiveSignals,
  insertRawFindings,
  markReportSent,
  markSignalsSent,
  startRun,
} from "./lib/db.js";
import { getQueuedReportPayload, writeQueuedReport } from "./lib/email.js";
import { ensureRuntimeDirs } from "./lib/fs.js";
import { exportAndPublishLogs } from "./lib/git.js";
import { logger } from "./lib/logger.js";
import { keepPositiveFindings } from "./lib/scoring.js";

const program = new Command();
program.name("bdc-signal-engine");

program
  .command("bootstrap")
  .description("Initialize the local runtime directories and SQLite schema.")
  .action(() => {
    ensureRuntimeDirs();
    initDb();
    console.log("Bootstrap complete.");
  });

program
  .command("run-monitor")
  .requiredOption("--client <clientId>", "Client identifier from config/clients.json")
  .description("Run the configured Apify workers for a single client.")
  .action(async (options: { client: string }) => {
    initDb();
    const client = getClientById(options.client);
    const workerMap = getWorkerMap();

    for (const workerKey of client.workers) {
      const worker = workerMap.get(workerKey);
      if (!worker) {
        throw new Error(`Worker "${workerKey}" is not defined in config/workers.json`);
      }

      const runId = startRun(client, worker);
      try {
        logger.info({ clientId: client.id, workerKey }, "starting worker");
        const result = await runWorker(client, worker);
        insertRawFindings(runId, client.id, worker.key, result.items);
        const positives = keepPositiveFindings(result.items, worker.positiveSignals);
        insertPositiveSignals(runId, client.id, worker.key, positives);
        completeRun({
          runId,
          clientId: client.id,
          workerKey: worker.key,
          status: "SUCCESS",
          positiveCount: positives.length,
          itemCount: result.items.length,
          apifyRunId: result.apifyRunId,
          snapshotPath: result.snapshotPath,
        });
        console.log(
          `${worker.key}: ${positives.length} positive findings from ${result.items.length} collected items.`,
        );
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        completeRun({
          runId,
          clientId: client.id,
          workerKey: worker.key,
          status: "FAILED",
          positiveCount: 0,
          itemCount: 0,
          errorMessage,
        });
        logger.error({ clientId: client.id, workerKey, errorMessage }, "worker failed");
        console.error(`${worker.key}: failed - ${errorMessage}`);
      }
    }
  });

program
  .command("queue-report")
  .requiredOption("--client <clientId>", "Client identifier from config/clients.json")
  .description("Build a queued HTML report from unsent positive signals.")
  .action((options: { client: string }) => {
    initDb();
    const client = getClientById(options.client);
    const report = writeQueuedReport(client);
    if (!report) {
      console.log(`No pending positive signals for ${client.id}.`);
      return;
    }

    console.log(`Queued ${report.findingCount} findings for ${report.recipient} at ${report.htmlPath}`);
  });

program
  .command("report-payload")
  .requiredOption("--client <clientId>", "Client identifier from config/clients.json")
  .description("Print the latest queued report payload for Gmail connector delivery.")
  .action((options: { client: string }) => {
    initDb();
    const payload = getQueuedReportPayload(options.client);
    if (!payload) {
      console.log(`No queued report found for ${options.client}.`);
      return;
    }

    console.log(JSON.stringify(payload, null, 2));
  });

program
  .command("mark-report-sent")
  .requiredOption("--client <clientId>", "Client identifier from config/clients.json")
  .requiredOption("--report-id <reportId>", "Queued report identifier")
  .option("--message-id <messageId>", "Connector message identifier")
  .description("Mark a queued report as sent after Gmail connector delivery.")
  .action((options: { client: string; reportId: string; messageId?: string }) => {
    initDb();
    const payload = getQueuedReportPayload(options.client);
    if (!payload) {
      console.log(`No queued report found for ${options.client}.`);
      return;
    }

    if (payload.reportId !== options.reportId) {
      throw new Error(
        `Queued report mismatch for ${options.client}. Expected ${payload.reportId} but received ${options.reportId}.`,
      );
    }

    markReportSent(payload.reportId, options.messageId ?? null);
    markSignalsSent(payload.signalIds);
    console.log(`Marked report ${payload.reportId} as sent.`);
  });

program
  .command("publish-logs")
  .description("Export run summaries and push them to the configured Git remote.")
  .action(async () => {
    initDb();
    const result = await exportAndPublishLogs();
    console.log(
      result.pushed
        ? `Exported logs and pushed to Git: ${result.exportedPath}`
        : `Exported logs only: ${result.exportedPath}`,
    );
  });

program.parseAsync(process.argv);
