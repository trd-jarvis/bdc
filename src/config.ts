import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { config as loadDotEnv } from "dotenv";
import { z } from "zod";
import type { ClientConfig, WorkerConfig } from "./types.js";

loadDotEnv();

const envSchema = z.object({
  APIFY_TOKENS: z.string().optional(),
  APIFY_PRIMARY_TOKEN: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((value) => value === "true"),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  SLACK_CHANNEL_ID: z.string().optional(),
  LOG_GIT_REMOTE: z.string().optional(),
  LOG_GIT_BRANCH: z.string().default("main"),
  DEFAULT_REPORT_RECIPIENT: z.string().optional(),
});

export const env = envSchema.parse(process.env);

const clientSchema = z.object({
  id: z.string(),
  name: z.string(),
  brandTerms: z.array(z.string()),
  domains: z.array(z.string()),
  startUrls: z.array(z.string()).optional(),
  competitors: z.array(z.string()).optional(),
  reportRecipients: z.array(z.string()).optional(),
  workers: z.array(z.string()),
  seedQueries: z.array(z.string()),
});

const workerSchema = z.object({
  key: z.string(),
  label: z.string(),
  actorId: z.string(),
  datasetFields: z
    .object({
      title: z.string().optional(),
      url: z.string().optional(),
      snippet: z.string().optional(),
      publishedAt: z.string().optional(),
      rank: z.string().optional(),
      rating: z.string().optional(),
    })
    .strict(),
  inputTemplate: z.record(z.string(), z.unknown()),
  positiveSignals: z.object({
    requiredKeywords: z.array(z.string()),
    blockedKeywords: z.array(z.string()),
    minimumScore: z.number(),
  }),
});

function readJsonFile<T>(filePath: string, schema: z.ZodType<T>): T {
  const content = readFileSync(filePath, "utf8");
  return schema.parse(JSON.parse(content));
}

function configPath(name: string): string {
  const specificPath = path.resolve(process.cwd(), "config", `${name}.json`);
  if (existsSync(specificPath)) {
    return specificPath;
  }

  return path.resolve(process.cwd(), "config", `${name}.example.json`);
}

export function getClientConfigs(): ClientConfig[] {
  return readJsonFile(configPath("clients"), z.array(clientSchema));
}

export function getWorkerConfigs(): WorkerConfig[] {
  return readJsonFile(configPath("workers"), z.array(workerSchema));
}

export function getClientById(clientId: string): ClientConfig {
  const client = getClientConfigs().find((entry) => entry.id === clientId);
  if (!client) {
    throw new Error(`Client "${clientId}" was not found in config/clients.json`);
  }

  return client;
}

export function getWorkerMap(): Map<string, WorkerConfig> {
  return new Map(getWorkerConfigs().map((worker) => [worker.key, worker]));
}

export function getApifyTokens(): string[] {
  const combined = [env.APIFY_PRIMARY_TOKEN, env.APIFY_TOKENS]
    .filter(Boolean)
    .join(",");

  return combined
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
}
