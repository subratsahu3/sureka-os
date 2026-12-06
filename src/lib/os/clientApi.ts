import {
  buildLocalIntelligentResponse,
  type ChatPayloadMessage,
} from "@/lib/chat/localEngine";

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";

export function withBasePath(path: string): string {
  if (!path.startsWith("/") || !BASE_PATH) return path;
  if (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}

export type EngineMode = "openai" | "gemini" | "local";

export interface StreamChatOptions {
  messages: ChatPayloadMessage[];
  model: string;
  openAiKey?: string;
  geminiKey?: string;
  signal?: AbortSignal;
  onDelta: (delta: string, mode: EngineMode) => void;
}

async function consumeSSE(
  body: ReadableStream<Uint8Array>,
  fallbackMode: EngineMode,
  onDelta: (delta: string, mode: EngineMode) => void,
  parseLine: (dataStr: string) => { delta?: string; mode?: EngineMode; error?: string } | null
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const dataStr = trimmed.slice(5).trim();
      if (dataStr === "[DONE]") return;
      const parsed = parseLine(dataStr);
      if (!parsed) continue;
      if (parsed.error) {
        onDelta(`\n\n> Error: ${parsed.error}`, parsed.mode ?? fallbackMode);
      } else if (parsed.delta) {
        onDelta(parsed.delta, parsed.mode ?? fallbackMode);
      }
    }
  }
}

async function streamLocalInBrowser(
  messages: ChatPayloadMessage[],
  model: string,
  signal: AbortSignal | undefined,
  onDelta: (delta: string, mode: EngineMode) => void
) {
  const reply = buildLocalIntelligentResponse(messages, model);
  const tokens = reply.match(/(\S+\s*|\n)/g) ?? [reply];
  for (const tok of tokens) {
    if (signal?.aborted) break;
    onDelta(tok, "local");
    await new Promise((r) => setTimeout(r, tok.includes("\n") ? 18 : 10));
  }
}

export async function streamSenkuChat({
  messages,
  model,
  openAiKey,
  geminiKey,
  signal,
  onDelta,
}: StreamChatOptions): Promise<void> {
  if (!IS_STATIC_EXPORT) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (openAiKey?.trim()) headers["x-openai-key"] = openAiKey.trim();
      if (geminiKey?.trim()) headers["x-gemini-key"] = geminiKey.trim();

      const resp = await fetch(withBasePath("/api/chat"), {
        method: "POST",
        headers,
        body: JSON.stringify({ messages, model }),
        signal,
      });

      if (resp.ok && resp.body) {
        await consumeSSE(resp.body, "local", onDelta, (dataStr) => {
          try {
            return JSON.parse(dataStr);
          } catch {
            return null;
          }
        });
        return;
      }

      if (resp.status !== 404 && resp.status !== 405) {
        let serverErr = `Request failed (${resp.status})`;
        try {
          const errJson = await resp.json();
          if (errJson?.error) serverErr = errJson.error;
        } catch {
          // Ignore
        }
        throw new Error(serverErr);
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") throw err;
      if (
        err instanceof Error &&
        !err.message.includes("Failed to fetch") &&
        !err.message.includes("404")
      ) {
        throw err;
      }
    }
  }

  // Static host / GitHub Pages fallback: call BYOK directly or local Senku Neural engine
  if (model !== "senku-local" && openAiKey?.trim()) {
    const mappedModel = model === "senku-local" ? "gpt-4o-mini" : model;
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openAiKey.trim()}`,
      },
      body: JSON.stringify({
        model: mappedModel,
        messages: [
          {
            role: "system",
            content:
              "You are Senku AI running inside Sureka OS. Respond clearly with clean Markdown.",
          },
          ...messages,
        ],
        stream: true,
      }),
      signal,
    });
    if (!upstream.ok || !upstream.body) {
      throw new Error(`OpenAI API error (${upstream.status})`);
    }
    await consumeSSE(upstream.body, "openai", onDelta, (dataStr) => {
      try {
        const parsed = JSON.parse(dataStr);
        const delta = parsed?.choices?.[0]?.delta?.content;
        return typeof delta === "string" ? { delta, mode: "openai" } : null;
      } catch {
        return null;
      }
    });
    return;
  }

  if (model !== "senku-local" && geminiKey?.trim()) {
    const contents = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=${encodeURIComponent(geminiKey.trim())}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: "You are Senku AI inside Sureka OS. Respond cleanly in Markdown." }],
          },
          contents,
        }),
        signal,
      }
    );
    if (!upstream.ok || !upstream.body) {
      throw new Error(`Gemini API error (${upstream.status})`);
    }
    await consumeSSE(upstream.body, "gemini", onDelta, (dataStr) => {
      try {
        const parsed = JSON.parse(dataStr);
        const text = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
        return typeof text === "string" ? { delta: text, mode: "gemini" } : null;
      } catch {
        return null;
      }
    });
    return;
  }

  await streamLocalInBrowser(messages, model, signal, onDelta);
}

export interface WebSearchResultItem {
  title: string;
  snippet: string;
  url: string;
  source: string;
}

export async function searchWebWithFallback(
  q: string
): Promise<WebSearchResultItem[]> {
  if (!IS_STATIC_EXPORT) {
    try {
      const res = await fetch(withBasePath(`/api/search?q=${encodeURIComponent(q)}`));
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.results)) return data.results;
      }
    } catch {
      // Fall back to direct browser search
    }
  }

  const results: WebSearchResultItem[] = [];
  try {
    const wikiRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=opensearch&origin=*&search=${encodeURIComponent(q)}&limit=6&namespace=0&format=json`
    );
    if (wikiRes.ok) {
      const data = (await wikiRes.json()) as [string, string[], string[], string[]];
      const titles = data[1] ?? [];
      const descs = data[2] ?? [];
      const urls = data[3] ?? [];
      for (let i = 0; i < titles.length; i++) {
        results.push({
          title: titles[i],
          snippet: descs[i] || `Wikipedia article for ${titles[i]}`,
          url: urls[i],
          source: "Wikipedia",
        });
      }
    }
  } catch {
    // Ignore
  }

  try {
    const ddgRes = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`
    );
    if (ddgRes.ok) {
      const ddg = await ddgRes.json();
      if (ddg.AbstractText && ddg.AbstractURL) {
        results.unshift({
          title: ddg.Heading || q,
          snippet: ddg.AbstractText,
          url: ddg.AbstractURL,
          source: ddg.AbstractSource || "DuckDuckGo Instant",
        });
      }
    }
  } catch {
    // Ignore
  }

  return results;
}
