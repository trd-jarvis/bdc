import { writeFileSync } from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { env } from "../config.js";
import { exportRuns } from "./db.js";
import { ensureRuntimeDirs, LOG_EXPORT_DIR } from "./fs.js";

const execFileAsync = promisify(execFile);

ensureRuntimeDirs();

export async function exportAndPublishLogs(): Promise<{ exportedPath: string; pushed: boolean }> {
  const runs = exportRuns();
  const exportedPath = path.join(LOG_EXPORT_DIR, "run-summary.json");
  writeFileSync(exportedPath, JSON.stringify(runs, null, 2), "utf8");

  if (!env.LOG_GIT_REMOTE) {
    return { exportedPath, pushed: false };
  }

  await execFileAsync("git", ["add", exportedPath], { cwd: process.cwd() });
  await execFileAsync("git", ["commit", "-m", "chore: publish automation run logs"], { cwd: process.cwd() }).catch(
    async (error: Error & { stderr?: string }) => {
      if (error.stderr?.includes("nothing to commit")) {
        return;
      }
      throw error;
    },
  );
  await execFileAsync("git", ["push", env.LOG_GIT_REMOTE, `HEAD:${env.LOG_GIT_BRANCH}`], {
    cwd: process.cwd(),
  });

  return { exportedPath, pushed: true };
}
