import { readFileSync } from "fs";

const SF_HOST = process.env.SNOWFLAKE_HOST || process.env.SF_HOST || "";
const SF_DATABASE = process.env.SF_DATABASE || "CUSTOMER_DEMOS";
const SF_SCHEMA = process.env.SF_SCHEMA || "MIN";
const SF_WAREHOUSE = process.env.SF_WAREHOUSE || "MIN_WH";

// SPCS injects a session token at this path inside the container.
// For local dev, set SF_TOKEN (a PAT) and SF_HOST in your environment.
function getToken(): string {
  if (process.env.SF_TOKEN) return process.env.SF_TOKEN;
  try {
    return readFileSync("/snowflake/session/token", "utf8").trim();
  } catch {
    throw new Error("No Snowflake token found. Set SF_TOKEN for local dev or deploy to SPCS.");
  }
}

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    Accept: "application/json",
    // PATs need the token-type header; the SPCS session token works without it
    ...(process.env.SF_TOKEN ? { "X-Snowflake-Authorization-Token-Type": "PROGRAMMATIC_ACCESS_TOKEN" } : {}),
  };
}

export interface QueryRow {
  [key: string]: string | number | boolean | null;
}

type Bind = string | number | boolean | null;

interface SqlApiResult {
  statementHandle?: string;
  status?: string;
  message?: string;
  code?: string;
  resultSetMetaData?: { rowType: { name: string; type?: string }[]; partitionInfo?: unknown[] };
  data?: (string | null)[][];
}

// Bind values with ? placeholders (SQL API bindings) — never interpolate user input into SQL.
export async function sfQuery(sql: string, binds: Bind[] = [], warehouse = SF_WAREHOUSE): Promise<QueryRow[]> {
  const token = getToken();
  const bindings: Record<string, { type: string; value: string | null }> = {};
  binds.forEach((b, i) => {
    bindings[String(i + 1)] = {
      type: typeof b === "number" ? (Number.isInteger(b) ? "FIXED" : "REAL") : typeof b === "boolean" ? "BOOLEAN" : "TEXT",
      value: b === null ? null : String(b),
    };
  });

  const res = await fetch(`https://${SF_HOST}/api/v2/statements`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({
      statement: sql,
      warehouse,
      database: SF_DATABASE,
      schema: SF_SCHEMA,
      timeout: 60,
      ...(binds.length ? { bindings } : {}),
    }),
    cache: "no-store",
  });
  let data: SqlApiResult = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
  if (res.status === 202 || data.status === "running" || data.status === "queued" ||
      data.code === "333334" || data.message?.includes("execution in progress")) {
    data = await pollStatement(data.statementHandle!, token);
  } else if (!res.ok) {
    throw new Error(`Snowflake SQL API error ${res.status}: ${data.message ?? "unknown error"}`);
  }
  return parseRows(await collectPartitions(data, token));
}

async function pollStatement(handle: string, token: string): Promise<SqlApiResult> {
  const url = `https://${SF_HOST}/api/v2/statements/${handle}`;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const res = await fetch(url, { headers: authHeaders(token), cache: "no-store" });
    const data: SqlApiResult = await res.json();
    if (res.status === 200) return data;
    if (res.status !== 202) throw new Error(`Snowflake statement failed: ${data.message ?? res.status}`);
  }
  throw new Error("Statement polling timed out after 60s");
}

// Results larger than one partition arrive in several pages; fetch them all or fail loudly.
async function collectPartitions(data: SqlApiResult, token: string): Promise<SqlApiResult> {
  const parts = data.resultSetMetaData?.partitionInfo?.length ?? 1;
  if (parts <= 1 || !data.statementHandle) return data;
  const rows = [...(data.data ?? [])];
  for (let p = 1; p < parts; p++) {
    const res = await fetch(`https://${SF_HOST}/api/v2/statements/${data.statementHandle}?partition=${p}`, {
      headers: authHeaders(token), cache: "no-store",
    });
    if (!res.ok) throw new Error(`Failed to fetch result partition ${p}: HTTP ${res.status}`);
    const pd: SqlApiResult = await res.json();
    rows.push(...(pd.data ?? []));
  }
  return { ...data, data: rows };
}

function parseRows(data: SqlApiResult): QueryRow[] {
  const cols = data.resultSetMetaData?.rowType ?? [];
  return (data.data ?? []).map((row) => {
    const obj: QueryRow = {};
    cols.forEach((meta, i) => {
      const t = (meta.type || "").toLowerCase();
      const v = row[i];
      if (v === null || v === undefined) obj[meta.name] = null;
      else if (t === "date" && /^-?\d+$/.test(v)) obj[meta.name] = new Date(Number(v) * 86400000).toISOString().slice(0, 10);
      else if (t.startsWith("timestamp") && /^-?\d+(\.\d+)?( \d+)?$/.test(v)) {
        const iso = new Date(parseFloat(v) * 1000).toISOString();
        // NTZ values are wall-clock times: drop the "Z" so browsers don't shift them by their UTC offset
        obj[meta.name] = t === "timestamp_ntz" ? iso.slice(0, -1) : iso;
      }
      else if (t === "boolean") obj[meta.name] = v === "true" || v === "1";
      else if (t === "fixed" || t === "real") obj[meta.name] = Number(v);
      else obj[meta.name] = v;
    });
    return obj;
  });
}
