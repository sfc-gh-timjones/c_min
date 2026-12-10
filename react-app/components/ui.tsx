"use client";

import { useEffect, useState } from "react";
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Maximize2, Minimize2, AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { FilterState } from "@/lib/types";

export const TIER_COLORS: Record<string, string> = { Strategic: "#1B2A41", Growth: "#E4572E", Core: "#94a3b8" };
export const GROUP_COLORS: Record<string, string> = { "Paid Media": "#1B2A41", "Owned Media": "#E4572E", "Earned Media": "#0ea5a4" };
export const CATEGORY_COLORS = ["#1B2A41", "#E4572E", "#0ea5a4", "#8b5cf6", "#f59e0b", "#3b82f6", "#ec4899", "#64748b", "#10b981"];

// Adaptive $ scale: $950 / $12.5K / $3.4M
export function fmtCompact(n: number | null | undefined): string {
  if (n == null || isNaN(Number(n))) return "–";
  const v = Number(n), a = Math.abs(v), sign = v < 0 ? "-" : "";
  const f = (x: number, suf: string) => sign + "$" + (x >= 100 || Number.isInteger(x) ? x.toFixed(0) : x.toFixed(1)) + suf;
  if (a >= 1e9) return f(a / 1e9, "B");
  if (a >= 1e6) return f(a / 1e6, "M");
  if (a >= 1e3) return f(a / 1e3, "K");
  return sign + "$" + a.toFixed(0);
}
export function fmtDollar(n: number | null | undefined) {
  if (n == null) return "–";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(n));
}
export function fmtMonth(ym: string): string {
  const [y, m] = String(ym).split("-");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[Number(m) - 1] ?? m} ${y?.slice(2)}`;
}
export function fmtDate(d: unknown): string {
  if (!d) return "–";
  const dt = new Date(String(d).slice(0, 10) + "T00:00:00Z");
  return isNaN(dt.getTime()) ? String(d) : dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
export function fmtX(n: number | null | undefined): string {
  return n == null || isNaN(Number(n)) ? "–" : `${Number(n).toFixed(2)}x`;
}
export function fmtNum(n: number | null | undefined): string {
  if (n == null || isNaN(Number(n))) return "–";
  const v = Number(n), a = Math.abs(v);
  if (a >= 1e9) return (v / 1e9).toFixed(1) + "B";
  if (a >= 1e6) return (v / 1e6).toFixed(1) + "M";
  if (a >= 1e3) return (v / 1e3).toFixed(1) + "K";
  return v.toFixed(0);
}
export function fmtPct(n: number | null | undefined): string {
  return n == null || isNaN(Number(n)) ? "–" : `${(Number(n) * 100).toFixed(2)}%`;
}

export function buildUrl(base: string, filters: FilterState, extra?: Record<string, string>): string {
  const p = new URLSearchParams(extra);
  // "|" delimiter: names may contain commas
  for (const [k, v] of Object.entries(filters)) if ((v as unknown[]).length) p.set(k, (v as unknown[]).join("|"));
  const qs = p.toString();
  return `${base}${qs ? "?" + qs : ""}`;
}

// Fetch JSON with abort-on-change, surfaced errors, and a retry handle
export function useApi<T>(url: string | null): { data: T | null; error: string | null; loading: boolean; retry: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!url) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fetch(url, { signal: ctrl.signal, cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        if (!r.ok || (d && !Array.isArray(d) && d.error)) throw new Error(d?.error ?? `HTTP ${r.status}`);
        setData(d as T);
      })
      .catch((e) => { if (e.name !== "AbortError") setError(String(e.message ?? e)); })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [url, nonce]);
  return { data, error, loading, retry: () => setNonce((n) => n + 1) };
}

export function ErrorBanner({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
      <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
      <span className="flex-1 break-words">Couldn&apos;t load data: {error.slice(0, 300)}</span>
      <button onClick={retry} className="flex items-center gap-1 font-medium hover:underline"><RefreshCw size={12} /> Retry</button>
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <div className="flex items-center gap-2 text-xs text-slate-400 py-6 justify-center"><Loader2 size={14} className="animate-spin" />{label}</div>;
}

export function Empty({ label = "No data for the current filters." }: { label?: string }) {
  return <p className="text-xs text-slate-400 py-6 text-center">{label}</p>;
}

export function Kpi({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 shadow-sm">
      <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{label}</p>
      <p className="text-xl font-semibold mt-1" style={{ color: color ?? "#0f172a" }}>{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
    </div>
  );
}

/* ── Chart card wrapper with expand / minimize ──────────────────────── */
export function ChartCard({ id, title, expanded, onToggle, children, right }: {
  id: string; title: React.ReactNode; expanded: string | null; onToggle: (id: string | null) => void;
  children: React.ReactNode; right?: React.ReactNode;
}) {
  const isExpanded = expanded === id;
  if (expanded && !isExpanded) return null;
  return (
    <div className={`bg-white rounded-lg border border-slate-200 p-4 shadow-sm flex flex-col min-w-0 ${isExpanded ? "col-span-2" : ""}`}>
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className="text-xs font-semibold text-slate-600">{title}</div>
        <div className="flex items-center gap-2">
          {right}
          <button onClick={() => onToggle(isExpanded ? null : id)} title={isExpanded ? "Minimise" : "Expand"}
            className="flex-shrink-0 text-slate-400 hover:text-slate-700 transition-colors">
            {isExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

/* ── Scrollable horizontal bar chart ─────────────────────────────────── */
const BAR_ROW_H = 30, MAX_VISIBLE = 10, AXIS_H = 30;

function labelWidth(data: Record<string, unknown>[], key: string): number {
  const longest = data.reduce((m, r) => Math.max(m, String(r[key] ?? "").length), 0);
  return Math.min(220, Math.max(40, Math.ceil(longest * 6.6) + 12));
}
function NoWrapTick({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  return <text x={x} y={y} dy={3} textAnchor="end" fontSize={11} fill="#475569">{payload?.value}</text>;
}

export function ScrollBarChart({ data, dataKey, yAxisKey, colorFor, labelFormatter, tooltipFormatter, expandedHeight }: {
  data: Record<string, unknown>[]; dataKey: string; yAxisKey: string;
  colorFor?: (row: Record<string, unknown>) => string;
  labelFormatter: (v: number) => string; tooltipFormatter: (v: number) => string; expandedHeight?: boolean;
}) {
  const innerH = data.length * BAR_ROW_H + AXIS_H;
  const scrolls = !expandedHeight && data.length > MAX_VISIBLE;
  const maxH = scrolls ? MAX_VISIBLE * BAR_ROW_H + AXIS_H : innerH;
  return (
    <div style={{ overflowY: scrolls ? "auto" : "hidden", maxHeight: maxH }}>
      <ResponsiveContainer width="100%" height={innerH}>
        <BarChart layout="vertical" data={data} margin={{ left: 4, right: 56, top: 2, bottom: 2 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => labelFormatter(Number(v))} />
          <YAxis type="category" dataKey={yAxisKey} width={labelWidth(data, yAxisKey)} tick={<NoWrapTick />} tickMargin={4} interval={0} />
          <Tooltip formatter={(v) => tooltipFormatter(Number(v))} itemStyle={{ color: "#1e293b" }}
            contentStyle={{ fontSize: "12px", borderRadius: "6px", borderColor: "#e2e8f0" }} />
          <Bar dataKey={dataKey} radius={[0, 3, 3, 0]} barSize={13}
            label={{ position: "right", fontSize: 11, fill: "#475569", formatter: (v: number) => labelFormatter(Number(v)) }}>
            {data.map((row, i) => <Cell key={i} fill={colorFor ? colorFor(row) : "#1B2A41"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Pill({ text, color }: { text: string; color?: string }) {
  return <span className="inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap" style={{ background: color ?? "#64748b" }}>{text}</span>;
}
