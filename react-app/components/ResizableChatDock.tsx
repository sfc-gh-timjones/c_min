"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { MessageSquare, PanelRightClose } from "lucide-react";

const MIN_W = 280;
const MAX_W = 830; // ~15% more than the original 720 px cap
const DEFAULT_W = 340;
const COLLAPSE_SNAP = 200; // dragging narrower than this collapses the panel
const STORAGE_KEY = "chatDock";

// Right-hand dock: drag the left edge to resize, collapse to a slim rail, click the rail to reopen.
// Children stay mounted while collapsed so the conversation is preserved.
// `extraWidth` lets the child widen the dock (e.g. the chat-history column) without shrinking the chat itself.
export default function ResizableChatDock({ children }: { children: (setExtraWidth: (px: number) => void) => React.ReactNode }) {
  const [width, setWidth] = useState(DEFAULT_W);
  const [extraWidth, setExtraWidth] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; w: number } | null>(null);

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (typeof s.width === "number") setWidth(Math.min(MAX_W, Math.max(MIN_W, s.width)));
      if (typeof s.collapsed === "boolean") setCollapsed(s.collapsed);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ width, collapsed }));
  }, [width, collapsed]);

  const onPointerMove = useCallback((e: PointerEvent) => {
    if (!startRef.current) return;
    // Handle is on the left edge, so dragging left widens the panel (extra width excluded)
    const next = startRef.current.w + (startRef.current.x - e.clientX);
    if (next < COLLAPSE_SNAP) { setCollapsed(true); return; }
    setCollapsed(false);
    setWidth(Math.min(MAX_W, Math.max(MIN_W, next)));
  }, []);

  const stopDrag = useCallback(() => {
    startRef.current = null;
    setDragging(false);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  useEffect(() => {
    if (!dragging) return;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", stopDrag);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", stopDrag);
    };
  }, [dragging, onPointerMove, stopDrag]);

  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    startRef.current = { x: e.clientX, w: collapsed ? 0 : width };
    setDragging(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  return (
    <div
      className="relative flex-shrink-0 flex h-full"
      style={{ width: collapsed ? 40 : width + extraWidth, transition: dragging ? "none" : "width 150ms ease" }}
    >
      {/* Drag handle on the left edge (double-click resets width) */}
      <div
        onPointerDown={startDrag}
        onDoubleClick={() => { setCollapsed(false); setWidth(DEFAULT_W); }}
        title="Drag to resize · double-click to reset"
        className={`absolute left-0 top-0 h-full w-1.5 -ml-0.5 z-20 cursor-col-resize transition-colors ${
          dragging ? "bg-blue-500" : "hover:bg-blue-300"
        }`}
      />

      {/* Collapsed rail */}
      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          title="Open Snowflake Agent chat"
          className="w-full h-full flex flex-col items-center gap-3 pt-4 bg-white border-l border-slate-200 text-slate-500 hover:text-blue-600 hover:bg-slate-50"
        >
          <MessageSquare size={16} />
          <span className="text-[11px] font-medium tracking-wide [writing-mode:vertical-rl] rotate-180">
            Ask the Agent
          </span>
        </button>
      )}

      {/* Expanded panel: hidden (not unmounted) when collapsed */}
      <div className={`relative flex-1 min-w-0 flex flex-col ${collapsed ? "hidden" : ""}`}>
        <button
          onClick={() => setCollapsed(true)}
          title="Collapse chat"
          className="absolute top-3 right-3 z-10 p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
        >
          <PanelRightClose size={14} />
        </button>
        {children(setExtraWidth)}
      </div>
    </div>
  );
}
