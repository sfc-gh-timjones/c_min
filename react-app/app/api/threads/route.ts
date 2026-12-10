import { NextResponse } from "next/server";
import { THREADS_URL, ORIGIN_APP, sfHeaders, parseWithStringIds } from "@/lib/threads";

// GET /api/threads — this app's Cortex Agent threads, newest first
export async function GET() {
  const res = await fetch(`${THREADS_URL}?origin_application=${ORIGIN_APP}`, { headers: sfHeaders(), cache: "no-store" });
  const raw = await res.text();
  if (!res.ok) return NextResponse.json({ error: raw }, { status: res.status });
  const list: any[] = parseWithStringIds(raw);
  return NextResponse.json(
    list
      .filter((t) => t.thread_name) // unnamed = never got a first message
      .sort((a, b) => b.updated_on - a.updated_on)
      .map((t) => ({ id: t.thread_id, title: t.thread_name, updatedAt: t.updated_on })),
  );
}

// POST /api/threads — create a new thread
export async function POST() {
  const res = await fetch(THREADS_URL, {
    method: "POST", headers: sfHeaders(), body: JSON.stringify({ origin_application: ORIGIN_APP }),
  });
  const raw = await res.text();
  if (!res.ok) return NextResponse.json({ error: raw }, { status: res.status });
  return NextResponse.json({ id: parseWithStringIds(raw).thread_id });
}
