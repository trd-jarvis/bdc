import { writeFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ApifyClient } from "apify-client";
import { getApifyTokens } from "../config.js";
import type { ClientConfig, RawFinding, WorkerConfig } from "../types.js";
import { RAW_DIR, ensureRuntimeDirs } from "./fs.js";

ensureRuntimeDirs();

function selectToken(workerKey: string): string {
  const tokens = getApifyTokens();
  if (tokens.length === 0) {
    throw new Error("No Apify tokens configured. Set APIFY_TOKENS or APIFY_PRIMARY_TOKEN.");
  }

  if (process.env.APIFY_PRIMARY_TOKEN?.trim()) {
    return process.env.APIFY_PRIMARY_TOKEN.trim();
  }

  const index = Math.abs(
    Array.from(workerKey).reduce((sum, char) => sum + char.charCodeAt(0), 0),
  ) % tokens.length;

  return tokens[index]!;
}

function renderTemplate(value: unknown, client: ClientConfig): unknown {
  if (typeof value === "string") {
    if (value === "{{seedQueries}}") return client.seedQueries;
    if (value === "{{brandTerms}}") return client.brandTerms;
    if (value === "{{domains}}") return client.domains;
    if (value === "{{startUrls}}") return client.startUrls ?? [];
    return value
      .replaceAll("{{clientName}}", client.name)
      .replaceAll("{{clientId}}", client.id);
  }

  if (Array.isArray(value)) {
    return value.map((entry) => renderTemplate(entry, client));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, renderTemplate(entry, client)]),
    );
  }

  return value;
}

function readField(record: Record<string, unknown>, key?: string): string {
  if (!key) return "";
  const value = record[key];
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function readNumber(record: Record<string, unknown>, key?: string): number | null {
  if (!key) return null;
  const value = record[key];
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export interface ApifyRunResult {
  apifyRunId?: string;
  snapshotPath: string;
  items: RawFinding[];
}

export async function runWorker(client: ClientConfig, worker: WorkerConfig): Promise<ApifyRunResult> {
  const token = selectToken(worker.key);
  const apify = new ApifyClient({ token });
  const input = renderTemplate(worker.inputTemplate, client) as Record<string, unknown>;

  const run = await apify.actor(worker.actorId).call(input);
  const items = await apify.dataset(run.defaultDatasetId).listItems({ clean: true });

  const normalized: RawFinding[] = items.items.map((item) => {
    const record = item as Record<string, unknown>;
    return {
      title: readField(record, worker.datasetFields.title) || "(untitled result)",
      url: readField(record, worker.datasetFields.url),
      snippet: readField(record, worker.datasetFields.snippet),
      sourceLabel: worker.label,
      publishedAt: readField(record, worker.datasetFields.publishedAt) || null,
      rank: readNumber(record, worker.datasetFields.rank),
      rating: readNumber(record, worker.datasetFields.rating),
      raw: record,
    };
  });

  const timestamp = new Date().toISOString().replaceAll(":", "-");
  const snapshotPath = path.join(RAW_DIR, `${timestamp}-${client.id}-${worker.key}-${randomUUID()}.json`);
  writeFileSync(
    snapshotPath,
    JSON.stringify(
      {
        clientId: client.id,
        workerKey: worker.key,
        actorId: worker.actorId,
        apifyRunId: run.id,
        input,
        items: normalized,
      },
      null,
      2,
    ),
    "utf8",
  );

  return {
    apifyRunId: run.id,
    snapshotPath,
    items: normalized,
  };
}
