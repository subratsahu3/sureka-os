"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  isLight?: boolean;
}

function CodeBlock({
  code,
  lang,
  isLight,
}: {
  code: string;
  lang: string;
  isLight?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className={`my-3 overflow-hidden rounded-xl border ${
        isLight
          ? "border-zinc-200 bg-zinc-900 text-zinc-100"
          : "border-zinc-700/80 bg-[#0d0e11] text-zinc-100"
      }`}
    >
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/90 px-3.5 py-1.5 text-xs text-zinc-400">
        <span className="font-mono lowercase">{lang || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string, isLight?: boolean): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  // Match inline code, bold, italic, and markdown links
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={key++}
          className={`rounded px-1.5 py-0.5 font-mono text-[0.86em] ${
            isLight
              ? "bg-zinc-200/80 text-zinc-900"
              : "bg-zinc-800 text-emerald-300"
          }`}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={key++} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        tokens.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noreferrer"
            className="text-emerald-400 underline decoration-emerald-400/50 underline-offset-2 hover:text-emerald-300"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function renderMarkdownBlock(block: string, isLight?: boolean, blockKey = 0) {
  const lines = block.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cls =
        level === 1
          ? "mt-4 mb-2 text-xl font-semibold"
          : level === 2
            ? "mt-3.5 mb-1.5 text-lg font-semibold"
            : "mt-3 mb-1 text-base font-semibold";
      elements.push(
        <div key={`${blockKey}-${key++}`} className={cls}>
          {renderInline(headingMatch[2], isLight)}
        </div>
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      elements.push(
        <hr
          key={`${blockKey}-${key++}`}
          className={`my-3 ${isLight ? "border-zinc-200" : "border-zinc-800"}`}
        />
      );
      i++;
      continue;
    }

    // Markdown table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());

      const headers = parseRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(parseRow(lines[i]));
        i++;
      }

      elements.push(
        <div
          key={`${blockKey}-${key++}`}
          className={`my-3 overflow-x-auto rounded-lg border ${
            isLight ? "border-zinc-200" : "border-zinc-800"
          }`}
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead
              className={
                isLight ? "bg-zinc-100 text-zinc-700" : "bg-zinc-900 text-zinc-300"
              }
            >
              <tr>
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    className={`border-b px-3 py-2 font-medium ${
                      isLight ? "border-zinc-200" : "border-zinc-800"
                    }`}
                  >
                    {renderInline(h, isLight)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={
                    isLight
                      ? "odd:bg-white even:bg-zinc-50/70"
                      : "odd:bg-zinc-950/30 even:bg-zinc-900/30"
                  }
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className={`border-b px-3 py-2 ${
                        isLight ? "border-zinc-200/70" : "border-zinc-800/70"
                      }`}
                    >
                      {renderInline(row[cIdx] ?? "", isLight)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith(">")) {
        quoteLines.push(lines[i].trimStart().replace(/^>\s?/, ""));
        i++;
      }
      elements.push(
        <blockquote
          key={`${blockKey}-${key++}`}
          className={`my-2.5 border-l-2 pl-3.5 text-sm italic ${
            isLight
              ? "border-emerald-500 text-zinc-600"
              : "border-emerald-500/80 text-zinc-300"
          }`}
        >
          {renderInline(quoteLines.join(" "), isLight)}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      elements.push(
        <ul key={`${blockKey}-${key++}`} className="my-2 list-disc space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, isLight)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      elements.push(
        <ol key={`${blockKey}-${key++}`} className="my-2 list-decimal space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, isLight)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s+|>\s?|[-*]\s+|\d+\.\s+|-{3,}|\*{3,})/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    elements.push(
      <p key={`${blockKey}-${key++}`} className="my-2 leading-7">
        {renderInline(paraLines.join(" "), isLight)}
      </p>
    );
  }

  return elements;
}

export function MarkdownRenderer({ content, isLight }: MarkdownRendererProps) {
  const parts: Array<{ type: "text" | "code"; content: string; lang?: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", content: content.slice(lastIndex, match.index) });
    }
    parts.push({
      type: "code",
      lang: match[1] || "text",
      content: match[2].replace(/\n$/, ""),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    const remaining = content.slice(lastIndex);
    // Handle unclosed streaming code fence cleanly
    const openFence = /```([a-zA-Z0-9_-]*)\n([\s\S]*)$/.exec(remaining);
    if (openFence) {
      const before = remaining.slice(0, openFence.index);
      if (before) parts.push({ type: "text", content: before });
      parts.push({
        type: "code",
        lang: openFence[1] || "text",
        content: openFence[2],
      });
    } else {
      parts.push({ type: "text", content: remaining });
    }
  }

  return (
    <div className="text-[15px] leading-relaxed break-words">
      {parts.map((part, idx) =>
        part.type === "code" ? (
          <CodeBlock
            key={idx}
            code={part.content}
            lang={part.lang ?? "text"}
            isLight={isLight}
          />
        ) : (
          <React.Fragment key={idx}>
            {renderMarkdownBlock(part.content, isLight, idx)}
          </React.Fragment>
        )
      )}
    </div>
  );
}
