"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Download,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Printer,
  Save,
  Table,
  Underline,
} from "lucide-react";
import { VFSMap, writeVFSFile } from "@/lib/os/vfs";

interface WriterAppProps {
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  initialPath?: string;
}

const DEFAULT_DOC_HTML = `<h1>Project Proposal — Sureka OS</h1><p>Welcome to <strong>Sureka Writer</strong>, your lightweight rich document editor.</p><h2>Key Objectives</h2><ul><li>Provide fast, offline-ready word processing inside Sureka OS.</li><li>Save formatted documents directly to <code>/home/user/Documents/</code>.</li><li>Export clean HTML or print to PDF anytime.</li></ul><p>Edit this document or create a new one from the toolbar above.</p>`;

export function WriterApp({ vfs, setVfs, initialPath }: WriterAppProps) {
  const savedDocs = useMemo(
    () =>
      Object.entries(vfs)
        .filter(([, n]) => n.type === "file" && n.name.endsWith(".sdoc.html"))
        .map(([p]) => p.replace("/home/user/Documents/", "")),
    [vfs]
  );

  const initialName =
    initialPath && initialPath.startsWith("/home/user/Documents/")
      ? initialPath.replace("/home/user/Documents/", "")
      : "proposal.sdoc.html";

  const [docName, setDocName] = useState(initialName);
  const [wordCount, setWordCount] = useState(0);
  const [savedFlag, setSavedFlag] = useState(false);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const loadedDocRef = useRef<string | null>(null);

  useEffect(() => {
    if (!editorRef.current || loadedDocRef.current === docName) return;
    loadedDocRef.current = docName;
    const targetPath = `/home/user/Documents/${docName}`;
    const existing = vfs[targetPath];
    const html =
      existing?.type === "file" && existing.content
        ? existing.content
        : DEFAULT_DOC_HTML;
    editorRef.current.innerHTML = html;
    const text = editorRef.current.innerText.trim();
    requestAnimationFrame(() => {
      setWordCount(text ? text.split(/\s+/).length : 0);
    });
  }, [docName, vfs]);

  const syncWordCount = () => {
    const text = editorRef.current?.innerText.trim() ?? "";
    setWordCount(text ? text.split(/\s+/).length : 0);
  };

  const exec = (cmd: string, val?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    syncWordCount();
  };

  const insertTable = () => {
    exec(
      "insertHTML",
      `<table style="width:100%;border-collapse:collapse;margin:12px 0;"><tr><th style="border:1px solid #cbd5e1;padding:6px;background:#f1f5f9;">Column 1</th><th style="border:1px solid #cbd5e1;padding:6px;background:#f1f5f9;">Column 2</th><th style="border:1px solid #cbd5e1;padding:6px;background:#f1f5f9;">Column 3</th></tr><tr><td style="border:1px solid #cbd5e1;padding:6px;">Item</td><td style="border:1px solid #cbd5e1;padding:6px;">Detail</td><td style="border:1px solid #cbd5e1;padding:6px;">Status</td></tr></table>`
    );
  };

  const handleSave = () => {
    const html = editorRef.current?.innerHTML ?? "";
    const cleanName = docName.trim().endsWith(".html")
      ? docName.trim()
      : `${docName.trim() || "document"}.sdoc.html`;
    const res = writeVFSFile(vfs, `/home/user/Documents/${cleanName}`, html);
    if (!res.error) {
      setVfs(res.vfs);
      setDocName(cleanName);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1500);
    }
  };

  const handleExport = () => {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${docName}</title><style>body{max-width:760px;margin:40px auto;font-family:system-ui,sans-serif;line-height:1.6;padding:0 20px;}</style></head><body>${
      editorRef.current?.innerHTML ?? ""
    }</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = docName.replace(/\.sdoc\.html$/i, ".html");
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[#14171f] text-zinc-100">
      {/* Top Document Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-900/80 px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-sky-400">Sureka Writer</span>
          {savedDocs.length > 0 && (
            <select
              value={savedDocs.includes(docName) ? docName : ""}
              onChange={(e) => e.target.value && setDocName(e.target.value)}
              className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 text-xs outline-none"
            >
              <option value="" disabled>
                Open saved...
              </option>
              {savedDocs.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
          <input
            value={docName}
            onChange={(e) => setDocName(e.target.value)}
            className="w-40 rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1 font-mono text-xs outline-none"
          />
          {savedFlag && (
            <span className="text-emerald-400">Saved to ~/Documents</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-medium text-white hover:bg-emerald-500"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 hover:bg-white/15"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            title="Print / Save PDF"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <Printer className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Formatting Ribbon */}
      <div className="flex flex-wrap items-center gap-1 border-b border-white/10 bg-zinc-900/50 px-3 py-1.5 text-zinc-300">
        <button
          type="button"
          onClick={() => exec("formatBlock", "H1")}
          title="Heading 1"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <Heading1 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec("formatBlock", "H2")}
          title="Heading 2"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <div className="mx-1 h-4 w-px bg-white/10" />
        <button
          type="button"
          onClick={() => exec("bold")}
          title="Bold"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec("italic")}
          title="Italic"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec("underline")}
          title="Underline"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <Underline className="h-3.5 w-3.5" />
        </button>
        <input
          type="color"
          defaultValue="#111827"
          title="Text Color"
          onChange={(e) => exec("foreColor", e.target.value)}
          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <div className="mx-1 h-4 w-px bg-white/10" />
        <button
          type="button"
          onClick={() => exec("insertUnorderedList")}
          title="Bullet List"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec("insertOrderedList")}
          title="Numbered List"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={insertTable}
          title="Insert Table"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <Table className="h-3.5 w-3.5" />
        </button>
        <div className="mx-1 h-4 w-px bg-white/10" />
        <button
          type="button"
          onClick={() => exec("justifyLeft")}
          title="Align Left"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <AlignLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec("justifyCenter")}
          title="Align Center"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <AlignCenter className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec("justifyRight")}
          title="Align Right"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <AlignRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Document Page */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#0b0e14] p-5">
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={syncWordCount}
          className="mx-auto min-h-[420px] max-w-2xl rounded-xl border border-white/10 bg-white px-10 py-8 text-sm leading-7 text-zinc-900 shadow-2xl outline-none [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6"
        />
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-white/10 bg-zinc-900/70 px-3 py-1 text-[11px] text-zinc-400">
        <span>Sureka Writer (Rich Document)</span>
        <span>{wordCount} words</span>
      </div>
    </div>
  );
}
