"use client";

import React, { useRef, useState } from "react";
import {
  Activity,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  Monitor,
  Network,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
  User,
  Wifi,
} from "lucide-react";
import {
  AuditLogEntry,
  OSSettings,
  WALLPAPER_PRESETS,
} from "@/lib/os/types";
import { VFSMap, saveVFS } from "@/lib/os/vfs";
import { withBasePath } from "@/lib/os/clientApi";

type SettingsTab = "account" | "network" | "system" | "security";

interface SettingsAppProps {
  settings: OSSettings;
  setSettings: React.Dispatch<React.SetStateAction<OSSettings>>;
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  auditLogs: AuditLogEntry[];
  onLogEvent: (category: AuditLogEntry["category"], message: string) => void;
  onLockScreen: () => void;
  onResetVFS: () => void;
  initialTab?: SettingsTab;
}

const AVATAR_COLORS = ["#10b981", "#38bdf8", "#a855f7", "#f59e0b", "#f43f5e"];

export function SettingsApp({
  settings,
  setSettings,
  vfs,
  setVfs,
  auditLogs,
  onLogEvent,
  onLockScreen,
  onResetVFS,
  initialTab = "account",
}: SettingsAppProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [pingResult, setPingResult] = useState<string | null>(null);
  const [pinging, setPinging] = useState(false);

  const [newPort, setNewPort] = useState("");
  const [newService, setNewService] = useState("");
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const runNetworkPing = async () => {
    if (settings.airplaneMode || !settings.wifiEnabled) {
      setPingResult("Network unreachable: Wi-Fi is disabled or Airplane Mode is on.");
      return;
    }
    setPinging(true);
    const t0 = performance.now();
    try {
      const res = await fetch(withBasePath("/"));
      const ms = Math.round(performance.now() - t0);
      setPingResult(
        `64 bytes from ${settings.hostname} (${settings.dnsServer}): HTTP ${res.status} · time=${ms} ms · SurekaNet OK`
      );
      onLogEvent("NETWORK", `Network latency test passed (${ms}ms)`);
    } catch {
      setPingResult("Ping failed: local host unreachable.");
    } finally {
      setPinging(false);
    }
  };

  const toggleRule = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      firewallRules: prev.firewallRules.map((r) =>
        r.id === id
          ? { ...r, action: r.action === "ALLOW" ? "DENY" : "ALLOW" }
          : r
      ),
    }));
    onLogEvent("SECURITY", `Toggled firewall rule ${id}`);
  };

  const addFirewallRule = () => {
    const port = newPort.trim();
    const service = newService.trim() || "CustomService";
    if (!port) return;
    setSettings((prev) => ({
      ...prev,
      firewallRules: [
        ...prev.firewallRules,
        {
          id: `fw_${Date.now().toString(36)}`,
          port: port.includes("/") ? port : `${port}/tcp`,
          service,
          action: "ALLOW",
        },
      ],
    }));
    onLogEvent("SECURITY", `Added firewall rule for ${port} (${service})`);
    setNewPort("");
    setNewService("");
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      os: "Sureka OS 1.0",
      settings,
      vfs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sureka-os-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    onLogEvent("SYSTEM", "Exported Sureka OS backup JSON");
    setBackupMsg("Backup downloaded!");
    setTimeout(() => setBackupMsg(null), 2000);
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.settings) setSettings((prev) => ({ ...prev, ...parsed.settings }));
      if (parsed.vfs && parsed.vfs["/"]) {
        setVfs(parsed.vfs);
        saveVFS(parsed.vfs);
      }
      onLogEvent("SYSTEM", `Restored backup from ${file.name}`);
      setBackupMsg("Backup restored!");
    } catch {
      setBackupMsg("Invalid backup JSON file.");
    }
    e.target.value = "";
    setTimeout(() => setBackupMsg(null), 2400);
  };

  const clearApiKeys = () => {
    try {
      localStorage.removeItem("surekaos_openai_key");
      localStorage.removeItem("surekaos_gemini_key");
    } catch {
      // Ignore
    }
    onLogEvent("SECURITY", "Cleared stored OpenAI/Gemini API keys");
    setBackupMsg("Cleared stored API keys.");
    setTimeout(() => setBackupMsg(null), 2000);
  };

  const vfsSizeKb = Math.max(1, Math.round(JSON.stringify(vfs).length / 1024));
  const initials = (settings.fullName || settings.username || "U")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-full min-h-0 w-full bg-zinc-950 text-zinc-100">
      {/* Left Navigation */}
      <aside className="w-44 shrink-0 border-r border-white/10 bg-zinc-900/60 p-2.5 space-y-1 text-xs">
        <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          Control Center
        </div>
        {[
          { id: "account" as SettingsTab, label: "Account", icon: User },
          { id: "network" as SettingsTab, label: "Network", icon: Network },
          { id: "system" as SettingsTab, label: "System", icon: Monitor },
          { id: "security" as SettingsTab, label: "Security", icon: Shield },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition ${
                tab === item.id
                  ? "bg-emerald-500/20 text-emerald-300 font-medium"
                  : "text-zinc-300 hover:bg-white/5"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </aside>

      {/* Main Settings Content */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 text-xs">
        {tab === "account" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/60 p-3.5">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-zinc-950"
                  style={{ backgroundColor: settings.avatarColor }}
                >
                  {initials}
                </div>
                <div>
                  <div className="text-sm font-semibold">
                    {settings.fullName}
                  </div>
                  <div className="text-zinc-400">
                    {settings.username}@{settings.hostname} · {settings.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onLockScreen}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 font-medium hover:bg-white/15"
              >
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                Lock OS
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-zinc-400">Full Name</label>
                <input
                  value={settings.fullName}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, fullName: e.target.value }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-zinc-400">Username</label>
                <input
                  value={settings.username}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      username: e.target.value || "user",
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 font-mono outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-zinc-400">
                  Sureka Mail Address
                </label>
                <input
                  value={settings.email}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, email: e.target.value }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 font-mono outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-zinc-400">Avatar Accent</label>
              <div className="flex gap-2">
                {AVATAR_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() =>
                      setSettings((p) => ({ ...p, avatarColor: col }))
                    }
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      settings.avatarColor === col
                        ? "border-white scale-110"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-3 space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-medium">Require PIN to unlock Sureka OS</span>
                <input
                  type="checkbox"
                  checked={settings.pinLockEnabled}
                  onChange={(e) => {
                    setSettings((p) => ({
                      ...p,
                      pinLockEnabled: e.target.checked,
                    }));
                    onLogEvent(
                      "ACCOUNT",
                      `PIN lock ${e.target.checked ? "enabled" : "disabled"}`
                    );
                  }}
                  className="accent-emerald-500"
                />
              </label>
              <div className="flex items-center gap-2">
                <span className="text-zinc-400">Lock PIN:</span>
                <input
                  type="password"
                  maxLength={8}
                  value={settings.pinCode}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, pinCode: e.target.value }))
                  }
                  className="w-28 rounded bg-black/40 px-2 py-1 font-mono outline-none ring-1 ring-white/10"
                />
              </div>
            </div>
          </div>
        )}

        {tab === "network" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/60 p-3">
              <div className="flex items-center gap-2.5">
                <Wifi
                  className={`h-5 w-5 ${
                    settings.wifiEnabled && !settings.airplaneMode
                      ? "text-emerald-400"
                      : "text-rose-400"
                  }`}
                />
                <div>
                  <div className="font-semibold">
                    {settings.airplaneMode
                      ? "Airplane Mode Active"
                      : settings.wifiEnabled
                        ? "Connected · SurekaNet-5G"
                        : "Wi-Fi Disconnected"}
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono">
                    IP: 10.10.0.15 · DNS: {settings.dnsServer} ·{" "}
                    {settings.vpnEnabled ? "VPN Encrypted" : "Direct"}
                  </div>
                </div>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  settings.wifiEnabled && !settings.airplaneMode
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                {settings.wifiEnabled && !settings.airplaneMode
                  ? "ONLINE"
                  : "OFFLINE"}
              </span>
            </div>

            <div className="space-y-2">
              <label className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/50 px-3 py-2.5 cursor-pointer">
                <span>Wi-Fi Adapter (eth0 / wlan0)</span>
                <input
                  type="checkbox"
                  checked={settings.wifiEnabled}
                  onChange={(e) => {
                    setSettings((p) => ({
                      ...p,
                      wifiEnabled: e.target.checked,
                    }));
                    onLogEvent(
                      "NETWORK",
                      `Wi-Fi ${e.target.checked ? "connected" : "disconnected"}`
                    );
                  }}
                  className="accent-emerald-500"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/50 px-3 py-2.5 cursor-pointer">
                <span>Airplane Mode (Disconnects Browser, Mail & AI)</span>
                <input
                  type="checkbox"
                  checked={settings.airplaneMode}
                  onChange={(e) => {
                    setSettings((p) => ({
                      ...p,
                      airplaneMode: e.target.checked,
                    }));
                    onLogEvent(
                      "NETWORK",
                      `Airplane mode ${e.target.checked ? "enabled" : "disabled"}`
                    );
                  }}
                  className="accent-emerald-500"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/50 px-3 py-2.5 cursor-pointer">
                <span>SurekaVPN Tunnel (WireGuard Simulation)</span>
                <input
                  type="checkbox"
                  checked={settings.vpnEnabled}
                  onChange={(e) => {
                    setSettings((p) => ({
                      ...p,
                      vpnEnabled: e.target.checked,
                    }));
                    onLogEvent(
                      "NETWORK",
                      `SurekaVPN ${e.target.checked ? "connected" : "disconnected"}`
                    );
                  }}
                  className="accent-emerald-500"
                />
              </label>
            </div>

            <div>
              <label className="mb-1 block text-zinc-400">DNS Resolver</label>
              <select
                value={settings.dnsServer}
                onChange={(e) =>
                  setSettings((p) => ({ ...p, dnsServer: e.target.value }))
                }
                className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 font-mono outline-none"
              >
                <option value="1.1.1.1">1.1.1.1 (Cloudflare)</option>
                <option value="8.8.8.8">8.8.8.8 (Google Public DNS)</option>
                <option value="9.9.9.9">9.9.9.9 (Quad9 Security)</option>
              </select>
            </div>

            <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-3 space-y-2">
              <div className="rounded-xl border border-sky-500/25 bg-sky-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-sky-300">
                  <KeyRound className="h-3.5 w-3.5" />
                  Secret Admin Remote Access (/remote)
                </span>
                <a
                  href="/remote"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sky-500"
                >
                  Open Remote Portal
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="text-[11px] text-zinc-400">
                Set <code className="text-sky-300">SUREKA_REMOTE_TOKEN</code> in{" "}
                <code className="text-sky-300">.env.local</code> (or run{" "}
                <code className="text-emerald-300">start-public.ps1</code>) to
                protect remote host access when Sureka OS is published online.
              </p>
            </div>

            <div className="flex items-center justify-between">
                <span className="font-medium">Network Diagnostics</span>
                <button
                  type="button"
                  onClick={runNetworkPing}
                  disabled={pinging}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1 font-medium text-white hover:bg-sky-500"
                >
                  <Activity className="h-3.5 w-3.5" />
                  {pinging ? "Pinging..." : "Run Ping Test"}
                </button>
              </div>
              {pingResult && (
                <div className="rounded bg-black/50 p-2 font-mono text-[11px] text-emerald-300">
                  {pingResult}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "system" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 font-mono text-[11px]">
              <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-2.5">
                <div className="text-zinc-400">OS Version</div>
                <div className="mt-0.5 font-semibold text-emerald-300">
                  Sureka OS 1.0 (WebOS)
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-2.5">
                <div className="text-zinc-400">VFS Usage</div>
                <div className="mt-0.5 font-semibold text-sky-300">
                  {vfsSizeKb} KB ({Object.keys(vfs).length} nodes)
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-medium">Desktop Wallpaper</label>
              <div className="grid grid-cols-2 gap-2">
                {WALLPAPER_PRESETS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({ ...prev, wallpaperId: wp.id }))
                    }
                    className={`overflow-hidden rounded-xl border text-left transition ${
                      settings.wallpaperId === wp.id
                        ? "border-emerald-400 ring-2 ring-emerald-500/30"
                        : "border-white/10 hover:border-white/25"
                    }`}
                  >
                    <div
                      className="h-12 w-full"
                      style={{ background: wp.style }}
                    />
                    <div className="bg-zinc-900 px-2.5 py-1 text-[11px] font-medium">
                      {wp.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-zinc-400">Hostname</label>
              <input
                value={settings.hostname}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    hostname: e.target.value || "sureka-box",
                  }))
                }
                className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 font-mono outline-none"
              />
            </div>

            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/60 px-3 py-2.5 cursor-pointer">
              <span>Show Linux boot sequence on startup</span>
              <input
                type="checkbox"
                checked={settings.showBootSplash}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    showBootSplash: e.target.checked,
                  }))
                }
                className="accent-emerald-500"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 hover:bg-white/15"
              >
                <Download className="h-3.5 w-3.5" />
                Export OS Backup
              </button>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json"
                onChange={handleImportBackup}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 hover:bg-white/15"
              >
                <Upload className="h-3.5 w-3.5" />
                Restore Backup
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetVFS();
                  onLogEvent("SYSTEM", "Reset Virtual Filesystem to defaults");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-300 hover:bg-rose-500/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset VFS
              </button>
              {backupMsg && (
                <span className="text-emerald-400">{backupMsg}</span>
              )}
            </div>
          </div>
        )}

        {tab === "security" && (
          <div className="space-y-4">
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/60 px-3 py-2.5 cursor-pointer">
              <div>
                <div className="font-semibold text-emerald-300">
                  UFW Firewall Protection
                </div>
                <div className="text-[11px] text-zinc-400">
                  Controls port policies across Sureka OS & Terminal (`ufw status`)
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.firewallEnabled}
                onChange={(e) => {
                  setSettings((p) => ({
                    ...p,
                    firewallEnabled: e.target.checked,
                  }));
                  onLogEvent(
                    "SECURITY",
                    `UFW firewall ${e.target.checked ? "enabled" : "disabled"}`
                  );
                }}
                className="accent-emerald-500"
              />
            </label>

            {/* Firewall Rules */}
            <div className="rounded-xl border border-white/10 bg-zinc-900/40 overflow-hidden">
              <div className="border-b border-white/10 bg-zinc-900 px-3 py-2 font-semibold">
                Firewall Port Rules
              </div>
              <div className="divide-y divide-white/5">
                {settings.firewallRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between px-3 py-2 font-mono"
                  >
                    <div>
                      <span className="text-zinc-100">{rule.port}</span>{" "}
                      <span className="text-zinc-500">({rule.service})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleRule(rule.id)}
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                        rule.action === "ALLOW"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {rule.action}
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5 border-t border-white/10 p-2">
                <input
                  value={newPort}
                  onChange={(e) => setNewPort(e.target.value)}
                  placeholder="Port (e.g. 8080)"
                  className="w-28 rounded bg-black/40 px-2 py-1 font-mono outline-none"
                />
                <input
                  value={newService}
                  onChange={(e) => setNewService(e.target.value)}
                  placeholder="Service"
                  className="flex-1 rounded bg-black/40 px-2 py-1 font-mono outline-none"
                />
                <button
                  type="button"
                  onClick={addFirewallRule}
                  className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-white hover:bg-emerald-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-sky-500/25 bg-sky-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-sky-300">
                  <KeyRound className="h-3.5 w-3.5" />
                  Secret Admin Remote Access (/remote)
                </span>
                <a
                  href="/remote"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sky-500"
                >
                  Open Remote Portal
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="text-[11px] text-zinc-400">
                Set <code className="text-sky-300">SUREKA_REMOTE_TOKEN</code> in{" "}
                <code className="text-sky-300">.env.local</code> (or run{" "}
                <code className="text-emerald-300">start-public.ps1</code>) to
                protect remote host access when Sureka OS is published online.
              </p>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={clearApiKeys}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Stored AI API Keys
              </button>
              {backupMsg && (
                <span className="text-emerald-400">{backupMsg}</span>
              )}
            </div>

            {/* Security Audit Log */}
            <div className="rounded-xl border border-white/10 bg-zinc-900/40 overflow-hidden">
              <div className="border-b border-white/10 bg-zinc-900 px-3 py-2 font-semibold">
                Security & System Audit Log
              </div>
              <div className="max-h-40 overflow-y-auto divide-y divide-white/5 font-mono text-[11px]">
                {auditLogs.length === 0 ? (
                  <div className="p-3 text-zinc-500">No events recorded yet.</div>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log.id} className="flex gap-2 px-3 py-1.5">
                      <span className="shrink-0 text-zinc-500">{log.time}</span>
                      <span className="shrink-0 text-sky-400">[{log.category}]</span>
                      <span className="text-zinc-200">{log.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
