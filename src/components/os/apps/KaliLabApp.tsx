"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Network,
  RefreshCw,
  Shield,
  Terminal as TerminalIcon,
  Wrench,
} from "lucide-react";
import { IS_STATIC_EXPORT } from "@/lib/os/clientApi";

interface KaliBridgeStatus {
  platform: string;
  wslInstalled: boolean;
  wslDistros: string[];
  kaliWslDistro: string | null;
  dockerInstalled: boolean;
  kaliDockerContainer: string | null;
  kaliDockerImage: boolean;
  ready: boolean;
}

type KaliTab = "bridge" | "crypto" | "network" | "tools";

const KALI_TOOLS = [
  {
    name: "nmap",
    category: "Network Discovery",
    command: "nmap -sV -sC 127.0.0.1",
    desc: "Service & version detection scan against an authorized local/lab host.",
  },
  {
    name: "tshark",
    category: "Packet Analysis",
    command: "tshark -i eth0 -c 25",
    desc: "Capture and inspect 25 packets from the primary network interface.",
  },
  {
    name: "ss / netstat",
    category: "Socket Inspection",
    command: "ss -tulnp",
    desc: "List listening TCP/UDP sockets and owning processes.",
  },
  {
    name: "nikto",
    category: "Web Audit",
    command: "nikto -h http://localhost:3000",
    desc: "Inspect local web server headers and misconfigurations.",
  },
  {
    name: "gobuster",
    category: "Directory Enumeration",
    command: "gobuster dir -u http://localhost:3000 -w /usr/share/wordlists/dirb/common.txt",
    desc: "Enumerate routes on an authorized local development target.",
  },
  {
    name: "openssl",
    category: "TLS & Certs",
    command: "openssl s_client -connect localhost:443 -showcerts",
    desc: "Inspect TLS handshake and X.509 certificate chain.",
  },
];

function computeSubnet(cidr: string) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(
    cidr.trim()
  );
  if (!match) return null;
  const octets = match.slice(1, 5).map(Number);
  const prefix = Number(match[5]);
  if (octets.some((o) => o < 0 || o > 255) || prefix < 0 || prefix > 32) {
    return null;
  }

  const ipInt =
    ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const netInt = (ipInt & maskInt) >>> 0;
  const bcastInt = (netInt | (~maskInt >>> 0)) >>> 0;

  const toIp = (n: number) =>
    [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");

  const totalAddresses = Math.pow(2, 32 - prefix);
  const usableHosts = prefix >= 31 ? totalAddresses : Math.max(0, totalAddresses - 2);
  const firstHost = prefix >= 31 ? netInt : (netInt + 1) >>> 0;
  const lastHost = prefix >= 31 ? bcastInt : (bcastInt - 1) >>> 0;

  return {
    network: toIp(netInt),
    broadcast: toIp(bcastInt),
    netmask: toIp(maskInt),
    firstHost: toIp(firstHost),
    lastHost: toIp(lastHost),
    usableHosts,
  };
}

function decodeJwtSafe(token: string) {
  const parts = token.trim().split(".");
  if (parts.length < 2) return null;
  try {
    const parsePart = (p: string) => {
      const b64 = p.replace(/-/g, "+").replace(/_/g, "/");
      const pad = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
      return JSON.stringify(JSON.parse(atob(pad)), null, 2);
    };
    return {
      header: parsePart(parts[0]),
      payload: parsePart(parts[1]),
      signaturePresent: Boolean(parts[2]),
    };
  } catch {
    return null;
  }
}

export function KaliLabApp() {
  const [tab, setTab] = useState<KaliTab>("bridge");
  const [status, setStatus] = useState<KaliBridgeStatus | null>(null);
  const [checking, setChecking] = useState(false);

  // Live bridge runner
  const [bridgeCmd, setBridgeCmd] = useState("uname -a && cat /etc/os-release");
  const [bridgeOutput, setBridgeOutput] = useState<string>("");
  const [runningCmd, setRunningCmd] = useState(false);

  // Crypto lab
  const [cryptoInput, setCryptoInput] = useState("SurekaOS-Kali-Lab");
  const [sha256, setSha256] = useState("");
  const [sha512, setSha512] = useState("");
  const [jwtInput, setJwtInput] = useState(
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzZW5rdSIsIm9zIjoiU3VyZWthT1MiLCJyb2xlIjoiYWRtaW4ifQ.demo"
  );

  // Subnet lab
  const [cidrInput, setCidrInput] = useState("192.168.1.42/24");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchStatus = async () => {
    if (IS_STATIC_EXPORT) {
      setStatus(null);
      return;
    }
    setChecking(true);
    try {
      const res = await fetch("/api/kali");
      if (!res.ok) {
        setStatus(null);
      } else {
        const data = (await res.json()) as KaliBridgeStatus;
        setStatus(data);
      }
    } catch {
      setStatus(null);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (IS_STATIC_EXPORT) return;
    let active = true;
    fetch("/api/kali")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: KaliBridgeStatus | null) => {
        if (active && d) setStatus(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function computeHashes() {
      if (typeof crypto === "undefined" || !crypto.subtle) return;
      const bytes = new TextEncoder().encode(cryptoInput);
      const [h256, h512] = await Promise.all([
        crypto.subtle.digest("SHA-256", bytes),
        crypto.subtle.digest("SHA-512", bytes),
      ]);
      const toHex = (buf: ArrayBuffer) =>
        Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      if (!cancelled) {
        setSha256(toHex(h256));
        setSha512(toHex(h512));
      }
    }
    void computeHashes();
    return () => {
      cancelled = true;
    };
  }, [cryptoInput]);

  const runBridgeCommand = async () => {
    if (!bridgeCmd.trim() || runningCmd) return;
    if (IS_STATIC_EXPORT) {
      setBridgeOutput(
        "Running in static GitHub Pages mode: /api/kali host bridge requires running Sureka OS locally (npm run dev) or on a Node/Vercel host. Crypto Lab, JWT Inspector, and IPv4 Subnet Calculator tabs run 100% in your browser."
      );
      return;
    }
    setRunningCmd(true);
    try {
      const res = await fetch("/api/kali", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: bridgeCmd, runtime: "auto" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBridgeOutput(data.error ?? "Failed to execute on Kali runtime.");
      } else {
        setBridgeOutput(
          `[${data.runtime} | exit ${data.exitCode}]\n${data.stdout || ""}${
            data.stderr ? `\n[stderr]\n${data.stderr}` : ""
          }`
        );
      }
    } catch {
      setBridgeOutput("Error reaching /api/kali bridge.");
    } finally {
      setRunningCmd(false);
    }
  };

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1400);
    } catch {
      // Ignore
    }
  };

  const subnet = computeSubnet(cidrInput);
  const decodedJwt = decodeJwtSafe(jwtInput);

  let base64Encoded = "";
  try {
    base64Encoded = btoa(unescape(encodeURIComponent(cryptoInput)));
  } catch {
    base64Encoded = "";
  }

  return (
    <div className="flex h-full w-full flex-col bg-[#060b14] text-zinc-100">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-500/20 bg-[#0a1324] px-3 py-2">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-sky-400" />
          <span className="text-xs font-semibold tracking-wide text-sky-300">
            KALI LINUX LAB · SUREKA OS
          </span>
        </div>

        <div className="flex items-center gap-1 text-xs">
          {[
            { id: "bridge" as KaliTab, label: "Live Bridge", icon: TerminalIcon },
            { id: "crypto" as KaliTab, label: "Crypto & JWT", icon: KeyRound },
            { id: "network" as KaliTab, label: "Subnet Calc", icon: Network },
            { id: "tools" as KaliTab, label: "Tools Guide", icon: Wrench },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                  tab === item.id
                    ? "bg-sky-500/20 text-sky-300 font-medium ring-1 ring-sky-500/40"
                    : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === "bridge" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-sky-500/20 bg-sky-950/20 p-3">
              <div>
                <div className="text-xs font-semibold text-sky-300">
                  Local Kali Linux Runtime Status (WSL2 / Docker)
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  {status
                    ? status.ready
                      ? `Connected: ${
                          status.kaliWslDistro
                            ? `WSL2 (${status.kaliWslDistro})`
                            : status.kaliDockerContainer
                              ? `Docker Container (${status.kaliDockerContainer})`
                              : "Docker Image (kalilinux/kali-rolling)"
                        }`
                      : `WSL2 available: ${status.wslInstalled ? "Yes" : "No"} · Kali distro installed: No · Docker: ${status.dockerInstalled ? "Yes" : "No"}`
                    : "Checking local host runtimes..."}
                </div>
              </div>
              <button
                type="button"
                onClick={fetchStatus}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs hover:bg-white/10"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>

            {status && !status.ready && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 p-3.5 text-xs space-y-2">
                <div className="font-semibold text-amber-300">
                  Enable Full Native Kali Linux on this Windows PC
                </div>
                <p className="text-zinc-300">
                  Run either command in Windows PowerShell (Admin) to attach a real
                  Kali Linux kernel/container to Sureka OS:
                </p>
                <div className="space-y-1.5 font-mono">
                  <div className="flex items-center justify-between rounded bg-black/50 px-2.5 py-1.5 text-sky-300">
                    <span>wsl --install -d kali-linux</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText("wsl_cmd", "wsl --install -d kali-linux")
                      }
                      className="text-zinc-400 hover:text-white"
                    >
                      {copiedKey === "wsl_cmd" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between rounded bg-black/50 px-2.5 py-1.5 text-sky-300">
                    <span>docker pull kalilinux/kali-rolling</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText("docker_cmd", "docker pull kalilinux/kali-rolling")
                      }
                      className="text-zinc-400 hover:text-white"
                    >
                      {copiedKey === "docker_cmd" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-400">
                Execute in Local Kali Shell (/api/kali)
              </label>
              <div className="flex gap-2">
                <input
                  value={bridgeCmd}
                  onChange={(e) => setBridgeCmd(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runBridgeCommand()}
                  className="flex-1 rounded-lg border border-white/10 bg-black/50 px-3 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-sky-500/50"
                />
                <button
                  type="button"
                  onClick={runBridgeCommand}
                  disabled={runningCmd}
                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-50"
                >
                  {runningCmd ? "Running..." : "Run"}
                </button>
              </div>
              {bridgeOutput && (
                <pre className="max-h-56 overflow-auto rounded-xl border border-white/10 bg-black/70 p-3 font-mono text-xs text-zinc-200 whitespace-pre-wrap">
                  {bridgeOutput}
                </pre>
              )}
            </div>
          </div>
        )}

        {tab === "crypto" && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">
                Input Text (Real WebCrypto Hashing & Encoding)
              </label>
              <textarea
                rows={2}
                value={cryptoInput}
                onChange={(e) => setCryptoInput(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-black/40 p-2.5 font-mono text-xs outline-none focus:border-sky-500/50"
              />
            </div>

            <div className="space-y-2 text-xs font-mono">
              {[
                { label: "SHA-256", val: sha256 },
                { label: "SHA-512", val: sha512 },
                { label: "Base64", val: base64Encoded },
              ].map((row) => (
                <div
                  key={row.label}
                  className="rounded-lg border border-white/10 bg-zinc-900/60 p-2.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-sky-400 mb-1">
                    <span>{row.label}</span>
                    <button
                      type="button"
                      onClick={() => copyText(row.label, row.val)}
                      className="text-zinc-400 hover:text-white"
                    >
                      {copiedKey === row.label ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="break-all text-zinc-200">{row.val || "—"}</div>
                </div>
              ))}
            </div>

            <div className="border-t border-white/10 pt-3">
              <label className="block text-xs font-medium text-zinc-400 mb-1">
                JWT Inspector
              </label>
              <input
                value={jwtInput}
                onChange={(e) => setJwtInput(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 font-mono text-xs outline-none focus:border-sky-500/50"
              />
              {decodedJwt ? (
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <pre className="overflow-auto rounded-lg border border-white/10 bg-black/50 p-2.5 text-sky-300">
                    {decodedJwt.header}
                  </pre>
                  <pre className="overflow-auto rounded-lg border border-white/10 bg-black/50 p-2.5 text-emerald-300">
                    {decodedJwt.payload}
                  </pre>
                </div>
              ) : (
                <div className="mt-1.5 text-xs text-rose-400">
                  Enter a valid JWT (header.payload.signature)
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "network" && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">
                IPv4 CIDR Subnet Calculator
              </label>
              <input
                value={cidrInput}
                onChange={(e) => setCidrInput(e.target.value)}
                placeholder="192.168.1.42/24"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-sm outline-none focus:border-sky-500/50"
              />
            </div>

            {subnet ? (
              <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
                {[
                  ["Network Address", subnet.network],
                  ["Broadcast Address", subnet.broadcast],
                  ["Subnet Mask", subnet.netmask],
                  ["Usable Hosts", String(subnet.usableHosts)],
                  ["First Host", subnet.firstHost],
                  ["Last Host", subnet.lastHost],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-lg border border-white/10 bg-zinc-900/60 p-2.5"
                  >
                    <div className="text-[11px] text-zinc-400">{k}</div>
                    <div className="mt-0.5 text-sm font-semibold text-sky-300">
                      {v}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-rose-400">
                Invalid CIDR notation (use e.g. 10.10.10.5/24).
              </div>
            )}
          </div>
        )}

        {tab === "tools" && (
          <div className="grid grid-cols-1 gap-2.5">
            {KALI_TOOLS.map((tool) => (
              <div
                key={tool.name}
                className="rounded-xl border border-white/10 bg-zinc-900/50 p-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-sky-300">
                      {tool.name}
                    </span>
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">
                      {tool.category}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(tool.name, tool.command)}
                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-zinc-400 hover:bg-white/10 hover:text-white"
                  >
                    {copiedKey === tool.name ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1 text-xs text-zinc-400">{tool.desc}</p>
                <div className="mt-2 rounded bg-black/50 px-2.5 py-1.5 font-mono text-xs text-emerald-300">
                  $ {tool.command}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
