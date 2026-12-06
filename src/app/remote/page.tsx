"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Lock, RefreshCw, ShieldCheck, Terminal } from "lucide-react";
import { DragonSLogo } from "@/components/os/DragonSLogo";
import { IS_STATIC_EXPORT } from "@/lib/os/clientApi";

interface RemoteSysInfo {
  role: string;
  hostname: string;
  platform: string;
  cpus: number;
  uptimeSeconds: number;
  totalMemMb: number;
  freeMemMb: number;
}

export default function SecretRemotePage() {
  const [token, setToken] = useState("");
  const [connected, setConnected] = useState(false);
  const [sysInfo, setSysInfo] = useState<RemoteSysInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [cmd, setCmd] = useState("uname -a && id");
  const [cmdOutput, setCmdOutput] = useState("");
  const [running, setRunning] = useState(false);

  const connectAdmin = async () => {
    if (!token.trim()) return;
    if (IS_STATIC_EXPORT) {
      setError(
        "GitHub Pages serves static files only: /api/remote token authentication requires a Node/Vercel host (npm run start:public or Vercel) so SUREKA_REMOTE_TOKEN stays secret on the server."
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/remote", {
        headers: { Authorization: `Bearer ${token.trim()}` },
      });
      if (res.status === 404) {
        setError(
          "Static host detected (/api/remote unavailable). Run locally with npm run start:public or deploy the repo to Vercel to use server-side SUREKA_REMOTE_TOKEN."
        );
        setConnected(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Authentication failed.");
        setConnected(false);
      } else {
        setSysInfo(data);
        setConnected(true);
      }
    } catch {
      setError("Could not reach /api/remote.");
    } finally {
      setLoading(false);
    }
  };

  const runRemoteAction = async (action: "sysinfo" | "kali-exec") => {
    setRunning(true);
    try {
      const res = await fetch("/api/remote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token.trim()}`,
        },
        body: JSON.stringify({ action, command: cmd }),
      });
      const data = await res.json();
      setCmdOutput(
        res.ok ? data.output || "(empty output)" : `Error: ${data.error}`
      );
    } catch {
      setCmdOutput("Error contacting remote endpoint.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <main className="flex h-screen w-screen flex-col overflow-y-auto bg-[#050810] p-6 text-zinc-100">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-zinc-900">
              <DragonSLogo className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                Sureka OS · Admin Secret Remote Access
              </h1>
              <p className="text-xs text-zinc-400">
                Token-authenticated remote diagnostics & Kali bridge
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Sureka OS Desktop
          </Link>
        </header>

        {!connected ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
              <Lock className="h-4 w-4" />
              Admin Authentication Required
            </div>
            <p className="text-xs text-zinc-400">
              Enter your server-configured <code className="text-sky-300">SUREKA_REMOTE_TOKEN</code>{" "}
              (from <code className="text-sky-300">.env.local</code>) to unlock
              remote administration.
            </p>
            <div className="flex gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-3 py-2">
                <KeyRound className="h-4 w-4 text-zinc-500" />
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && connectAdmin()}
                  placeholder="Enter Admin Remote Token..."
                  className="w-full bg-transparent font-mono text-xs outline-none"
                />
              </div>
              <button
                type="button"
                onClick={connectAdmin}
                disabled={loading}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {loading ? "Verifying..." : "Unlock Remote"}
              </button>
            </div>
            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2.5 text-xs">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <div>
                  <div className="font-semibold text-emerald-300">
                    Admin Remote Session Active ({sysInfo?.hostname})
                  </div>
                  <div className="text-zinc-300">
                    {sysInfo?.platform} · {sysInfo?.cpus} CPUs ·{" "}
                    {sysInfo?.freeMemMb} / {sysInfo?.totalMemMb} MB free
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={connectAdmin}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs hover:bg-white/15"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-sky-300">
                  <Terminal className="h-4 w-4" />
                  Remote Admin Console
                </span>
                <button
                  type="button"
                  onClick={() => runRemoteAction("sysinfo")}
                  className="rounded-lg bg-white/10 px-2.5 py-1 hover:bg-white/15"
                >
                  Fetch Live SysInfo
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  value={cmd}
                  onChange={(e) => setCmd(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && runRemoteAction("kali-exec")
                  }
                  className="flex-1 rounded-xl border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => runRemoteAction("kali-exec")}
                  disabled={running}
                  className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                >
                  {running ? "Running..." : "Run in Kali WSL"}
                </button>
              </div>
              {cmdOutput && (
                <pre className="max-h-64 overflow-auto rounded-xl border border-white/10 bg-black/70 p-3 font-mono text-xs text-zinc-200 whitespace-pre-wrap">
                  {cmdOutput}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
