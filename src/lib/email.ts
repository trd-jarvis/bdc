import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { env } from "../config.js";
import type { ClientConfig } from "../types.js";
import { REPORT_DIR, ensureRuntimeDirs } from "./fs.js";
import { getLatestQueuedReport, getPendingSignals, queueReport } from "./db.js";

ensureRuntimeDirs();

export function buildTrueRankHtml(
  client: ClientConfig,
): { html: string; subject: string; findingCount: number; signalIds: string[] } | null {
  const findings = getPendingSignals(client.id);
  if (findings.length === 0) {
    return null;
  }

  const subject = `Positive visibility wins for ${client.name}`;
  const cards = findings
    .slice(0, 12)
    .map(
      (finding) => `
        <tr>
          <td style="padding:0 0 16px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e7dcc9;border-radius:14px;background:#fffdf8;">
              <tr>
                <td style="padding:18px 20px;font-family:Georgia, 'Times New Roman', serif;color:#1c1917;">
                  <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#a16207;margin-bottom:8px;">${finding.sourceLabel}</div>
                  <div style="font-size:20px;line-height:1.3;font-weight:bold;margin-bottom:8px;">${escapeHtml(finding.title)}</div>
                  <div style="font-size:15px;line-height:1.6;color:#44403c;margin-bottom:10px;">${escapeHtml(finding.snippet)}</div>
                  <div style="font-size:13px;color:#78716c;margin-bottom:10px;">Positive score: ${finding.score}</div>
                  <a href="${escapeAttribute(finding.url)}" style="font-size:14px;color:#9a3412;text-decoration:none;">Review source</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      `,
    )
    .join("");

  const html = `
    <!doctype html>
    <html lang="en">
      <body style="margin:0;padding:0;background:#f8f5ef;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(180deg,#f8f5ef 0%,#fff 100%);padding:32px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;background:#fff;border-radius:24px;border:1px solid #e7dcc9;overflow:hidden;">
                <tr>
                  <td style="padding:28px 28px 22px;background:#1c1917;color:#fef7ed;font-family:Georgia, 'Times New Roman', serif;">
                    <div style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#fdba74;">True Rank Digital</div>
                    <div style="font-size:32px;line-height:1.2;margin-top:10px;">Fresh positive momentum for ${escapeHtml(client.name)}</div>
                    <div style="font-size:16px;line-height:1.6;color:#fed7aa;margin-top:10px;">We found ${findings.length} new positive visibility signals worth your attention. We filtered out neutral and negative noise.</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:24px 28px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      ${cards}
                    </table>
                    <div style="font-family:Georgia, 'Times New Roman', serif;font-size:15px;line-height:1.7;color:#44403c;">
                      We’ll keep monitoring your AI search, brand, and SEO footprint and will continue sending only the wins that are worth reading.
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `.trim();

  return {
    html,
    subject,
    findingCount: findings.length,
    signalIds: findings.map((finding) => finding.id),
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(value: string): string {
  return escapeHtml(value);
}

export function writeQueuedReport(client: ClientConfig): { reportId: string; htmlPath: string; recipient: string; findingCount: number } | null {
  const report = buildTrueRankHtml(client);
  if (!report) {
    return null;
  }

  const recipient = client.reportRecipients?.[0] ?? env.DEFAULT_REPORT_RECIPIENT;
  if (!recipient) {
    throw new Error(`No report recipient configured for client "${client.id}"`);
  }

  const filename = `${new Date().toISOString().replaceAll(":", "-")}-${client.id}.html`;
  const htmlPath = path.join(REPORT_DIR, filename);
  writeFileSync(htmlPath, report.html, "utf8");
  const reportId = queueReport(
    client.id,
    recipient,
    report.subject,
    report.findingCount,
    report.signalIds,
    htmlPath,
  );

  return {
    reportId,
    htmlPath,
    recipient,
    findingCount: report.findingCount,
  };
}

export interface QueuedReportPayload {
  reportId: string;
  clientId: string;
  recipient: string;
  subject: string;
  htmlPath: string;
  body: string;
  signalIds: string[];
}

export function getQueuedReportPayload(clientId: string): QueuedReportPayload | null {
  const report = getLatestQueuedReport(clientId);
  if (!report) {
    return null;
  }

  return {
    reportId: report.id,
    clientId: report.clientId,
    recipient: report.recipient,
    subject: report.subject,
    htmlPath: report.htmlPath,
    body: readFileSync(report.htmlPath, "utf8"),
    signalIds: report.signalIds,
  };
}
