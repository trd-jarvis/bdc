import { randomUUID } from "node:crypto";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { ClientConfig, RawFinding, RunSummary, ScoredFinding, WorkerConfig } from "../types.js";
import { DATA_DIR, ensureRuntimeDirs } from "./fs.js";

ensureRuntimeDirs();

const databasePath = path.join(DATA_DIR, "bdc-signals.sqlite");
const db = new DatabaseSync(databasePath);

export function initDb(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS monitor_runs (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      worker_key TEXT NOT NULL,
      status TEXT NOT NULL,
      apify_actor_id TEXT NOT NULL,
      apify_run_id TEXT,
      item_count INTEGER NOT NULL DEFAULT 0,
      positive_count INTEGER NOT NULL DEFAULT 0,
      snapshot_path TEXT,
      error_message TEXT,
      started_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS raw_findings (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      client_id TEXT NOT NULL,
      worker_key TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      snippet TEXT NOT NULL,
      source_label TEXT NOT NULL,
      published_at TEXT,
      rank_value REAL,
      rating_value REAL,
      raw_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS positive_signals (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      client_id TEXT NOT NULL,
      worker_key TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      snippet TEXT NOT NULL,
      source_label TEXT NOT NULL,
      sentiment TEXT NOT NULL,
      score INTEGER NOT NULL,
      reasons_json TEXT NOT NULL,
      email_status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS outbound_reports (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      recipient TEXT NOT NULL,
      subject TEXT NOT NULL,
      finding_count INTEGER NOT NULL,
      signal_ids_json TEXT NOT NULL,
      html_path TEXT NOT NULL,
      email_status TEXT NOT NULL DEFAULT 'QUEUED',
      message_id TEXT,
      created_at TEXT NOT NULL,
      sent_at TEXT
    );
  `);

  ensureColumn("outbound_reports", "signal_ids_json", "TEXT NOT NULL DEFAULT '[]'");
}

function ensureColumn(tableName: string, columnName: string, columnDefinition: string): void {
  const columns = db
    .prepare(`PRAGMA table_info(${tableName})`)
    .all() as Array<{ name: string }>;

  if (!columns.some((column) => column.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition}`);
  }
}

export function startRun(client: ClientConfig, worker: WorkerConfig): string {
  const id = randomUUID();
  const startedAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO monitor_runs (
      id, client_id, worker_key, status, apify_actor_id, started_at
    ) VALUES (?, ?, ?, 'RUNNING', ?, ?)
  `).run(id, client.id, worker.key, worker.actorId, startedAt);
  return id;
}

export function completeRun(summary: RunSummary): void {
  db.prepare(`
    UPDATE monitor_runs
    SET status = ?, apify_run_id = ?, item_count = ?, positive_count = ?, snapshot_path = ?, error_message = ?, completed_at = ?
    WHERE id = ?
  `).run(
    summary.status,
    summary.apifyRunId ?? null,
    summary.itemCount,
    summary.positiveCount,
    summary.snapshotPath ?? null,
    summary.errorMessage ?? null,
    new Date().toISOString(),
    summary.runId,
  );
}

export function insertRawFindings(runId: string, clientId: string, workerKey: string, findings: RawFinding[]): void {
  const statement = db.prepare(`
    INSERT INTO raw_findings (
      id, run_id, client_id, worker_key, title, url, snippet, source_label, published_at, rank_value, rating_value, raw_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const createdAt = new Date().toISOString();
  db.exec("BEGIN");
  try {
    for (const row of findings) {
      statement.run(
        randomUUID(),
        runId,
        clientId,
        workerKey,
        row.title,
        row.url,
        row.snippet,
        row.sourceLabel,
        row.publishedAt ?? null,
        row.rank ?? null,
        row.rating ?? null,
        JSON.stringify(row.raw),
        createdAt,
      );
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function insertPositiveSignals(
  runId: string,
  clientId: string,
  workerKey: string,
  findings: ScoredFinding[],
): void {
  const statement = db.prepare(`
    INSERT INTO positive_signals (
      id, run_id, client_id, worker_key, title, url, snippet, source_label, sentiment, score, reasons_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const createdAt = new Date().toISOString();
  db.exec("BEGIN");
  try {
    for (const row of findings) {
      statement.run(
        randomUUID(),
        runId,
        clientId,
        workerKey,
        row.title,
        row.url,
        row.snippet,
        row.sourceLabel,
        row.sentiment,
        row.score,
        JSON.stringify(row.reasons),
        createdAt,
      );
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export interface PendingSignal {
  id: string;
  title: string;
  url: string;
  snippet: string;
  sourceLabel: string;
  score: number;
  createdAt: string;
}

export function getPendingSignals(clientId: string): PendingSignal[] {
  return db
    .prepare(`
      SELECT id, title, url, snippet, source_label AS sourceLabel, score, created_at AS createdAt
      FROM positive_signals
      WHERE client_id = ? AND email_status = 'PENDING'
      ORDER BY created_at DESC
    `)
    .all(clientId) as unknown as PendingSignal[];
}

export function queueReport(
  clientId: string,
  recipient: string,
  subject: string,
  findingCount: number,
  signalIds: string[],
  htmlPath: string,
): string {
  const id = randomUUID();
  db.prepare(`
    INSERT INTO outbound_reports (
      id, client_id, recipient, subject, finding_count, signal_ids_json, html_path, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    clientId,
    recipient,
    subject,
    findingCount,
    JSON.stringify(signalIds),
    htmlPath,
    new Date().toISOString(),
  );
  return id;
}

export interface QueuedReport {
  id: string;
  clientId: string;
  recipient: string;
  subject: string;
  htmlPath: string;
  signalIds: string[];
}

export function getLatestQueuedReport(clientId: string): QueuedReport | undefined {
  const row = db
    .prepare(`
      SELECT id, client_id AS clientId, recipient, subject, html_path AS htmlPath, signal_ids_json AS signalIdsJson
      FROM outbound_reports
      WHERE client_id = ? AND email_status = 'QUEUED'
      ORDER BY created_at DESC
      LIMIT 1
    `)
    .get(clientId) as
    | {
        id: string;
        clientId: string;
        recipient: string;
        subject: string;
        htmlPath: string;
        signalIdsJson: string;
      }
    | undefined;

  if (!row) {
    return undefined;
  }

  return {
    id: row.id,
    clientId: row.clientId,
    recipient: row.recipient,
    subject: row.subject,
    htmlPath: row.htmlPath,
    signalIds: JSON.parse(row.signalIdsJson) as string[],
  };
}

export function markReportSent(reportId: string, messageId?: string | null): void {
  db.prepare(`
    UPDATE outbound_reports
    SET email_status = 'SENT', message_id = ?, sent_at = ?
    WHERE id = ?
  `).run(messageId ?? null, new Date().toISOString(), reportId);
}

export function markSignalsSent(signalIds: string[]): void {
  if (signalIds.length === 0) {
    return;
  }

  const placeholders = signalIds.map(() => "?").join(", ");
  db.prepare(`
    UPDATE positive_signals
    SET email_status = 'SENT'
    WHERE id IN (${placeholders}) AND email_status = 'PENDING'
  `).run(...signalIds);
}

export interface ExportableRun {
  id: string;
  clientId: string;
  workerKey: string;
  status: string;
  itemCount: number;
  positiveCount: number;
  startedAt: string;
  completedAt: string | null;
}

export function exportRuns(): ExportableRun[] {
  return db
    .prepare(`
      SELECT
        id,
        client_id AS clientId,
        worker_key AS workerKey,
        status,
        item_count AS itemCount,
        positive_count AS positiveCount,
        started_at AS startedAt,
        completed_at AS completedAt
      FROM monitor_runs
      ORDER BY started_at DESC
    `)
    .all() as unknown as ExportableRun[];
}
