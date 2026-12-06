import { NextRequest } from "next/server";
import {
  buildLocalIntelligentResponse,
  type ChatPayloadMessage,
} from "@/lib/chat/localEngine";

interface ChatRequestBody {
  messages: ChatPayloadMessage[];
  model?: string;
}

function createSSEStream(
  generator: (send: (payload: object) => void) => Promise<void>
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      const send = (payload: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };
      try {
        await generator(send);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Streaming error";
        send({ error: message });
      } finally {
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      }
    },
  });
}

async function streamFromOpenAI(
  apiKey: string,
  model: string,
  messages: ChatPayloadMessage[]
): Promise<Response> {
  const mappedModel = model === "senku-local" ? "gpt-4o-mini" : model;
  const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: mappedModel,
      messages: [
        {
          role: "system",
          content:
            "You are Senku AI running inside Sureka OS, a lightweight web desktop OS. Respond clearly with clean Markdown and fenced code blocks when helpful.",
        },
        ...messages,
      ],
      stream: true,
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    throw new Error(`OpenAI API error (${upstream.status}): ${errText.slice(0, 140)}`);
  }

  const stream = createSSEStream(async (send) => {
    const reader = upstream.body!.getReader();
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
        try {
          const parsed = JSON.parse(dataStr);
          const delta = parsed?.choices?.[0]?.delta?.content;
          if (typeof delta === "string" && delta.length > 0) {
            send({ delta, mode: "openai" });
          }
        } catch {
          // Ignore partial SSE JSON frames
        }
      }
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

async function streamFromGemini(
  apiKey: string,
  messages: ChatPayloadMessage[]
): Promise<Response> {
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const upstream = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: "You are Senku AI, a helpful AI assistant inside Sureka OS. Respond cleanly in Markdown.",
            },
          ],
        },
        contents,
      }),
    }
  );

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    throw new Error(`Gemini API error (${upstream.status}): ${errText.slice(0, 140)}`);
  }

  const stream = createSSEStream(async (send) => {
    const reader = upstream.body!.getReader();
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
        try {
          const parsed = JSON.parse(dataStr);
          const text = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (typeof text === "string" && text.length > 0) {
            send({ delta: text, mode: "gemini" });
          }
        } catch {
          // Ignore partial JSON frames
        }
      }
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ChatRequestBody;
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const model = body?.model ?? "gpt-4o";

    const headerOpenAi = req.headers.get("x-openai-key")?.trim();
    const headerGemini = req.headers.get("x-gemini-key")?.trim();
    const openAiKey = headerOpenAi || process.env.OPENAI_API_KEY?.trim();
    const geminiKey = headerGemini || process.env.GEMINI_API_KEY?.trim();

    if (model !== "senku-local") {
      if (openAiKey) {
        try {
          return await streamFromOpenAI(openAiKey, model, messages);
        } catch (err) {
          if (headerOpenAi) {
            const msg = err instanceof Error ? err.message : "OpenAI call failed";
            return new Response(JSON.stringify({ error: msg }), {
              status: 502,
              headers: { "Content-Type": "application/json" },
            });
          }
        }
      } else if (geminiKey) {
        try {
          return await streamFromGemini(geminiKey, messages);
        } catch (err) {
          if (headerGemini) {
            const msg = err instanceof Error ? err.message : "Gemini call failed";
            return new Response(JSON.stringify({ error: msg }), {
              status: 502,
              headers: { "Content-Type": "application/json" },
            });
          }
        }
      }
    }

    const fullReply = buildLocalIntelligentResponse(messages, model);
    const tokens = fullReply.match(/(\S+\s*|\n)/g) ?? [fullReply];

    const stream = createSSEStream(async (send) => {
      for (let i = 0; i < tokens.length; i++) {
        if (req.signal.aborted) break;
        send({ delta: tokens[i], mode: "local" });
        const delayMs = tokens[i].includes("\n") ? 20 : 12;
        await new Promise((r) => setTimeout(r, delayMs));
      }
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Invalid chat request" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
}
