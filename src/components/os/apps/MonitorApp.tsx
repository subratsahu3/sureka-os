"use client";

import React, { useEffect, useState } from "react";
import { Activity, Cpu, Eye, HardDrive, Shield, Wifi, XCircle } from "lucide-react";
import { OSSettings, OSWindow } from "@/lib/os/types";
import { VFSMap } from "@/lib/os/vfs";

interface MonitorAppProps {
  windows: OSWindow[];
  vfs: VFSMap;
  settings: OSSettings;
  onFocusWindow: (id: string) => void;
  onKillWindow: (id: string) => void;
}

export function MonitorApp({
  windows,
  vfs,
  settings,
  onFocusWindow,
  onKillWindow,
}: MonitorAppProps) {
  const [cpuHistory, setCpuHistory] = useState<number[]>([10, 14, 12, 16, 13, 15, 11, 14]);

  useEffect(() => {
    const id = setInterval(() => {
      const base = 6 + windows.length * 4;
      const sample = Math.min(94, base + Math.floor(Math.random() * 10));
      setCpuHistory((prev) => [...prev.slice(-19), sample]);
    }, 1200);
    return () => clearInterval(id);
  }, [windows.length]);

  const cpuLoad = cpuHistory[cpuHistory.length - 1] ?? 12;
  const totalMemMb = 512;
  const usedMemMb = 38 + windows.length * 16;
  const memPct = Math.min(95, Math.round((usedMemMb / totalMemMb) * 100));
  const vfsNodes = Object.values(vfs);
  const vfsBytes = JSON.stringify(vfs).length;

  const sparkPoints = cpuHistory
    .map((val, i) => {
      const x = (i / Math.max(1, cpuHistory.length - 1)) * 100;
      const y = 36 - (val / 100) * 32;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-y-auto bg-zinc-950 p-4 text-zinc-100">
      <div className="mb-3 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-3">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Cpu className="h-3.5 w-3.5 text-emerald-400" />
            CPU Usage
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-400">
            {cpuLoad}%
          </div>
          <svg viewBox="0 0 100 38" className="mt-1.5 h-8 w-full overflow-visible">
            <polyline
              fill="none"
              stroke="#34d399"
              strokeWidth="2"
              points={sparkPoints}
            />
          </svg>
        </div>

        <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-3">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Activity className="h-3.5 w-3.5 text-sky-400" />
            Memory
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-sky-400">
            {usedMemMb}{" "}
            <span className="text-xs font-normal text-zinc-400">
              / {totalMemMb} MB
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-sky-500 transition-all"
              style={{ width: `${memPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-3">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <HardDrive className="h-3.5 w-3.5 text-amber-400" />
            Virtual FS
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-400">
            {Math.max(1, Math.round(vfsBytes / 1024))} KB
          </div>
          <div className="mt-2 text-[11px] text-zinc-500">
            {vfsNodes.length} filesystem nodes
          </div>
        </div>
      </div>

      {/* Network & Security Summary */}
      <div className="mb-4 grid grid-cols-2 gap-3 text-xs">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/40 px-3 py-2">
          <span className="flex items-center gap-2 text-zinc-300">
            <Wifi className="h-3.5 w-3.5 text-sky-400" />
            Network ({settings.dnsServer})
          </span>
          <span
            className={
              settings.wifiEnabled && !settings.airplaneMode
                ? "text-emerald-400 font-semibold"
                : "text-rose-400 font-semibold"
            }
          >
            {settings.wifiEnabled && !settings.airplaneMode ? "ONLINE" : "OFFLINE"}
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/40 px-3 py-2">
          <span className="flex items-center gap-2 text-zinc-300">
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
            UFW Firewall
          </span>
          <span
            className={
              settings.firewallEnabled
                ? "text-emerald-400 font-semibold"
                : "text-amber-400 font-semibold"
            }
          >
            {settings.firewallEnabled ? "ACTIVE" : "DISABLED"}
          </span>
        </div>
      </div>

      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
        Active Processes (htop)
      </div>
      <div className="overflow-hidden rounded-xl border border-white/10 bg-zinc-900/40">
        <table className="w-full text-left font-mono text-xs">
          <thead className="border-b border-white/10 bg-zinc-900 text-zinc-400">
            <tr>
              <th className="px-3 py-2">PID</th>
              <th className="px-3 py-2">NAME</th>
              <th className="px-3 py-2">STATE</th>
              <th className="px-3 py-2">MEM</th>
              <th className="px-3 py-2 text-right">ACTION</th>
            </tr>
          </thead>
          <tbody>
            {windows.map((w, idx) => (
              <tr
                key={w.id}
                className="border-b border-white/5 last:border-0 hover:bg-white/5"
              >
                <td className="px-3 py-2 text-zinc-400">{100 + idx}</td>
                <td className="px-3 py-2 text-zinc-100">{w.title}</td>
                <td className="px-3 py-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] ${
                      w.minimized
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {w.minimized ? "SLEEP" : "RUNNING"}
                  </span>
                </td>
                <td className="px-3 py-2 text-zinc-400">16 MB</td>
                <td className="px-3 py-2 text-right space-x-1">
                  <button
                    type="button"
                    onClick={() => onFocusWindow(w.id)}
                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sky-400 hover:bg-sky-500/20"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Focus
                  </button>
                  <button
                    type="button"
                    onClick={() => onKillWindow(w.id)}
                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-rose-400 hover:bg-rose-500/20"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Kill
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
