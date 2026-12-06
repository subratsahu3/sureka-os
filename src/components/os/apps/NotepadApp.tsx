"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FilePlus,
  Save,
  Search,
  Sparkles,
  WrapText,
} from "lucide-react";
import { BuiltinAppId, OSWindow } from "@/lib/os/types";
import { VFSMap, writeVFSFile } from "@/lib/os/vfs";

interface NotepadAppProps {
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  initialPath?: string;
  onLaunchApp?: (
    appId: BuiltinAppId,
    props?: OSWindow["props"],
    customTitle?: string
  ) => void;
}

export function NotepadApp({
  vfs,
  setVfs,
  initialPath,
  onLaunchApp,
}: NotepadAppProps) {
  const noteFiles = useMemo(
    () =>
      Object.entries(vfs)
        .filter(
          ([p, n]) =>
            n.type === "file" &&
            /\.(txt|md|log|conf)$/i.test(n.name) &&
            !p.startsWith("/bin")
        )
        .map(([p]) => p)
        .sort(),
    [vfs]
  );

  const defaultPath =
    initialPath && vfs[initialPath]?.type === "file"
      ? initialPath
      : "/home/user/Documents/notes.txt";

  const [currentPath, setCurrentPath] = useState(defaultPath);
  const [text, setText] = useState(() => vfs[defaultPath]?.content ?? "");
  const [wordWrap, setWordWrap] = useState(true);
  const [fontSize, setFontSize] = useState<13 | 15 | 17>(15);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [newFilePrompt, setNewFilePrompt] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [savedFlag, setSavedFlag] = useState(false);
  const [copiedFlag, setCopiedFlag] = useState(false);

  const handleOpenFile = (path: string) => {
    setCurrentPath(path);
    setText(vfs[path]?.content ?? "");
  };

  const handleSave = () => {
    const res = writeVFSFile(vfs, currentPath, text);
    if (!res.error) {
      setVfs(res.vfs);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1400);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = currentPath.split("/").pop() || "note.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFlag(true);
      setTimeout(() => setCopiedFlag(false), 1400);
    } catch {
      // Ignore
    }
  };

  const handleCreateNew = () => {
    const clean = newFileName.trim();
    if (!clean) {
      setNewFilePrompt(false);
      return;
    }
    const fileName = /\.\w+$/.test(clean) ? clean : `${clean}.txt`;
    const target = `/home/user/Documents/${fileName}`;
    const res = writeVFSFile(vfs, target, "");
    if (!res.error) {
      setVfs(res.vfs);
      setCurrentPath(target);
      setText("");
    }
    setNewFileName("");
    setNewFilePrompt(false);
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    setText((prev) => prev.split(findQuery).join(replaceQuery));
  };

  const linesCount = text ? text.split("\n").length : 1;
  const wordsCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const isDirty = (vfs[currentPath]?.content ?? "") !== text;

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[#111318] text-zinc-100">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-900/80 px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={currentPath}
            onChange={(e) => handleOpenFile(e.target.value)}
            className="max-w-[200px] rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 font-mono text-xs outline-none"
          >
            {noteFiles.map((p) => (
              <option key={p} value={p}>
                {p.replace("/home/user/", "~/")}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setNewFilePrompt((v) => !v)}
            title="New Note"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <FilePlus className="h-3.5 w-3.5" />
            New
          </button>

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
            onClick={handleDownload}
            title="Download .txt"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <Download className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleCopyAll}
            title="Copy all"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            {copiedFlag ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>

          {isDirty && (
            <span className="text-[11px] text-amber-400">● Unsaved</span>
          )}
          {savedFlag && (
            <span className="text-[11px] text-emerald-400">Saved</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onLaunchApp && text.trim() && (
            <button
              type="button"
              onClick={() =>
                onLaunchApp(
                  "chatgpt",
                  {
                    initialPrompt: `Summarize and improve these notes:\n\n${text.slice(0, 2500)}`,
                  },
                  "Senku AI — Note Assistant"
                )
              }
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2 py-1 text-sky-300 hover:bg-sky-500/30"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask Senku
            </button>
          )}
          <button
            type="button"
            onClick={() => setFindOpen((o) => !o)}
            title="Find & Replace"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
              findOpen ? "bg-sky-500/20 text-sky-300" : "hover:bg-white/10"
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            Find
          </button>
          <button
            type="button"
            onClick={() => setWordWrap((w) => !w)}
            title="Toggle Word Wrap"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
              wordWrap
                ? "bg-white/10 text-zinc-100"
                : "text-zinc-400 hover:bg-white/10"
            }`}
          >
            <WrapText className="h-3.5 w-3.5" />
          </button>
          <select
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value) as 13 | 15 | 17)}
            className="rounded-lg border border-white/10 bg-zinc-950 px-1.5 py-1 text-xs outline-none"
          >
            <option value={13}>13px</option>
            <option value={15}>15px</option>
            <option value={17}>17px</option>
          </select>
        </div>
      </div>

      {newFilePrompt && (
        <div className="flex items-center gap-2 border-b border-white/10 bg-zinc-900/60 px-3 py-1.5 text-xs">
          <span className="text-emerald-400">New note in ~/Documents/:</span>
          <input
            autoFocus
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleCreateNew();
              if (e.key === "Escape") setNewFilePrompt(false);
            }}
            placeholder="todo.txt"
            className="flex-1 rounded bg-black/40 px-2 py-1 outline-none ring-1 ring-white/15"
          />
          <button
            type="button"
            onClick={handleCreateNew}
            className="rounded bg-emerald-600 px-2.5 py-1 text-white"
          >
            Create
          </button>
        </div>
      )}

      {findOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-zinc-900/60 px-3 py-1.5 text-xs">
          <input
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Find..."
            className="w-36 rounded bg-black/40 px-2 py-1 outline-none ring-1 ring-white/15"
          />
          <input
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
            placeholder="Replace with..."
            className="w-36 rounded bg-black/40 px-2 py-1 outline-none ring-1 ring-white/15"
          />
          <button
            type="button"
            onClick={handleReplaceAll}
            className="rounded bg-sky-600 px-2.5 py-1 font-medium text-white hover:bg-sky-500"
          >
            Replace All
          </button>
        </div>
      )}

      {/* Editor */}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            handleSave();
          }
        }}
        wrap={wordWrap ? "soft" : "off"}
        style={{ fontSize }}
        placeholder="Start typing in Sureka Notepad..."
        className="min-h-0 flex-1 resize-none bg-transparent p-4 font-mono leading-relaxed text-zinc-100 outline-none"
      />

      {/* Status Bar */}
      <div className="flex items-center justify-between border-t border-white/10 bg-zinc-900/70 px-3 py-1 text-[11px] text-zinc-400">
        <span>Sureka Notepad · {currentPath}</span>
        <span>
          Ln {linesCount} · {wordsCount} words · {text.length} chars
        </span>
      </div>
    </div>
  );
}
