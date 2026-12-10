import { NextRequest } from "next/server";
import { SF_BASE, isId, THREADS_URL, sfHeaders } from "@/lib/threads";
import { tableToMd, chartToMd, extractSources, sourcesToMd, Source } from "@/lib/agentContent";

const AGENT_URL = `${SF_BASE}/api/v2/databases/${process.env.SF_DATABASE || "CUSTOMER_DEMOS"}/schemas/${process.env.SF_SCHEMA || "MIN"}/agents/${process.env.SF_AGENT || "MIN_AGENT"}:run`;

// Server-side conversation state via Cortex Agent threads: only the new user message is sent;
// Snowflake keeps (and compacts) the history. Large message IDs stay as strings throughout.
export async function POST(req: NextRequest) {
  const { threadId, parentId, message } = await req.json();
  if (!isId(threadId) || !isId(parentId) || typeof message !== "string" || !message.trim()) {
    return new Response(`data: ${JSON.stringify({ error: "Invalid chat request" })}\n\ndata: [DONE]\n\n`,
      { headers: { "Content-Type": "text/event-stream" } });
  }
  // First turn: name the thread after the question so it shows in history
  if (parentId === "0") {
    fetch(`${THREADS_URL}/${threadId}`, {
      method: "POST", headers: sfHeaders(),
      body: JSON.stringify({ thread_name: message.replace(/\s+/g, " ").slice(0, 80) }),
    }).catch(() => {});
  }

  const agentRes = await fetch(AGENT_URL, {
    method: "POST",
    headers: sfHeaders({ Accept: "text/event-stream" }),
    // IDs spliced in as raw digits: JSON.stringify of a Number would lose precision
    body: `{"thread_id":${threadId},"parent_message_id":${parentId},"messages":${JSON.stringify([
      { role: "user", content: [{ type: "text", text: message }] },
    ])}}`,
  });

  if (!agentRes.ok) {
    const err = await agentRes.text();
    return new Response(
      `data: ${JSON.stringify({ error: `Agent error ${agentRes.status}: ${err}` })}\n\ndata: [DONE]\n\n`,
      {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
        },
      }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const reader = agentRes.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let currentEvent = "";
      const textByContentIndex = new Map<number, string>();
      const sources: Source[] = [];
      let failed = false;

      function enqueue(payload: object) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      }

      function getFullText(): string {
        // Concatenate text in order of content_index (e.g. index 10 intro + index 12 analysis)
        const sortedIndices = Array.from(textByContentIndex.keys()).sort((a, b) => a - b);
        let full = "";
        for (const idx of sortedIndices) {
          full += textByContentIndex.get(idx) || "";
        }
        // Strip internal <answer> and </answer> tags if present; cited PDF pages go last
        return (full.replace(/<\/?answer>/gi, "").trim() + sourcesToMd(sources)).trim();
      }

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            if (trimmed.startsWith("event:")) {
              currentEvent = trimmed.slice(6).trim();
              continue;
            }

            if (!trimmed.startsWith("data:")) continue;
            const raw = trimmed.slice(5).trim();

            // Cortex Search results / citations carry DOC_IDs that encode PDF + page
            for (const src of extractSources(raw)) {
              if (!sources.some((x) => x.file === src.file && x.page === src.page)) sources.push(src);
            }
            if (currentEvent === "error") {
              failed = true;
              try { enqueue({ error: JSON.parse(raw).message ?? raw }); } catch { enqueue({ error: raw }); }
              continue;
            }

            // Persisted message IDs (regex keeps full precision); assistant id = next turn's parent
            if (currentEvent === "metadata") {
              const role = /"role"\s*:\s*"(\w+)"/.exec(raw)?.[1];
              const mid = /"message_id"\s*:\s*"?(\d+)/.exec(raw)?.[1];
              if (role === "assistant" && mid) enqueue({ assistantMessageId: mid });
              continue;
            }
            if (raw === "[DONE]") {
              const fullText = getFullText();
              if (fullText) enqueue({ text: fullText });
              enqueue({ done: true, ok: !failed });
              controller.close();
              return;
            }

            try {
              const parsed = JSON.parse(raw);

              // 1. Status messages
              if (currentEvent === "response.status" || parsed.status === "planning" || parsed.status === "executing_tools" || parsed.status === "executing_tool") {
                if (parsed.message) {
                  enqueue({ status: parsed.message });
                }
              }

              // 2. Tool use indicators
              if (currentEvent === "response.tool_use" || parsed.type === "tool_use") {
                const toolName = parsed.name || parsed.tool_use?.name || "data";
                enqueue({ status: `Consulting ${toolName}...` });
              }

              // 3. Tables / charts -> inline markdown at their content_index
              if (currentEvent === "response.table" || currentEvent === "response.chart") {
                const ci = typeof parsed.content_index === "number" ? parsed.content_index : textByContentIndex.size + 100;
                const md = currentEvent === "response.table" ? tableToMd(parsed) : chartToMd(parsed);
                if (md) {
                  textByContentIndex.set(ci, "\n\n" + md + "\n\n");
                  enqueue({ text: getFullText() });
                }
                continue;
              }

              // 4. Text deltas (streamed tokens: response.text.delta with parsed.text)
              if (currentEvent === "response.text.delta" && typeof parsed.text === "string") {
                const ci = typeof parsed.content_index === "number" ? parsed.content_index : 0;
                const prev = textByContentIndex.get(ci) || "";
                textByContentIndex.set(ci, prev + parsed.text);
                enqueue({ text: getFullText() });
              }

              // 5. Complete text snapshots (response.text with parsed.text)
              else if (currentEvent === "response.text" && typeof parsed.text === "string") {
                const ci = typeof parsed.content_index === "number" ? parsed.content_index : 0;
                textByContentIndex.set(ci, parsed.text);
                enqueue({ text: getFullText() });
              }

              // 6. Generic delta object format
              else if (parsed.delta?.content && Array.isArray(parsed.delta.content)) {
                const ci = typeof parsed.content_index === "number" ? parsed.content_index : 0;
                let chunk = "";
                for (const b of parsed.delta.content) {
                  if (b.type === "text" && b.text) chunk += b.text;
                  if (b.type === "chart" || b.type === "tool_result") enqueue({ block: b });
                }
                if (chunk) {
                  const prev = textByContentIndex.get(ci) || "";
                  textByContentIndex.set(ci, prev + chunk);
                  enqueue({ text: getFullText() });
                }
              }
            } catch {
              // skip malformed JSON
            }
          }
        }

        const fullText = getFullText();
        if (fullText) enqueue({ text: fullText });
        enqueue({ done: true, ok: !failed && fullText.length > 0 });
      } catch (err) {
        enqueue({ error: String(err) });
      } finally {
        reader.releaseLock();
        try { controller.close(); } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
