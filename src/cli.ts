import { Command } from "commander";
import { getClientById, getWorkerMap } from "./config.js";
import { runWorker } from "./lib/apify.js";
import {
  completeRun,
  getLatestQueuedReport,
  initDb,
  insertPositiveSignals,
  insertRawFindings,
  markReportSent,
  markSignalsSent,
  startRun,
} from "./lib/db.js";
import { writeQueuedReport, sendHtmlReport } from "./lib/email.js";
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
  .command("send-report")
  .requiredOption("--client <clientId>", "Client identifier from config/clients.json")
  .description("Send the latest queued HTML report for a client.")
  .action(async (options: { client: string }) => {
    initDb();
    const report = getLatestQueuedReport(options.client);
    if (!report) {
      console.log(`No queued report found for ${options.client}.`);
      return;
    }

    const messageId = await sendHtmlReport(report.recipient, report.subject, report.htmlPath);
    markReportSent(report.id, messageId);
    markSignalsSent(report.signalIds);
    console.log(`Report sent to ${report.recipient}.`);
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
