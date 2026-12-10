import { NextRequest, NextResponse } from "next/server";
import { THREADS_URL, sfHeaders, parseWithStringIds, isId } from "@/lib/threads";
import { tableToMd, extractSources, sourcesToMd } from "@/lib/agentContent";

type Ctx = { params: Promise<{ id: string }> };

// Assistant payload -> markdown (text + tables; thinking/tool internals skipped)
function payloadToText(payload: any): string {
  const items: any[] = Array.isArray(payload?.content) ? payload.content : [];
  return items
    .map((c) => (c.type === "text" ? c.text ?? "" : c.type === "table" ? "\n\n" + tableToMd(c.table ?? c) + "\n\n" : ""))
    .join("")
    .replace(/<\/?answer>/gi, "")
    .trim() + sourcesToMd(extractSources(JSON.stringify(payload ?? {})));
}

// GET /api/threads/:id - messages (oldest first) + assistant message id to continue from
export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  if (!isId(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });

  const all: any[] = [];
  let cursor = "";
  for (let page = 0; page < 10; page++) {
    const url = `${THREADS_URL}/${id}?message_type=conversation&page_size=100${cursor ? `&last_message_id=${cursor}` : ""}`;
    const res = await fetch(url, { headers: sfHeaders(), cache: "no-store" });
    const raw = await res.text();
    if (!res.ok) return NextResponse.json({ error: raw }, { status: res.status });
    const batch: any[] = parseWithStringIds(raw).messages ?? [];
    all.push(...batch);
    if (batch.length < 100) break;
    cursor = batch[batch.length - 1].message_id;
  }

  all.reverse(); // API returns newest first
  const messages: { role: string; content: string }[] = [];
  let parentId = "0";
  for (const m of all) {
    let payload: any;
    try { payload = typeof m.message_payload === "string" ? JSON.parse(m.message_payload) : m.message_payload; } catch { continue; }
    if (m.role === "user") {
      const text = (payload?.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
      if (text) messages.push({ role: "user", content: text });
    } else if (m.role === "assistant" && payload?.status !== "failed") {
      messages.push({ role: "assistant", content: payloadToText(payload) });
      parentId = m.message_id; // continue from the last successful assistant message
    }
  }
  return NextResponse.json({ messages, parentId });
}

// POST /api/threads/:id { name } - rename
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  if (!isId(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const { name } = await req.json();
  const res = await fetch(`${THREADS_URL}/${id}`, {
    method: "POST", headers: sfHeaders(), body: JSON.stringify({ thread_name: String(name ?? "").slice(0, 100) }),
  });
  return NextResponse.json({ ok: res.ok }, { status: res.ok ? 200 : res.status });
}

// DELETE /api/threads/:id
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  if (!isId(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const res = await fetch(`${THREADS_URL}/${id}`, { method: "DELETE", headers: sfHeaders() });
  return NextResponse.json({ ok: res.ok }, { status: res.ok ? 200 : res.status });
}
