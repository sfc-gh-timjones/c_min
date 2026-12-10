// Agent response content -> markdown (tables / chart data) and PDF sources, shared by chat streaming and thread history

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const n = typeof v === "number" ? v : (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN);
  const txt = !isNaN(n) && typeof v !== "boolean"
    ? (Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 2 }))
    : String(v);
  return txt.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function mdTable(cols: string[], rows: unknown[][], max = 25): string {
  if (!cols.length || !rows.length) return "";
  const head = `| ${cols.join(" | ")} |\n| ${cols.map(() => "---").join(" | ")} |`;
  const body = rows.slice(0, max).map((r) => `| ${r.map(cell).join(" | ")} |`).join("\n");
  const more = rows.length > max ? `\n\n*…${rows.length - max} more rows*` : "";
  return `${head}\n${body}${more}`;
}

// response.table: { result_set: { data: [[...]], resultSetMetaData: { rowType: [{name}] } }, title? }
export function tableToMd(p: any): string {
  const rs = p.result_set ?? p.table?.result_set ?? p;
  const cols: string[] = (rs?.resultSetMetaData?.rowType ?? []).map((c: any) => c.name);
  const rows: unknown[][] = rs?.data ?? [];
  const t = mdTable(cols, rows);
  return t ? (p.title ? `**${p.title}**\n\n${t}` : t) : "";
}

// response.chart: { chart_spec: "<vega-lite json>" } — show its data as a table
export function chartToMd(p: any): string {
  try {
    const spec = typeof p.chart_spec === "string" ? JSON.parse(p.chart_spec) : (p.chart_spec ?? p.chart ?? p);
    const vals: Record<string, unknown>[] = spec?.data?.values ?? [];
    if (!vals.length) return "";
    const cols = Object.keys(vals[0]);
    const title = typeof spec.title === "string" ? spec.title : spec.title?.text;
    return `**${title || "Chart data"}**\n\n${mdTable(cols, vals.map((v) => cols.map((c) => v[c])))}`;
  } catch {
    return "";
  }
}

// Search chunks have DOC_IDs like "<file-stem>-p<page>-c<chunk>" (see 07_create_cortex_search.sql),
// so any doc_id in an agent event identifies the PDF and page it came from.
export interface Source {
  file: string;
  page: number;
  title: string;
}

const DOC_TITLES: Record<string, string> = {
  min_campaign_measurement_kpi_playbook: "Campaign Measurement & KPI Playbook (MIN-MKT-021)",
  min_client_onboarding_brand_governance: "Client Onboarding & Brand Governance Guide (MIN-OPS-014)",
};

export function extractSources(raw: string): Source[] {
  const out: Source[] = [];
  const re = /(min_campaign_measurement_kpi_playbook|min_client_onboarding_brand_governance)-p(\d+)-c\d+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const s = { file: `${m[1]}.pdf`, page: Number(m[2]), title: DOC_TITLES[m[1]] };
    if (!out.some((o) => o.file === s.file && o.page === s.page)) out.push(s);
  }
  return out;
}

export function sourcesToMd(sources: Source[]): string {
  if (!sources.length) return "";
  return "\n\n**Sources**\n" + sources
    .sort((a, b) => a.file.localeCompare(b.file) || a.page - b.page)
    .map((s) => `- [${s.title}, p. ${s.page}](/docs/${s.file}#page=${s.page})`)
    .join("\n");
}
