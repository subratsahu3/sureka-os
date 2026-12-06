"use client";

import React, { useState } from "react";
import { Play, Save, Terminal } from "lucide-react";
import { BuiltinAppId, OSWindow } from "@/lib/os/types";
import { VFSMap, writeVFSFile } from "@/lib/os/vfs";

interface EditorAppProps {
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  initialPath?: string;
  onLaunchApp: (
    appId: BuiltinAppId,
    props?: OSWindow["props"],
    customTitle?: string
  ) => void;
}

export function EditorApp({
  vfs,
  setVfs,
  initialPath,
  onLaunchApp,
}: EditorAppProps) {
  const filePaths = Object.entries(vfs)
    .filter(([, node]) => node.type === "file")
    .map(([p]) => p)
    .sort();

  const [selectedPath, setSelectedPath] = useState(
    initialPath && vfs[initialPath]?.type === "file"
      ? initialPath
      : "/home/user/Projects/hello.js"
  );
  const [content, setContent] = useState(
    () => vfs[selectedPath]?.content ?? ""
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<string[] | null>(null);

  const handleSelectPath = (nextPath: string) => {
    setSelectedPath(nextPath);
    setContent(vfs[nextPath]?.content ?? "");
    setConsoleLogs(null);
  };

  const handleSave = () => {
    const res = writeVFSFile(vfs, selectedPath, content);
    if (!res.error) {
      setVfs(res.vfs);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1400);
    }
  };

  const runJavaScript = () => {
    const logs: string[] = [];
    const mockConsole = {
      log: (...args: unknown[]) => logs.push(args.map(String).join(" ")),
      error: (...args: unknown[]) =>
        logs.push(`ERR: ${args.map(String).join(" ")}`),
      warn: (...args: unknown[]) =>
        logs.push(`WARN: ${args.map(String).join(" ")}`),
    };
    try {
      const fn = new Function("console", `"use strict";\n${content}`);
      const ret = fn(mockConsole);
      if (ret !== undefined) logs.push(`=> ${String(ret)}`);
      if (logs.length === 0) logs.push("(Executed with no console output)");
    } catch (err) {
      logs.push(
        `Runtime Error: ${err instanceof Error ? err.message : String(err)}`
      );
    }
    setConsoleLogs(logs);
  };

  const isDirty = (vfs[selectedPath]?.content ?? "") !== content;
  const lineCount = content ? content.split("\n").length : 1;

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[#0d1117] text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-900/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <select
            value={selectedPath}
            onChange={(e) => handleSelectPath(e.target.value)}
            className="max-w-[260px] rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1 font-mono text-xs text-zinc-200 outline-none"
          >
            {filePaths.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          {isDirty && (
            <span
              className="h-2 w-2 rounded-full bg-amber-400"
              title="Unsaved changes"
            />
          )}
          {savedNotice && (
            <span className="text-xs text-emerald-400">Saved!</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {selectedPath.endsWith(".js") && (
            <button
              type="button"
              onClick={runJavaScript}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-500"
            >
              <Play className="h-3.5 w-3.5" />
              Run JS
            </button>
          )}
          {selectedPath.endsWith(".html") && (
            <button
              type="button"
              onClick={() => {
                handleSave();
                onLaunchApp(
                  "runner",
                  { customAppPath: selectedPath },
                  selectedPath.split("/").pop()?.replace(/\.html$/i, "")
                );
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-sky-500"
            >
              <Play className="h-3.5 w-3.5" />
              Run App
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Line Numbers */}
        <div className="select-none border-r border-white/10 bg-zinc-950/60 px-2.5 py-3.5 text-right font-mono text-[12px] leading-6 text-zinc-600">
          {Array.from({ length: lineCount }, (_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
              e.preventDefault();
              handleSave();
            } else if (e.key === "Tab") {
              e.preventDefault();
              const target = e.currentTarget;
              const start = target.selectionStart;
              const end = target.selectionEnd;
              const next = `${content.slice(0, start)}  ${content.slice(end)}`;
              setContent(next);
              requestAnimationFrame(() => {
                target.selectionStart = target.selectionEnd = start + 2;
              });
            }
          }}
          spellCheck={false}
          className="min-h-0 flex-1 resize-none bg-transparent p-3.5 font-mono text-[13px] leading-6 text-zinc-200 outline-none"
        />
      </div>

      {consoleLogs && (
        <div className="border-t border-white/10 bg-black/70 p-2.5 font-mono text-xs">
          <div className="mb-1 flex items-center justify-between text-[11px] text-emerald-400">
            <span className="inline-flex items-center gap-1">
              <Terminal className="h-3 w-3" /> JS Console Output
            </span>
            <button
              type="button"
              onClick={() => setConsoleLogs(null)}
              className="text-zinc-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="max-h-24 overflow-y-auto space-y-0.5 text-zinc-200">
            {consoleLogs.map((l, idx) => (
              <div key={idx}>{l}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
