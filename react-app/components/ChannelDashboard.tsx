"use client";

import { useMemo, useState } from "react";
import { FilterState } from "@/lib/types";
import { ChartCard, Empty, ErrorBanner, Kpi, Loading, Pill, ScrollBarChart, GROUP_COLORS, buildUrl, fmtCompact, fmtX, useApi } from "@/components/ui";

type Row = Record<string, any>;

function status(r: Row): { text: string; color: string } {
  const roas = Number(r.ROAS);
  if (r.TARGET_ROAS == null) return { text: "n/a", color: "#94a3b8" };
  if (roas >= r.TARGET_ROAS) return { text: "On target", color: "#16a34a" };
  if (roas >= r.FLOOR_ROAS) return { text: "On watch", color: "#f59e0b" };
  return { text: "Below floor", color: "#dc2626" };
}

export default function ChannelDashboard({ filters }: { filters: FilterState }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"All" | "Active" | "Completed">("Active");
  const api = useApi<{ channels: Row[]; campaigns: Row[] }>(buildUrl("/api/channels", filters));

  const channels = useMemo(() => (api.data?.channels ?? []).map((c): Row => ({
    ...c, ROAS: Number(c.SPEND) ? Number(c.REVENUE) / Number(c.SPEND) : 0,
    CPA: Number(c.CONVERSIONS) ? Number(c.SPEND) / Number(c.CONVERSIONS) : null,
  })).sort((a, b) => b.ROAS - a.ROAS), [api.data]);
  const campaigns = (api.data?.campaigns ?? []).filter((c) => statusFilter === "All" || c.STATUS === statusFilter);
  const below = channels.filter((c) => status(c).text === "Below floor").length;
  const watch = channels.filter((c) => status(c).text === "On watch").length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-base font-semibold text-slate-800">Channels &amp; Campaigns</h1>
        <span className="text-[11px] text-slate-400">Targets and floors from the Campaign Measurement &amp; KPI Playbook (MIN-MKT-021)</span>
      </div>
      {api.error && <ErrorBanner error={api.error} retry={api.retry} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Channels" value={String(channels.length)} />
        <Kpi label="Below ROAS floor" value={String(below)} color={below ? "#dc2626" : undefined} />
        <Kpi label="On watch" value={String(watch)} color={watch ? "#f59e0b" : undefined} />
        <Kpi label="Campaigns shown" value={String(campaigns.length)} sub={`Status: ${statusFilter}`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard id="roas" title="ROAS by channel" expanded={expanded} onToggle={setExpanded}>
          {channels.length ? (
            <ScrollBarChart data={channels.map((c) => ({ name: c.CHANNEL_NAME, roas: c.ROAS, group: c.CHANNEL_GROUP }))} dataKey="roas" yAxisKey="name"
              expandedHeight={expanded === "roas"} colorFor={(r) => GROUP_COLORS[String(r.group)] ?? "#1B2A41"}
              labelFormatter={(v) => v.toFixed(1) + "x"} tooltipFormatter={(v) => v.toFixed(2) + "x"} />
          ) : api.loading ? <Loading /> : <Empty />}
          <p className="text-[10px] text-slate-400 mt-2">Color = channel group: Paid (navy), Owned (orange), Earned (teal).</p>
        </ChartCard>

        <ChartCard id="spend" title="Spend by channel" expanded={expanded} onToggle={setExpanded}>
          {channels.length ? (
            <ScrollBarChart data={[...channels].sort((a, b) => Number(b.SPEND) - Number(a.SPEND)).map((c) => ({ name: c.CHANNEL_NAME, spend: Number(c.SPEND), group: c.CHANNEL_GROUP }))}
              dataKey="spend" yAxisKey="name" expandedHeight={expanded === "spend"} colorFor={(r) => GROUP_COLORS[String(r.group)] ?? "#1B2A41"}
              labelFormatter={fmtCompact} tooltipFormatter={fmtCompact} />
          ) : api.loading ? <Loading /> : <Empty />}
        </ChartCard>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-2 text-xs font-semibold text-slate-600 border-b border-slate-100">Channel scorecard vs. playbook</div>
        <div className="overflow-auto max-h-[360px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-500 text-left">
              <tr>{["Channel", "Group", "Spend", "Revenue", "ROAS", "Target", "Floor", "CPA", "Status"].map((h) => <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {channels.map((c) => {
                const s = status(c);
                return (
                  <tr key={c.CHANNEL_NAME} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 font-medium text-slate-700">{c.CHANNEL_NAME}</td>
                    <td className="px-3 py-1.5 text-slate-500">{c.CHANNEL_GROUP}</td>
                    <td className="px-3 py-1.5 text-right">{fmtCompact(c.SPEND)}</td>
                    <td className="px-3 py-1.5 text-right">{fmtCompact(c.REVENUE)}</td>
                    <td className="px-3 py-1.5 text-right font-medium">{fmtX(c.ROAS)}</td>
                    <td className="px-3 py-1.5 text-right">{c.TARGET_ROAS != null ? fmtX(c.TARGET_ROAS) : "–"}</td>
                    <td className="px-3 py-1.5 text-right">{c.FLOOR_ROAS != null ? fmtX(c.FLOOR_ROAS) : "–"}</td>
                    <td className="px-3 py-1.5 text-right">{c.CPA == null ? "–" : `$${Number(c.CPA).toFixed(0)}`}</td>
                    <td className="px-3 py-1.5"><Pill text={s.text} color={s.color} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-600">Campaigns (lowest ROAS first)</span>
          <div className="flex gap-1">
            {(["Active", "Completed", "All"] as const).map((s) => (
              <button key={s} onClick={() => setStatusFilter(s)}
                className={`px-2 py-0.5 rounded text-[11px] ${statusFilter === s ? "bg-[#1B2A41] text-white" : "text-slate-500 hover:bg-slate-100"}`}>{s}</button>
            ))}
          </div>
        </div>
        <div className="overflow-auto max-h-[420px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-500 text-left">
              <tr>{["Campaign", "Client", "Service line", "Objective", "Lead", "Budget", "Spend", "Revenue", "ROAS"].map((h) => <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.CAMPAIGN_NAME} className="border-t border-slate-100">
                  <td className="px-3 py-1.5 font-medium text-slate-700 max-w-[260px] truncate" title={c.CAMPAIGN_NAME}>{c.CAMPAIGN_NAME}</td>
                  <td className="px-3 py-1.5 text-slate-500">{c.CLIENT_NAME}</td>
                  <td className="px-3 py-1.5 text-slate-500">{c.SERVICE_LINE}</td>
                  <td className="px-3 py-1.5 text-slate-500">{c.OBJECTIVE}</td>
                  <td className="px-3 py-1.5 text-slate-500">{c.CAMPAIGN_LEAD}</td>
                  <td className="px-3 py-1.5 text-right">{fmtCompact(c.BUDGET)}</td>
                  <td className="px-3 py-1.5 text-right">{fmtCompact(c.SPEND)}</td>
                  <td className="px-3 py-1.5 text-right">{fmtCompact(c.REVENUE)}</td>
                  <td className={`px-3 py-1.5 text-right font-medium ${Number(c.ROAS) < 2 ? "text-red-600" : ""}`}>{fmtX(c.ROAS)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!campaigns.length && !api.loading && <Empty />}
        </div>
      </div>
    </div>
  );
}
