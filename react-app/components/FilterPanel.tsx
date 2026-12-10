"use client";

import { RotateCcw } from "lucide-react";
import FilterDropdown from "@/components/FilterDropdown";
import { FilterState, FilterOptions, EMPTY_FILTERS, Tab } from "@/lib/types";

interface FilterPanelProps {
  tab: Tab;
  options: FilterOptions;
  filters: FilterState;
  onChange: (f: FilterState) => void;
}

function hasActiveFilters(f: FilterState) {
  return Object.values(f).some((v) => (v as unknown[]).length > 0);
}

export default function FilterPanel({ tab, options, filters, onChange }: FilterPanelProps) {
  const set = <K extends keyof FilterState>(key: K, val: FilterState[K]) => onChange({ ...filters, [key]: val });
  const label = "px-1 pt-3 pb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider";

  return (
    <aside className="w-52 flex-shrink-0 bg-white border-r border-slate-200 flex flex-col overflow-y-auto">
      <div className="px-3 pt-4 pb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Filters</span>
        {hasActiveFilters(filters) && (
          <button onClick={() => onChange({ ...EMPTY_FILTERS })} className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-red-500">
            <RotateCcw size={10} /> Reset
          </button>
        )}
      </div>
      <div className="px-2 pb-4 flex flex-col gap-0.5">
        <p className={label}>Client</p>
        <FilterDropdown label="Industry" options={options.industries} selected={filters.industries} onChange={(v) => set("industries", v)} />
        <FilterDropdown label="Client Tier" options={options.tiers} selected={filters.tiers} onChange={(v) => set("tiers", v)} />
        {tab !== "clients" && (
          <>
            <p className={label}>Media</p>
            <FilterDropdown label="Service Line" options={options.serviceLines} selected={filters.serviceLines} onChange={(v) => set("serviceLines", v)} />
            <FilterDropdown label="Channel Group" options={options.channelGroups} selected={filters.channelGroups} onChange={(v) => set("channelGroups", v)} />
            <FilterDropdown label="Channel" options={options.channels} selected={filters.channels} onChange={(v) => set("channels", v)} />
            <p className={label}>Time</p>
            <FilterDropdown label="Year" options={options.years.map(String)} selected={filters.years.map(String)}
              onChange={(v) => set("years", v.map(Number))} />
          </>
        )}
        <p className="px-1 pt-3 text-[10px] leading-snug text-slate-400">
          {tab === "clients"
            ? "Client 360 uses industry and tier filters. Click a client to see its monthly trend and channel mix."
            : tab === "channels"
            ? "Campaign table respects industry and service line filters."
            : "ROAS = revenue / spend. All ratios are computed from summed totals."}
        </p>
      </div>
    </aside>
  );
}
