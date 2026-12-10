// Cortex Agents Threads API helpers (server-side only).
// Message IDs exceed Number.MAX_SAFE_INTEGER, so IDs are always handled as digit strings
// and extracted from raw JSON text — never via JSON.parse numbers.
import { readFileSync } from "fs";

const SF_HOST = process.env.SNOWFLAKE_HOST || process.env.SF_HOST || "";
export const SF_BASE = `https://${SF_HOST}`;
export const THREADS_URL = `${SF_BASE}/api/v2/cortex/threads`;
export const ORIGIN_APP = "min_dashboard"; // groups this app's threads (16-byte limit); separate from other demos

export function getToken(): string {
  if (process.env.SF_TOKEN) return process.env.SF_TOKEN;
  try {
    return readFileSync("/snowflake/session/token", "utf8").trim();
  } catch {
    throw new Error("No Snowflake token available");
  }
}

export function sfHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json", Accept: "application/json",
    // PATs (local dev) need the token-type header; the SPCS session token works without it
    ...(process.env.SF_TOKEN ? { "X-Snowflake-Authorization-Token-Type": "PROGRAMMATIC_ACCESS_TOKEN" } : {}),
    ...extra,
  };
}

export const isId = (v: unknown): v is string => typeof v === "string" && /^\d+$/.test(v);

// Re-quote every large integer ID field so JSON.parse keeps full precision
export function parseWithStringIds(raw: string): any {
  return JSON.parse(raw.replace(/"(thread_id|message_id|parent_id|last_message_id)"\s*:\s*(\d+)/g, '"$1":"$2"'));
}
