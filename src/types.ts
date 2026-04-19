export interface ClientConfig {
  id: string;
  name: string;
  brandTerms: string[];
  domains: string[];
  startUrls?: string[];
  competitors?: string[];
  reportRecipients?: string[];
  workers: string[];
  seedQueries: string[];
}

export interface WorkerFieldMap {
  title?: string;
  url?: string;
  snippet?: string;
  publishedAt?: string;
  rank?: string;
  rating?: string;
}

export interface PositiveSignalRules {
  requiredKeywords: string[];
  blockedKeywords: string[];
  minimumScore: number;
}

export interface WorkerConfig {
  key: string;
  label: string;
  actorId: string;
  datasetFields: WorkerFieldMap;
  inputTemplate: Record<string, unknown>;
  positiveSignals: PositiveSignalRules;
}

export interface RawFinding {
  title: string;
  url: string;
  snippet: string;
  sourceLabel: string;
  publishedAt?: string | null;
  rank?: number | null;
  rating?: number | null;
  raw: Record<string, unknown>;
}

export interface ScoredFinding extends RawFinding {
  score: number;
  sentiment: "POSITIVE" | "NEUTRAL" | "NEGATIVE";
  reasons: string[];
}

export interface RunSummary {
  runId: string;
  clientId: string;
  workerKey: string;
  status: "SUCCESS" | "FAILED";
  positiveCount: number;
  itemCount: number;
  apifyRunId?: string;
  snapshotPath?: string;
  errorMessage?: string;
}
