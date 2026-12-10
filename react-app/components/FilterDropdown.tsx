"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";

interface FilterDropdownProps {
  label: string;
  options: string[];
  selected: string[];
  onChange: (v: string[]) => void;
  disabled?: boolean;
  displayFn?: (v: string) => string;
  available?: Set<string>;
}

export default function FilterDropdown({
  label, options, selected, onChange, disabled = false, displayFn, available,
}: FilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const fmt = useCallback((v: string) => displayFn ? displayFn(v) : v, [displayFn]);

  const isAvail = (o: string) => !available || available.has(o);
  // Group order: selected, then available, then unavailable. Array.sort is stable,
  // so the caller's option order (e.g. newest year-month first) holds within each group.
  const rank = (o: string) => (selected.includes(o) ? 0 : isAvail(o) ? 1 : 2);
  const filtered = options
    .filter((o) => fmt(o).toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => rank(a) - rank(b));
  const inputRef = useRef<HTMLInputElement>(null);

  const toggle = (v: string) => {
    onChange(selected.includes(v) ? selected.filter((s) => s !== v) : [...selected, v]);
    // Search → pick → search again: clear the query and keep focus in the box
    if (search) { setSearch(""); inputRef.current?.focus(); }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-md transition-colors ${
          disabled
            ? "text-slate-400 cursor-not-allowed"
            : selected.length > 0
            ? "bg-blue-50 text-blue-700 hover:bg-blue-100"
            : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        <span className="truncate">{label}</span>
        <span className="flex items-center gap-1 flex-shrink-0 ml-1">
          {selected.length > 0 && !disabled && (
            <span className="bg-blue-600 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center leading-none">
              {selected.length}
            </span>
          )}
          {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </span>
      </button>

      {open && !disabled && (
        <div className="absolute left-0 top-full mt-1 z-50 w-52 bg-white border border-slate-200 rounded-lg shadow-lg">
          {/* Search */}
          <div className="p-2 border-b border-slate-100">
            <input
              ref={inputRef}
              autoFocus
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search…"
              className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </div>

          {/* Options */}
          <div className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-xs text-slate-400">No results</p>
            ) : (
              filtered.map((opt) => {
                const avail = isAvail(opt);
                const checked = selected.includes(opt);
                const locked = !avail && !checked;
                return (
                <label
                  key={opt}
                  title={locked ? "No data for the current filter selection" : undefined}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs ${
                    locked ? "text-slate-300 cursor-not-allowed" : "cursor-pointer hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={locked}
                    onChange={() => toggle(opt)}
                    className="accent-blue-600 w-3 h-3 flex-shrink-0"
                  />
                  <span className="truncate">{fmt(opt)}</span>
                </label>
                );
              })
            )}
          </div>

          {/* Footer */}
          {selected.length > 0 && (
            <div className="border-t border-slate-100 px-3 py-1.5 flex justify-end">
              <button
                onClick={() => { onChange([]); setOpen(false); }}
                className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-500"
              >
                <X size={10} /> Clear
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
