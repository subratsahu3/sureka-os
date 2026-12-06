"use client";

import React, { useState } from "react";
import { Play, Rocket, Save, Sparkles } from "lucide-react";
import { BuiltinAppId, OSWindow } from "@/lib/os/types";
import { VFSMap, writeVFSFile } from "@/lib/os/vfs";

interface AppStudioAppProps {
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  onLaunchApp: (
    appId: BuiltinAppId,
    props?: OSWindow["props"],
    customTitle?: string
  ) => void;
}

const TEMPLATES: Array<{ name: string; filename: string; code: string }> = [
  {
    name: "Habit Tracker",
    filename: "habits.html",
    code: `<!DOCTYPE html>
<html>
<head>
<style>
  body { margin:0; font-family: system-ui, sans-serif; background:#09090b; color:#f4f4f5; padding:20px; }
  h2 { margin:0 0 12px; font-size:18px; color:#34d399; }
  .item { display:flex; align-items:center; gap:10px; background:#18181b; padding:10px 12px; border-radius:10px; margin-bottom:8px; cursor:pointer; }
  .done { text-decoration:line-through; opacity:.55; }
</style>
</head>
<body>
  <h2>My Daily Focus</h2>
  <div id="list"></div>
  <script>
    const habits = ["Build in Sureka OS", "Learn Linux commands", "Ship custom app"];
    const state = [false, false, false];
    const list = document.getElementById("list");
    function draw() {
      list.innerHTML = habits.map((h, i) =>
        '<div class="item ' + (state[i] ? 'done' : '') + '" onclick="toggle(' + i + ')">' +
        '<span>' + (state[i] ? '✅' : '⬜') + '</span><span>' + h + '</span></div>'
      ).join('');
    }
    window.toggle = (i) => { state[i] = !state[i]; draw(); };
    draw();
  </script>
</body>
</html>`,
  },
  {
    name: "Blank Starter",
    filename: "my-app.html",
    code: `<!DOCTYPE html>
<html>
<head>
<style>
  body { margin:0; min-height:100vh; display:grid; place-items:center; background:#0f172a; color:#fff; font-family:system-ui; }
  .card { padding:24px 30px; border-radius:16px; background:#1e293b; text-align:center; border:1px solid rgba(255,255,255,.1); }
  button { margin-top:12px; padding:8px 16px; border:0; border-radius:8px; background:#10b981; color:#052e16; font-weight:600; cursor:pointer; }
</style>
</head>
<body>
  <div class="card">
    <h2>My Custom Sureka OS App</h2>
    <p id="msg">Ready to customize!</p>
    <button onclick="document.getElementById('msg').textContent='Running on Sureka OS! ' + new Date().toLocaleTimeString()">Click Me</button>
  </div>
</body>
</html>`,
  },
];

export function AppStudioApp({
  vfs,
  setVfs,
  onLaunchApp,
}: AppStudioAppProps) {
  const [appName, setAppName] = useState("habits.html");
  const [code, setCode] = useState(TEMPLATES[0].code);
  const [status, setStatus] = useState<string | null>(null);

  const normalizedFilename = appName.trim().endsWith(".html")
    ? appName.trim()
    : `${appName.trim() || "custom-app"}.html`;
  const targetPath = `/home/user/Apps/${normalizedFilename}`;

  const saveApp = () => {
    const res = writeVFSFile(vfs, targetPath, code);
    if (res.error) {
      setStatus(res.error);
      return false;
    }
    setVfs(res.vfs);
    setStatus(`Installed to ${targetPath}`);
    setTimeout(() => setStatus(null), 2200);
    return true;
  };

  const installAndRun = () => {
    if (saveApp()) {
      onLaunchApp(
        "runner",
        { customAppPath: targetPath },
        normalizedFilename.replace(/\.html$/i, "")
      );
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-zinc-950 text-zinc-100">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-900/70 px-3 py-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          <span className="text-xs font-semibold">App Studio</span>
          <input
            value={appName}
            onChange={(e) => setAppName(e.target.value)}
            className="w-40 rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1 font-mono text-xs outline-none"
            placeholder="my-app.html"
          />
          <select
            onChange={(e) => {
              const tpl = TEMPLATES.find((t) => t.name === e.target.value);
              if (tpl) {
                setAppName(tpl.filename);
                setCode(tpl.code);
              }
            }}
            defaultValue=""
            className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 text-xs text-zinc-300 outline-none"
          >
            <option value="" disabled>
              Load template...
            </option>
            {TEMPLATES.map((t) => (
              <option key={t.name} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {status && <span className="text-xs text-emerald-400">{status}</span>}
          <button
            type="button"
            onClick={saveApp}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs hover:bg-white/10"
          >
            <Save className="h-3.5 w-3.5" />
            Save to /Apps
          </button>
          <button
            type="button"
            onClick={installAndRun}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500"
          >
            <Rocket className="h-3.5 w-3.5" />
            Install & Launch
          </button>
        </div>
      </div>

      {/* Split Editor + Live Preview */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
        <div className="flex min-h-0 flex-col border-r border-white/10">
          <div className="border-b border-white/10 bg-zinc-900/40 px-3 py-1 text-[11px] text-zinc-400">
            HTML / CSS / JS Source
          </div>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="flex-1 resize-none bg-[#0b0e14] p-3 font-mono text-xs leading-5 text-zinc-200 outline-none"
          />
        </div>
        <div className="flex min-h-0 flex-col bg-zinc-900">
          <div className="flex items-center justify-between border-b border-white/10 bg-zinc-900/40 px-3 py-1 text-[11px] text-zinc-400">
            <span>Live Sandboxed Preview</span>
            <Play className="h-3 w-3 text-emerald-400" />
          </div>
          <iframe
            title="App Studio Preview"
            sandbox="allow-scripts"
            srcDoc={code}
            className="h-full w-full flex-1 border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
}
