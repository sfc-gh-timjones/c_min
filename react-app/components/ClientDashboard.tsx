"use client";

import { useMemo, useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { FilterState } from "@/lib/types";
import { ChartCard, Empty, ErrorBanner, Kpi, Loading, Pill, ScrollBarChart, TIER_COLORS, buildUrl, fmtCompact, fmtDate, fmtMonth, fmtX, useApi } from "@/components/ui";

type Row = Record<string, any>;

export default function ClientDashboard({ filters }: { filters: FilterState }) {
  const [client, setClient] = useState<string>("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const url = buildUrl("/api/clients", { ...filters, serviceLines: [], channelGroups: [], channels: [], years: [] }, client ? { client } : undefined);
  const api = useApi<{ clients: Row[]; trend: Row[]; mix: Row[] }>(url);
  const clients = api.data?.clients ?? [];
  const sel = clients.find((c) => c.CLIENT_NAME === client);

  const top = useMemo(() => clients.slice(0, 15).map((c) => ({ name: c.CLIENT_NAME, revenue: Number(c.REVENUE), tier: c.TIER })), [clients]);
  const trend = useMemo(() => (api.data?.trend ?? []).map((r) => ({ month: r.MONTH, Spend: Number(r.SPEND), Revenue: Number(r.REVENUE) })), [api.data]);
  const mix = useMemo(() => (api.data?.mix ?? []).map((r) => ({ name: r.CHANNEL_NAME, spend: Number(r.SPEND) })), [api.data]);

  const momentum = (c: Row) => {
    const p = Number(c.REVENUE_P90), l = Number(c.REVENUE_L90);
    return p ? (l - p) / p : null;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-base font-semibold text-slate-800">Client 360</h1>
        <span className="text-[11px] text-slate-400">Click a client row for its trend and channel mix</span>
      </div>
      {api.error && <ErrorBanner error={api.error} retry={api.retry} />}

      {sel ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          <Kpi label="Client" value={sel.CLIENT_NAME} sub={`${sel.INDUSTRY} · ${sel.REGION}`} />
          <Kpi label="Account lead" value={sel.ACCOUNT_LEAD} sub={`Client since ${fmtDate(sel.CLIENT_SINCE)}`} />
          <Kpi label="Contract value" value={fmtCompact(sel.ANNUAL_CONTRACT_VALUE)} sub={`${sel.TIER} tier`} />
          <Kpi label="Revenue" value={fmtCompact(sel.REVENUE)} sub={`Spend ${fmtCompact(sel.SPEND)}`} />
          <Kpi label="ROAS" value={fmtX(sel.ROAS)} color="#E4572E" />
          <Kpi label="Revenue L90 vs prior 90" value={momentum(sel) == null ? "–" : `${(momentum(sel)! * 100).toFixed(0)}%`}
            color={(momentum(sel) ?? 0) < 0 ? "#dc2626" : "#16a34a"} />
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard id="top" title="Top clients by revenue" expanded={expanded} onToggle={setExpanded}>
          {top.length ? (
            <ScrollBarChart data={top} dataKey="revenue" yAxisKey="name" expandedHeight={expanded === "top"}
              colorFor={(r) => TIER_COLORS[String(r.tier)] ?? "#1B2A41"} labelFormatter={fmtCompact} tooltipFormatter={fmtCompact} />
          ) : api.loading ? <Loading /> : <Empty />}
          <p className="text-[10px] text-slate-400 mt-2">Bar color = tier: Strategic (navy), Growth (orange), Core (grey).</p>
        </ChartCard>

        <ChartCard id="trend" title={sel ? `${sel.CLIENT_NAME}: monthly spend vs. revenue` : "Select a client to see its monthly trend"} expanded={expanded} onToggle={setExpanded}>
          {trend.length ? (
            <div style={{ height: expanded === "trend" ? 420 : 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ right: 16, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11, fill: "#64748b" }} />
                  <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11, fill: "#64748b" }} />
                  <Tooltip formatter={(v) => fmtCompact(Number(v))} labelFormatter={(l) => fmtMonth(String(l))} contentStyle={{ fontSize: "12px", borderRadius: "6px" }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="Revenue" stroke="#E4572E" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="Spend" stroke="#1B2A41" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <Empty label="Click a client in the table below." />}
        </ChartCard>

        {mix.length > 0 && (
          <ChartCard id="mix" title={`${client}: spend by channel`} expanded={expanded} onToggle={setExpanded}>
            <ScrollBarChart data={mix} dataKey="spend" yAxisKey="name" expandedHeight={expanded === "mix"} labelFormatter={fmtCompact} tooltipFormatter={fmtCompact} />
          </ChartCard>
        )}
      </div>

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-auto max-h-[420px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-500 text-left">
              <tr>{["Client", "Industry", "Tier", "Account lead", "Campaigns", "Spend", "Revenue", "ROAS", "Rev L90 vs prior"].map((h) => <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {clients.map((c) => {
                const m = momentum(c);
                return (
                  <tr key={c.CLIENT_ID} onClick={() => setClient(c.CLIENT_NAME)}
                    className={`border-t border-slate-100 cursor-pointer hover:bg-slate-50 ${c.CLIENT_NAME === client ? "bg-orange-50" : ""}`}>
                    <td className="px-3 py-1.5 font-medium text-slate-700">{c.CLIENT_NAME}</td>
                    <td className="px-3 py-1.5 text-slate-500">{c.INDUSTRY}</td>
                    <td className="px-3 py-1.5"><Pill text={c.TIER} color={TIER_COLORS[c.TIER]} /></td>
                    <td className="px-3 py-1.5 text-slate-500">{c.ACCOUNT_LEAD}</td>
                    <td className="px-3 py-1.5 text-right">{c.CAMPAIGNS}</td>
                    <td className="px-3 py-1.5 text-right">{fmtCompact(c.SPEND)}</td>
                    <td className="px-3 py-1.5 text-right">{fmtCompact(c.REVENUE)}</td>
                    <td className="px-3 py-1.5 text-right font-medium">{fmtX(c.ROAS)}</td>
                    <td className={`px-3 py-1.5 text-right ${m != null && m < 0 ? "text-red-600" : "text-green-600"}`}>{m == null ? "–" : `${(m * 100).toFixed(0)}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!clients.length && !api.loading && <Empty />}
          {api.loading && !clients.length && <Loading />}
        </div>
      </div>
    </div>
  );
}
