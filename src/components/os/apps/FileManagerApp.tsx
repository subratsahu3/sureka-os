"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AppWindow,
  ChevronRight,
  Download,
  FileCode2,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  Home,
  Play,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { BuiltinAppId, OSWindow } from "@/lib/os/types";
import {
  VFSMap,
  getParentPath,
  listDir,
  makeVFSDir,
  removeVFSNode,
  writeVFSFile,
} from "@/lib/os/vfs";

interface FileManagerAppProps {
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  onLaunchApp: (
    appId: BuiltinAppId,
    props?: OSWindow["props"],
    customTitle?: string
  ) => void;
}

const BOOKMARKS = [
  { label: "Home", path: "/home/user" },
  { label: "Documents", path: "/home/user/Documents" },
  { label: "Projects", path: "/home/user/Projects" },
  { label: "Apps", path: "/home/user/Apps" },
  { label: "System (/etc)", path: "/etc" },
  { label: "Root (/)", path: "/" },
];

export function FileManagerApp({
  vfs,
  setVfs,
  onLaunchApp,
}: FileManagerAppProps) {
  const [cwd, setCwd] = useState("/home/user");
  const [search, setSearch] = useState("");
  const [creatingType, setCreatingType] = useState<"file" | "dir" | null>(null);
  const [newName, setNewName] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const entries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return listDir(vfs, cwd);
    return Object.entries(vfs)
      .filter(([p, n]) => p !== "/" && n.name.toLowerCase().includes(q))
      .map(([path, node]) => ({ path, node }));
  }, [vfs, cwd, search]);

  const segments = cwd.split("/").filter(Boolean);

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setCreatingType(null);
      return;
    }
    const targetPath = cwd === "/" ? `/${trimmed}` : `${cwd}/${trimmed}`;
    const res =
      creatingType === "dir"
        ? makeVFSDir(vfs, targetPath)
        : writeVFSFile(vfs, targetPath, "");
    if (res.error) {
      setStatusMsg(res.error);
    } else {
      setVfs(res.vfs);
      setStatusMsg(null);
    }
    setCreatingType(null);
    setNewName("");
  };

  const handleOpenEntry = (path: string, type: "file" | "dir", name: string) => {
    if (type === "dir") {
      setSearch("");
      setCwd(path);
      return;
    }
    if (name.endsWith(".sdoc.html")) {
      onLaunchApp("word", { filePath: path }, `Writer — ${name}`);
    } else if (name.endsWith(".sdeck.json")) {
      onLaunchApp("slides", { filePath: path }, `Slides — ${name}`);
    } else if (name.endsWith(".csv")) {
      onLaunchApp("sheets", { filePath: path }, `Sheets — ${name}`);
    } else if (name.endsWith(".txt")) {
      onLaunchApp("notepad", { filePath: path }, `Notepad — ${name}`);
    } else if (name.endsWith(".html")) {
      onLaunchApp("runner", { customAppPath: path }, name.replace(/\.html$/i, ""));
    } else {
      onLaunchApp("editor", { filePath: path }, `Editor — ${name}`);
    }
  };

  const handleDelete = (path: string) => {
    const res = removeVFSNode(vfs, path);
    if (res.error) setStatusMsg(res.error);
    else {
      setVfs(res.vfs);
      setStatusMsg(null);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    let nextVfs = vfs;
    for (const file of Array.from(files)) {
      const content = await file.text();
      const targetPath = cwd === "/" ? `/${file.name}` : `${cwd}/${file.name}`;
      const res = writeVFSFile(nextVfs, targetPath, content);
      if (!res.error) nextVfs = res.vfs;
    }
    setVfs(nextVfs);
    e.target.value = "";
  };

  const handleDownload = (name: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full min-h-0 w-full bg-zinc-950 text-zinc-100">
      {/* Sidebar Bookmarks */}
      <aside className="w-44 shrink-0 border-r border-white/10 bg-zinc-900/60 p-2.5 space-y-1">
        <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          Locations
        </div>
        {BOOKMARKS.map((bm) => (
          <button
            key={bm.path}
            type="button"
            onClick={() => {
              setSearch("");
              if (vfs[bm.path]) setCwd(bm.path);
            }}
            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
              cwd === bm.path && !search
                ? "bg-emerald-500/20 text-emerald-300 font-medium"
                : "text-zinc-300 hover:bg-white/5"
            }`}
          >
            <Home className="h-3.5 w-3.5 shrink-0 opacity-75" />
            <span className="truncate">{bm.label}</span>
          </button>
        ))}
      </aside>

      {/* Main file pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Toolbar & Breadcrumbs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
          <div className="flex min-w-0 items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCwd("/");
              }}
              className="rounded px-1.5 py-0.5 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              /
            </button>
            {segments.map((seg, idx) => {
              const target = "/" + segments.slice(0, idx + 1).join("/");
              return (
                <React.Fragment key={target}>
                  <ChevronRight className="h-3 w-3 text-zinc-600" />
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setCwd(target);
                    }}
                    className="truncate rounded px-1.5 py-0.5 text-zinc-200 hover:bg-white/10"
                  >
                    {seg}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-2 py-1 text-xs">
              <Search className="h-3 w-3 text-zinc-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search VFS..."
                className="w-24 bg-transparent outline-none"
              />
            </div>
            {cwd !== "/" && !search && (
              <button
                type="button"
                onClick={() => setCwd(getParentPath(cwd))}
                className="rounded-lg border border-white/10 px-2 py-1 text-xs hover:bg-white/10"
              >
                Up
              </button>
            )}
            <input
              ref={uploadRef}
              type="file"
              multiple
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => uploadRef.current?.click()}
              title="Import file from PC"
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-xs hover:bg-white/15"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingType("file");
                setNewName("");
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-xs hover:bg-white/15"
            >
              <FilePlus className="h-3.5 w-3.5" />
              File
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingType("dir");
                setNewName("");
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-xs hover:bg-white/15"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Folder
            </button>
          </div>
        </div>

        {creatingType && (
          <div className="flex items-center gap-2 border-b border-white/10 bg-zinc-900/70 px-3 py-2 text-xs">
            <span className="text-emerald-400">
              New {creatingType === "dir" ? "Folder" : "File"}:
            </span>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreate();
                if (e.key === "Escape") setCreatingType(null);
              }}
              placeholder={creatingType === "dir" ? "folder-name" : "script.js"}
              className="flex-1 rounded bg-black/40 px-2 py-1 outline-none ring-1 ring-white/15"
            />
            <button
              type="button"
              onClick={handleCreate}
              className="rounded bg-emerald-600 px-2.5 py-1 font-medium text-white hover:bg-emerald-500"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setCreatingType(null)}
              className="rounded px-2 py-1 text-zinc-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="bg-rose-500/15 px-3 py-1.5 text-xs text-rose-300">
            {statusMsg}
          </div>
        )}

        {/* File List */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {entries.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-zinc-500">
              Empty directory
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5">
              {entries.map(({ path, node }) => {
                const isHtml = node.name.endsWith(".html");
                const isCode = /\.(js|ts|tsx|json|sh|css|md)$/i.test(node.name);
                return (
                  <div
                    key={path}
                    onDoubleClick={() =>
                      handleOpenEntry(path, node.type, node.name)
                    }
                    className="group flex items-center justify-between rounded-lg border border-transparent px-3 py-2 text-sm hover:border-white/10 hover:bg-white/5 cursor-pointer"
                  >
                    <div
                      onClick={() => {
                        if (node.type === "dir") {
                          setSearch("");
                          setCwd(path);
                        }
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5"
                    >
                      {node.type === "dir" ? (
                        <Folder className="h-4 w-4 shrink-0 text-amber-400" />
                      ) : isHtml ? (
                        <AppWindow className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : isCode ? (
                        <FileCode2 className="h-4 w-4 shrink-0 text-sky-400" />
                      ) : (
                        <FileText className="h-4 w-4 shrink-0 text-zinc-400" />
                      )}
                      <span className="truncate">
                        {search ? path : node.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="mr-2 text-xs text-zinc-500">
                        {node.type === "dir"
                          ? "dir"
                          : `${node.content?.length ?? 0} B`}
                      </span>
                      {node.type === "file" && isHtml && !node.name.endsWith(".sdoc.html") && (
                        <button
                          type="button"
                          onClick={() =>
                            onLaunchApp(
                              "runner",
                              { customAppPath: path },
                              node.name.replace(/\.html$/i, "")
                            )
                          }
                          title="Run app"
                          className="rounded p-1 text-emerald-400 hover:bg-emerald-500/20"
                        >
                          <Play className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {node.type === "file" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleDownload(node.name, node.content ?? "")
                            }
                            title="Download to PC"
                            className="rounded p-1 text-zinc-400 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-white"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenEntry(path, node.type, node.name)
                            }
                            className="rounded px-2 py-0.5 text-xs text-zinc-300 hover:bg-white/10"
                          >
                            Open
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(path)}
                        title="Delete"
                        className="rounded p-1 text-zinc-500 opacity-0 transition group-hover:opacity-100 hover:bg-rose-500/20 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
