"use client";

import { useState, useEffect } from "react";
import OverviewDashboard from "@/components/OverviewDashboard";
import ClientDashboard from "@/components/ClientDashboard";
import ChannelDashboard from "@/components/ChannelDashboard";
import ChatPanel from "@/components/ChatPanel";
import ResizableChatDock from "@/components/ResizableChatDock";
import FilterPanel from "@/components/FilterPanel";
import { FilterState, FilterOptions, EMPTY_FILTERS, Tab } from "@/lib/types";

const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Agency Overview" },
  { key: "clients", label: "Client 360" },
  { key: "channels", label: "Channels & Campaigns" },
];

function contextSummary(f: FilterState): string {
  const parts: string[] = [];
  const add = (label: string, v: (string | number)[]) => { if (v.length) parts.push(`${label} = ${v.join(", ")}`); };
  add("Industry", f.industries); add("Tier", f.tiers); add("Service line", f.serviceLines);
  add("Channel group", f.channelGroups); add("Channel", f.channels); add("Year", f.years);
  return parts.join("; ");
}

export default function Home() {
  const [tab, setTab] = useState<Tab>("overview");
  const [filters, setFilters] = useState<FilterState>({ ...EMPTY_FILTERS });
  const [options, setOptions] = useState<FilterOptions>({ ...EMPTY_FILTERS });
  const [optError, setOptError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/filter-options").then((r) => r.json()).then((d) => {
      if (d.error) setOptError(d.error); else setOptions((o) => ({ ...o, ...d }));
    }).catch((e) => setOptError(String(e)));
  }, []);

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-sm overflow-hidden">
      <FilterPanel tab={tab} options={options} filters={filters} onChange={setFilters} />

      <div className="flex flex-col flex-1 min-w-0">
        <header className="flex items-center px-6 py-3 bg-white border-b border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-[#1B2A41] flex items-center justify-center text-white font-bold text-xs">MIN</div>
            <div>
              <p className="font-semibold text-slate-800 text-sm">MIN Marketing Intelligence</p>
              <p className="text-xs text-slate-500">Client, campaign and channel performance · synthetic demo data</p>
            </div>
          </div>
          <nav className="ml-8 flex gap-1">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => setTab(t.key)}
                className={`px-4 py-1.5 rounded text-xs font-medium transition-colors ${tab === t.key ? "bg-[#1B2A41] text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                {t.label}
              </button>
            ))}
          </nav>
          <div className="ml-auto hidden 2xl:flex items-center gap-4">
            <span className="text-xs text-slate-400">Semantic View · Cortex Search · Cortex Agent</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-6 py-5">
          {optError && <p className="mb-3 text-xs text-red-600">Filter options failed to load: {optError.slice(0, 200)}</p>}
          {tab === "overview" && <OverviewDashboard filters={filters} />}
          {tab === "clients" && <ClientDashboard filters={filters} />}
          {tab === "channels" && <ChannelDashboard filters={filters} />}
        </main>
      </div>

      <ResizableChatDock>
        {(setExtraWidth) => (
          <ChatPanel onHistoryToggle={(open) => setExtraWidth(open ? 240 : 0)} dashboardContext={contextSummary(filters)} />
        )}
      </ResizableChatDock>
    </div>
  );
}
