import { createWriteStream } from "node:fs";
import path from "node:path";
import pino from "pino";
import { ensureRuntimeDirs, RUNTIME_LOG_DIR } from "./fs.js";

ensureRuntimeDirs();

const destination = createWriteStream(path.join(RUNTIME_LOG_DIR, "events.log"), {
  flags: "a",
});

export const logger = pino(
  {
    level: process.env.LOG_LEVEL ?? "info",
    base: undefined,
  },
  destination,
);
