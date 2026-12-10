"use client";

import { useMemo, useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { FilterState } from "@/lib/types";
import { ChartCard, Empty, ErrorBanner, Kpi, Loading, ScrollBarChart, buildUrl, fmtCompact, fmtMonth, fmtNum, fmtX, useApi } from "@/components/ui";

type Row = Record<string, any>;
const ratio = (a: unknown, b: unknown) => (Number(b) ? Number(a) / Number(b) : null);

export default function OverviewDashboard({ filters }: { filters: FilterState }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const api = useApi<{ kpi: Row; trend: Row[]; service: Row[]; industry: Row[] }>(buildUrl("/api/overview", filters));
  const k = api.data?.kpi ?? {};

  const trend = useMemo(() => (api.data?.trend ?? []).map((r) => ({
    month: r.MONTH, Spend: Number(r.SPEND), Revenue: Number(r.REVENUE),
  })), [api.data]);
  const service = useMemo(() => (api.data?.service ?? []).map((r) => ({
    name: r.SERVICE_LINE, revenue: Number(r.REVENUE), roas: ratio(r.REVENUE, r.SPEND),
  })), [api.data]);
  const industry = useMemo(() => (api.data?.industry ?? []).map((r) => ({
    name: r.INDUSTRY, roas: ratio(r.REVENUE, r.SPEND) ?? 0,
  })), [api.data]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-base font-semibold text-slate-800">Agency Overview</h1>
        <span className="text-[11px] text-slate-400">Last ~24 months · ROAS = revenue / spend · synthetic data</span>
      </div>
      {api.error && <ErrorBanner error={api.error} retry={api.retry} />}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <Kpi label="Media spend" value={fmtCompact(k.SPEND)} />
        <Kpi label="Attributed revenue" value={fmtCompact(k.REVENUE)} />
        <Kpi label="ROAS" value={fmtX(ratio(k.REVENUE, k.SPEND))} color="#E4572E" />
        <Kpi label="CPA" value={ratio(k.SPEND, k.CONVERSIONS) == null ? "–" : `$${ratio(k.SPEND, k.CONVERSIONS)!.toFixed(0)}`} />
        <Kpi label="Leads" value={fmtNum(k.LEADS)} />
        <Kpi label="Impressions" value={fmtNum(k.IMPRESSIONS)} sub={`CTR ${ratio(k.CLICKS, k.IMPRESSIONS) == null ? "–" : (ratio(k.CLICKS, k.IMPRESSIONS)! * 100).toFixed(2) + "%"}`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard id="trend" title="Monthly spend vs. revenue" expanded={expanded} onToggle={setExpanded}>
          {api.loading && !trend.length ? <Loading /> : trend.length ? (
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
          ) : <Empty />}
        </ChartCard>

        <ChartCard id="service" title="Revenue by service line" expanded={expanded} onToggle={setExpanded}>
          {service.length ? (
            <ScrollBarChart data={service} dataKey="revenue" yAxisKey="name" expandedHeight={expanded === "service"}
              labelFormatter={fmtCompact} tooltipFormatter={fmtCompact} />
          ) : api.loading ? <Loading /> : <Empty />}
        </ChartCard>

        <ChartCard id="industry" title="ROAS by client industry" expanded={expanded} onToggle={setExpanded}>
          {industry.length ? (
            <ScrollBarChart data={industry} dataKey="roas" yAxisKey="name" expandedHeight={expanded === "industry"}
              colorFor={() => "#E4572E"} labelFormatter={(v) => v.toFixed(1) + "x"} tooltipFormatter={(v) => v.toFixed(2) + "x"} />
          ) : api.loading ? <Loading /> : <Empty />}
        </ChartCard>

        <ChartCard id="svcroas" title="ROAS by service line" expanded={expanded} onToggle={setExpanded}>
          {service.length ? (
            <ScrollBarChart data={service.map((s) => ({ name: s.name, roas: s.roas ?? 0 }))} dataKey="roas" yAxisKey="name"
              expandedHeight={expanded === "svcroas"} labelFormatter={(v) => v.toFixed(1) + "x"} tooltipFormatter={(v) => v.toFixed(2) + "x"} />
          ) : api.loading ? <Loading /> : <Empty />}
        </ChartCard>
      </div>
    </div>
  );
}
