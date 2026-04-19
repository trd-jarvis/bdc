import { mkdirSync } from "node:fs";
import path from "node:path";

export const DATA_DIR = path.resolve(process.cwd(), "data");
export const RAW_DIR = path.join(DATA_DIR, "raw");
export const REPORT_DIR = path.join(DATA_DIR, "reports");
export const LOG_DIR = path.resolve(process.cwd(), "logs");
export const RUNTIME_LOG_DIR = path.join(LOG_DIR, "runtime");
export const LOG_EXPORT_DIR = path.join(LOG_DIR, "exports");

export function ensureRuntimeDirs(): void {
  for (const dir of [DATA_DIR, RAW_DIR, REPORT_DIR, LOG_DIR, RUNTIME_LOG_DIR, LOG_EXPORT_DIR]) {
    mkdirSync(dir, { recursive: true });
  }
}
