"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Bot, User, Loader2, Plus, History, Trash2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Message {
  role: "user" | "assistant";
  content: string;
}

// Cortex Agent thread (server-side history); ids are digit strings (exceed JS safe integers)
interface ThreadSummary {
  id: string;
  title: string;
  updatedAt: number;
}

const GREETING: Message = {
  role: "assistant",
  content:
    "Hi! I'm the MIN Assistant. Ask about client and campaign performance, ROAS and CPA by channel, service lines and team leads — or about KPI targets, attribution, onboarding SLAs and brand governance. I can also email you a summary.",
};

function fmtWhen(ts: number): string {
  const d = new Date(ts);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function ChatPanel({ onHistoryToggle, dashboardContext }: {
  onHistoryToggle?: (open: boolean) => void;
  dashboardContext?: string; // visible filter summary; only sent when the user opts in
}) {
  const [useContext, setUseContext] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  // Snowflake keeps the conversation: we track the thread and the assistant message to continue from
  const [threadId, setThreadId] = useState<string | null>(null);
  const [parentId, setParentId] = useState("0");
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [opening, setOpening] = useState(false);
  useEffect(() => { onHistoryToggle?.(showHistory); }, [showHistory, onHistoryToggle]);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (!input && inputRef.current) inputRef.current.style.height = ""; }, [input]);
  const [loading, setLoading] = useState(false);
  const [toolStatus, setToolStatus] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const busy = loading || opening;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function refreshThreads() {
    try {
      const r = await fetch("/api/threads", { cache: "no-store" });
      const d = await r.json();
      if (Array.isArray(d)) setThreads(d);
    } catch { /* keep current list */ }
  }
  useEffect(() => { refreshThreads(); }, []);
  useEffect(() => { if (showHistory) refreshThreads(); }, [showHistory]);

  function newChat() {
    if (busy) return;
    setThreadId(null);
    setParentId("0");
    setMessages([GREETING]);
    setInput("");
  }

  async function openChat(t: ThreadSummary) {
    if (busy || t.id === threadId) return;
    setOpening(true);
    try {
      const d = await (await fetch(`/api/threads/${t.id}`, { cache: "no-store" })).json();
      if (d.error) throw new Error(d.error);
      setThreadId(t.id);
      setParentId(d.parentId ?? "0");
      setMessages([GREETING, ...(d.messages ?? [])]);
    } catch (err) {
      setMessages([GREETING, { role: "assistant", content: `Couldn't load that chat: ${err}` }]);
    } finally {
      setOpening(false);
    }
  }

  async function deleteChat(id: string) {
    setThreads((prev) => prev.filter((t) => t.id !== id));
    await fetch(`/api/threads/${id}`, { method: "DELETE" }).catch(() => {});
    if (id === threadId) newChat();
  }

  async function send() {
    const text = input.trim();
    if (!text || busy) return;

    // Opt-in: prefix the question with the dashboard's current filters (shown in the bubble too)
    const ctx = useContext && dashboardContext ? dashboardContext : "";
    const outgoing = ctx ? `[Dashboard context: ${ctx}]\n${text}` : text;
    const userMsg: Message = { role: "user", content: outgoing };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setToolStatus(null);

    // Append a placeholder assistant message we'll update as SSE arrives
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    try {
      // Lazily create the Snowflake thread on the first question
      let tid = threadId;
      if (!tid) {
        const t = await (await fetch("/api/threads", { method: "POST" })).json();
        if (!t.id) throw new Error(t.error || "could not create thread");
        tid = t.id as string;
        setThreadId(tid);
      }
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId: tid, parentId, message: outgoing }),
      });
      // Only continue from this assistant turn once it completes successfully
      let pendingParent: string | null = null;

      if (!res.body) throw new Error("No response stream");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = ""; // retain incomplete lines across network chunks

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        // Accumulate decoded bytes; only process complete \n-terminated lines
        sseBuffer += decoder.decode(value, { stream: true });
        const lines = sseBuffer.split("\n");
        sseBuffer = lines.pop() ?? ""; // keep last (potentially incomplete) line

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") continue;
          try {
            const parsed = JSON.parse(data);
            if (parsed.error) {
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  role: "assistant",
                  content: `Error: ${parsed.error}`,
                };
                return updated;
              });
            }
            if (parsed.assistantMessageId) pendingParent = parsed.assistantMessageId;
            if (parsed.done && parsed.ok && pendingParent) setParentId(pendingParent);
            if (parsed.status) {
              setToolStatus(parsed.status);
            }
            // block = data_to_chart or other non-text tool result
            if (parsed.block) {
              setToolStatus(null);
              setMessages((prev) => {
                const updated = [...prev];
                const current = updated[updated.length - 1].content;
                const notice = current.endsWith("chart")
                  ? ""
                  : "\n\n*(Chart generated — open Snowflake Intelligence for interactive view)*";
                updated[updated.length - 1] = {
                  role: "assistant",
                  content: current + notice,
                };
                return updated;
              });
            }
            if (parsed.text !== undefined) {
              setToolStatus(null);
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  role: "assistant",
                  content: parsed.text,
                };
                return updated;
              });
            }
          } catch {
            // skip malformed line
          }
        }
      }
    } catch (err) {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: `Sorry, something went wrong: ${err}`,
        };
        return updated;
      });
    } finally {
      setLoading(false);
      setToolStatus(null);
      refreshThreads();
    }
  }

  return (
    <div className="flex h-full bg-white border-l border-slate-200">
    <div className="flex flex-col flex-1 min-w-0">
      {/* Header */}
      <div className={`pl-4 ${showHistory ? "pr-3" : "pr-10"} py-3 border-b border-slate-200 bg-slate-50`}>
        <div className="flex items-center gap-2">
          <Bot size={18} className="text-blue-600" />
          <span className="text-sm font-semibold text-slate-700">MIN Assistant</span>
          <span className="ml-auto text-xs text-slate-400">Powered by Snowflake Agents</span>
          <button onClick={newChat} disabled={busy} title="New chat"
            className="ml-2 p-1 rounded text-slate-500 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-40">
            <Plus size={16} />
          </button>
          <button onClick={() => setShowHistory((v) => !v)} title={showHistory ? "Hide chat history" : "Show chat history"}
            className={`p-1 rounded hover:bg-slate-200 ${showHistory ? "text-blue-600 bg-slate-200" : "text-slate-500 hover:text-slate-700"}`}>
            <History size={16} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
          >
            <div
              className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-white text-xs ${
                msg.role === "user" ? "bg-blue-600" : "bg-slate-600"
              }`}
            >
              {msg.role === "user" ? <User size={14} /> : <Bot size={14} />}
            </div>
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                msg.role === "user"
                  ? "bg-blue-600 text-white whitespace-pre-wrap"
                  : "bg-slate-100 text-slate-800 chat-md overflow-x-auto"
              }`}
            >
              {msg.content ? (
                msg.role === "assistant" ? (
                  <>
                    <ReactMarkdown remarkPlugins={[remarkGfm]}
                      components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" className="text-blue-700 underline">{children}</a> }}>
                      {msg.content}
                    </ReactMarkdown>
                    {/* Agent still working after partial text (e.g. another tool call) */}
                    {loading && i === messages.length - 1 && toolStatus && (
                      <span className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Loader2 size={12} className="animate-spin flex-shrink-0" />
                        {toolStatus}
                      </span>
                    )}
                  </>
                ) : msg.content
              ) : (loading && i === messages.length - 1 ? (
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Loader2 size={14} className="animate-spin flex-shrink-0" />
                  {toolStatus || "Thinking…"}
                </span>
              ) : "")}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-slate-200">
        {dashboardContext && (
          <label className="flex items-start gap-1.5 mb-2 text-[11px] text-slate-500 cursor-pointer select-none">
            <input type="checkbox" className="mt-0.5" checked={useContext} onChange={(e) => setUseContext(e.target.checked)} />
            <span>Include dashboard filters: <span className="text-slate-700">{dashboardContext}</span></span>
          </label>
        )}
        <form
          className="flex gap-2 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {/* 2-line wrapping input; Enter sends, Shift+Enter adds a newline */}
          <textarea
            ref={inputRef}
            rows={2}
            className="flex-1 text-sm leading-5 border border-slate-300 rounded-lg px-3 py-2 resize-none overflow-y-auto max-h-32 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Ask about runway, pipeline, publications, IP or policies…"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              const el = e.target;
              el.style.height = "auto";
              el.style.height = `${Math.min(Math.max(el.scrollHeight, 58), 128)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!loading && input.trim()) send();
              }
            }}
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </form>
      </div>
    </div>

      {/* Far right: chat history */}
      {showHistory && (
        <aside className="w-60 flex-shrink-0 flex flex-col border-l border-slate-200 bg-slate-50">
          <div className="pl-3 pr-10 py-3 border-b border-slate-200">
            <span className="text-sm font-semibold text-slate-700">History</span>
            <p className="text-[10px] text-slate-400 leading-tight mt-0.5">Shared demo history (all viewers)</p>
          </div>
          <div className="flex-1 overflow-y-auto py-1">
            {threads.length === 0 && (
              <p className="px-3 py-4 text-xs text-slate-400">No saved chats yet.</p>
            )}
            {opening && (
              <p className="px-3 py-2 flex items-center gap-1.5 text-xs text-slate-500">
                <Loader2 size={12} className="animate-spin" /> Loading chat…
              </p>
            )}
            {threads.map((s) => (
              <div key={s.id} onClick={() => openChat(s)}
                className={`group mx-1 px-2 py-2 rounded cursor-pointer flex items-start gap-2 ${
                  s.id === threadId ? "bg-blue-100" : "hover:bg-slate-200"
                } ${busy ? "opacity-50 pointer-events-none" : ""}`}>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-700 truncate">{s.title}</p>
                  <p className="text-[11px] text-slate-400">{fmtWhen(s.updatedAt)}</p>
                </div>
                <button onClick={(e) => { e.stopPropagation(); deleteChat(s.id); }} title="Delete chat"
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500">
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
