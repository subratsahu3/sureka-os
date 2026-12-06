"use client";

import React, { useEffect, useRef, useState } from "react";
import { BuiltinAppId, OSSettings, OSWindow } from "@/lib/os/types";
import {
  VFSMap,
  listDir,
  makeVFSDir,
  removeVFSNode,
  resolvePath,
  writeVFSFile,
} from "@/lib/os/vfs";
import { IS_STATIC_EXPORT, streamSenkuChat } from "@/lib/os/clientApi";

interface TerminalAppProps {
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  windows: OSWindow[];
  username: string;
  hostname: string;
  settings?: OSSettings;
  onLaunchApp: (
    appId: BuiltinAppId,
    props?: OSWindow["props"],
    customTitle?: string
  ) => void;
  onCloseSelf?: () => void;
}

interface TermLine {
  id: string;
  text: string;
  tone?: "normal" | "accent" | "error" | "muted" | "prompt";
}

function makeLine(text: string, tone: TermLine["tone"] = "normal"): TermLine {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    text,
    tone,
  };
}

export function TerminalApp({
  vfs,
  setVfs,
  windows,
  username,
  hostname,
  settings,
  onLaunchApp,
  onCloseSelf,
}: TerminalAppProps) {
  const [cwd, setCwd] = useState("/home/user");
  const [cmdInput, setCmdInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [isBusy, setIsBusy] = useState(false);
  const [lines, setLines] = useState<TermLine[]>([
    {
      id: "init_1",
      text: "Sureka OS Kernel 6.8.0-sureka (x86_64-web) — /bin/lsh",
      tone: "accent",
    },
    {
      id: "init_2",
      text: 'Type "help" for commands, "neofetch" for system info, or "ask <question>" to query Senku AI.',
      tone: "muted",
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  const append = (...newLines: TermLine[]) => {
    setLines((prev) => [...prev, ...newLines]);
  };

  const runCommand = async (raw: string) => {
    const trimmed = raw.trim();
    const shortCwd = cwd.startsWith("/home/user")
      ? "~" + cwd.slice("/home/user".length)
      : cwd;
    append(makeLine(`${username}@${hostname}:${shortCwd}$ ${trimmed}`, "prompt"));
    if (!trimmed) return;

    setHistory((prev) => [trimmed, ...prev.slice(0, 49)]);
    setHistoryIdx(-1);

    // Strip leading sudo smoothly
    const effective = trimmed.replace(/^sudo\s+/i, "");

    // Handle echo ... > file redirect
    const redirectMatch = /^echo\s+(.+?)\s*(>>?)\s*(\S+)$/.exec(effective);
    if (redirectMatch) {
      const text = redirectMatch[1].replace(/^["']|["']$/g, "");
      const op = redirectMatch[2];
      const target = resolvePath(cwd, redirectMatch[3]);
      const existing = vfs[target]?.type === "file" ? vfs[target].content ?? "" : "";
      const nextContent =
        op === ">>" ? `${existing}${existing.endsWith("\n") || !existing ? "" : "\n"}${text}\n` : `${text}\n`;
      const res = writeVFSFile(vfs, target, nextContent);
      if (res.error) append(makeLine(res.error, "error"));
      else setVfs(res.vfs);
      return;
    }

    // Parse simple args respecting quotes
    const parts =
      effective.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g)?.map((p) =>
        p.replace(/^["']|["']$/g, "")
      ) ?? [];
    const cmd = parts[0]?.toLowerCase() ?? "";
    const args = parts.slice(1);

    setIsBusy(true);
    try {
      switch (cmd) {
      case "help":
        append(
          makeLine("Available Sureka OS Shell Commands:", "accent"),
          makeLine("  ls, ll [dir]        List directory contents"),
          makeLine("  cd [dir]            Change working directory"),
          makeLine("  pwd                 Print working directory"),
          makeLine("  cat <file>          Display file contents"),
          makeLine("  mkdir <dir>         Create directory"),
          makeLine("  touch <file>        Create empty file"),
          makeLine("  echo <txt> > <file> Write text to file"),
          makeLine("  rm <path>           Remove file or directory"),
          makeLine("  neofetch            Show Sureka OS system summary"),
          makeLine("  uname [-a]          Print kernel & OS info"),
          makeLine("  ps                  List active OS window processes"),
          makeLine("  free [-h]           Show memory & VFS usage"),
          makeLine("  open <app>          Launch app (senku, kali, browser, notepad, sheets, word, slides, mail, settings)"),
          makeLine("  run <file.html>     Run a custom HTML app from VFS"),
          makeLine("  ask <prompt>        Stream an answer from Senku AI in terminal"),
          makeLine("  kali status         Detect local WSL2 / Docker Kali Linux runtime"),
          makeLine("  kali exec <cmd>     Execute command in local Kali WSL2/Docker"),
          makeLine("  nmap <local-host>   Lab port inspection (127.0.0.1 / localhost / 10.10.*)"),
          makeLine("  ufw status          Show Sureka OS firewall status & rules"),
          makeLine("  remote              Show Secret Admin Remote Access portal info"),
          makeLine("  ping <host>         Test local network latency"),
          makeLine("  ifconfig / netstat  Inspect Sureka OS virtual interfaces & ports"),
          makeLine("  hash <alg> <text>   Compute sha256, sha512, or base64"),
          makeLine("  jwt <token>         Decode JWT header & payload"),
          makeLine("  apt <update|list>   Kali rolling repository status"),
          makeLine("  clear               Clear terminal output")
        );
        break;

      case "clear":
        setLines([]);
        break;

      case "pwd":
        append(makeLine(cwd));
        break;

      case "whoami":
        append(makeLine(username));
        break;

      case "id":
        append(
          makeLine(
            username === "admin"
              ? `uid=0(admin) gid=0(root) groups=0(root),27(sudo),130(kali-lab),999(sureka-remote)`
              : `uid=1000(${username}) gid=1000(${username}) groups=1000(${username}),27(sudo),130(kali-lab)`
          )
        );
        break;

      case "env":
        append(
          makeLine(`USER=${username}`),
          makeLine(`HOSTNAME=${hostname}`),
          makeLine(`HOME=/home/user`),
          makeLine(`PWD=${cwd}`),
          makeLine(`SHELL=/bin/lsh`),
          makeLine(`OS=Sureka OS 1.0`),
          makeLine(`TERM=xterm-256color`)
        );
        break;

      case "history":
        if (history.length === 0) {
          append(makeLine("(no command history yet)", "muted"));
        } else {
          [...history].reverse().forEach((h, idx) => {
            append(makeLine(`  ${String(idx + 1).padStart(3)}  ${h}`));
          });
        }
        break;

      case "which":
        if (!args[0]) append(makeLine("which: missing command name", "error"));
        else append(makeLine(`/usr/bin/${args[0]}`));
        break;

      case "exit":
        if (onCloseSelf) {
          onCloseSelf();
        } else {
          append(makeLine("logout", "muted"));
        }
        break;

      case "hostname":
        append(makeLine(hostname));
        break;

      case "date":
        append(makeLine(new Date().toString()));
        break;

      case "uname":
        append(
          makeLine(
            args.includes("-a")
              ? `Linux ${hostname} 6.8.0-sureka #1 SMP PREEMPT_DYNAMIC x86_64 WebOS GNU/Linux`
              : "SurekaOS"
          )
        );
        break;

      case "neofetch": {
        const fileCount = Object.values(vfs).filter((n) => n.type === "file").length;
        append(
          makeLine("   ____                  _           ___  ____  ", "accent"),
          makeLine("  / ___| _   _ _ __ ___| | ____ _   / _ \\/ ___| ", "accent"),
          makeLine("  \\___ \\| | | | '__/ _ \\ |/ / _` | | | | \\___ \\ ", "accent"),
          makeLine("   ___) | |_| | | |  __/   < (_| | | |_| |___) |", "accent"),
          makeLine("  |____/ \\__,_|_|  \\___|_|\\_\\__,_|  \\___/|____/ ", "accent"),
          makeLine(`  ${username}@${hostname}`, "accent"),
          makeLine(`  OS: Sureka OS 1.0 (Lightweight Linux-style WebOS)`),
          makeLine(`  Kernel: 6.8.0-sureka-web`),
          makeLine(`  Shell: /bin/lsh`),
          makeLine(`  WM: SurekaWM (Wayland-inspired)`),
          makeLine(`  Windows Active: ${windows.length}`),
          makeLine(`  VFS Files: ${fileCount} nodes persisted`),
          makeLine(`  AI Engine: Senku AI (/chat & /senku) integrated`)
        );
        break;
      }

      case "ls":
      case "ll": {
        const targetArg = args.find((a) => !a.startsWith("-")) ?? ".";
        const target = resolvePath(cwd, targetArg);
        const node = vfs[target];
        if (!node) {
          append(makeLine(`ls: cannot access '${targetArg}': No such file or directory`, "error"));
          break;
        }
        if (node.type === "file") {
          append(makeLine(node.name));
          break;
        }
        const entries = listDir(vfs, target);
        if (entries.length === 0) {
          append(makeLine("(empty directory)", "muted"));
        } else if (cmd === "ll" || args.includes("-la") || args.includes("-l")) {
          entries.forEach((e) => {
            const typeFlag = e.node.type === "dir" ? "drwxr-xr-x" : "-rw-r--r--";
            const size = e.node.type === "file" ? (e.node.content?.length ?? 0) : 4096;
            const suffix = e.node.type === "dir" ? "/" : "";
            append(
              makeLine(
                `${typeFlag}  ${String(size).padStart(6, " ")}  ${e.node.name}${suffix}`,
                e.node.type === "dir" ? "accent" : "normal"
              )
            );
          });
        } else {
          append(
            makeLine(
              entries
                .map((e) => (e.node.type === "dir" ? `${e.node.name}/` : e.node.name))
                .join("   ")
            )
          );
        }
        break;
      }

      case "cd": {
        const target = resolvePath(cwd, args[0] ?? "~");
        const node = vfs[target];
        if (!node) append(makeLine(`cd: ${args[0]}: No such file or directory`, "error"));
        else if (node.type !== "dir")
          append(makeLine(`cd: ${args[0]}: Not a directory`, "error"));
        else setCwd(target);
        break;
      }

      case "cat": {
        if (!args[0]) {
          append(makeLine("cat: missing file operand", "error"));
          break;
        }
        const target = resolvePath(cwd, args[0]);
        const node = vfs[target];
        if (!node) append(makeLine(`cat: ${args[0]}: No such file or directory`, "error"));
        else if (node.type === "dir")
          append(makeLine(`cat: ${args[0]}: Is a directory`, "error"));
        else {
          const contentLines = (node.content ?? "").split("\n");
          contentLines.forEach((l) => append(makeLine(l)));
        }
        break;
      }

      case "mkdir": {
        if (!args[0]) {
          append(makeLine("mkdir: missing operand", "error"));
          break;
        }
        const res = makeVFSDir(vfs, resolvePath(cwd, args[0]));
        if (res.error) append(makeLine(`mkdir: ${res.error}`, "error"));
        else setVfs(res.vfs);
        break;
      }

      case "touch": {
        if (!args[0]) {
          append(makeLine("touch: missing file operand", "error"));
          break;
        }
        const target = resolvePath(cwd, args[0]);
        if (!vfs[target]) {
          const res = writeVFSFile(vfs, target, "");
          if (res.error) append(makeLine(`touch: ${res.error}`, "error"));
          else setVfs(res.vfs);
        }
        break;
      }

      case "rm": {
        const targetArg = args.find((a) => !a.startsWith("-"));
        if (!targetArg) {
          append(makeLine("rm: missing operand", "error"));
          break;
        }
        const res = removeVFSNode(vfs, resolvePath(cwd, targetArg));
        if (res.error) append(makeLine(`rm: ${res.error}`, "error"));
        else setVfs(res.vfs);
        break;
      }

      case "cp": {
        if (args.length < 2) {
          append(makeLine("cp: missing file operand", "error"));
          break;
        }
        const src = resolvePath(cwd, args[0]);
        const dst = resolvePath(cwd, args[1]);
        const srcNode = vfs[src];
        if (!srcNode || srcNode.type !== "file") {
          append(makeLine(`cp: cannot stat '${args[0]}': No such file`, "error"));
          break;
        }
        const res = writeVFSFile(vfs, dst, srcNode.content ?? "");
        if (res.error) append(makeLine(`cp: ${res.error}`, "error"));
        else setVfs(res.vfs);
        break;
      }

      case "mv": {
        if (args.length < 2) {
          append(makeLine("mv: missing file operand", "error"));
          break;
        }
        const src = resolvePath(cwd, args[0]);
        const dst = resolvePath(cwd, args[1]);
        const srcNode = vfs[src];
        if (!srcNode || srcNode.type !== "file") {
          append(makeLine(`mv: cannot stat '${args[0]}': No such file`, "error"));
          break;
        }
        const w = writeVFSFile(vfs, dst, srcNode.content ?? "");
        if (w.error) {
          append(makeLine(`mv: ${w.error}`, "error"));
          break;
        }
        const rm = removeVFSNode(w.vfs, src);
        if (rm.error) append(makeLine(`mv: ${rm.error}`, "error"));
        else setVfs(rm.vfs);
        break;
      }

      case "head":
      case "tail": {
        const targetArg = args.find((a) => !a.startsWith("-"));
        if (!targetArg) {
          append(makeLine(`${cmd}: missing file operand`, "error"));
          break;
        }
        const target = resolvePath(cwd, targetArg);
        const node = vfs[target];
        if (!node || node.type !== "file") {
          append(makeLine(`${cmd}: ${targetArg}: No such file`, "error"));
          break;
        }
        const fileLines = (node.content ?? "").split("\n");
        const slice = cmd === "head" ? fileLines.slice(0, 10) : fileLines.slice(-10);
        slice.forEach((l) => append(makeLine(l)));
        break;
      }

      case "grep": {
        if (args.length < 2) {
          append(makeLine("Usage: grep <pattern> <file>", "error"));
          break;
        }
        const pattern = args[0].toLowerCase();
        const target = resolvePath(cwd, args[1]);
        const node = vfs[target];
        if (!node || node.type !== "file") {
          append(makeLine(`grep: ${args[1]}: No such file`, "error"));
          break;
        }
        const matches = (node.content ?? "")
          .split("\n")
          .filter((l) => l.toLowerCase().includes(pattern));
        if (matches.length === 0) append(makeLine("(no matches)", "muted"));
        else matches.forEach((l) => append(makeLine(l, "accent")));
        break;
      }

      case "echo":
        append(makeLine(args.join(" ")));
        break;

      case "ps":
        append(makeLine("  PID  APP          STATE      TITLE", "accent"));
        windows.forEach((w, idx) => {
          append(
            makeLine(
              `  ${String(100 + idx).padEnd(5)}${w.appId.padEnd(13)}${(w.minimized ? "SLEEP" : "RUN  ").padEnd(11)}${w.title}`
            )
          );
        });
        break;

      case "free": {
        const bytes = JSON.stringify(vfs).length;
        append(
          makeLine("               total        used        free", "accent"),
          makeLine(`Mem:           512Mi        ${42 + windows.length * 14}Mi       ${470 - windows.length * 14}Mi`),
          makeLine(`VFS Storage:   5120Ki       ${Math.max(1, Math.round(bytes / 1024))}Ki       ${5120 - Math.round(bytes / 1024)}Ki`)
        );
        break;
      }

      case "remote":
        append(
          makeLine("Sureka OS Secret Admin Remote Access:", "accent"),
          makeLine("  Portal URL: /remote"),
          makeLine("  API Endpoint: /api/remote (Authorization: Bearer <SUREKA_REMOTE_TOKEN>)"),
          makeLine("  Tip: Run .\\start-public.ps1 on Windows to expose Sureka OS publicly via Cloudflare Tunnel.", "muted")
        );
        break;

      case "ufw": {
        const fwOn = settings?.firewallEnabled ?? true;
        append(
          makeLine(`Status: ${fwOn ? "active" : "inactive"}`, fwOn ? "accent" : "error")
        );
        if (fwOn && settings?.firewallRules) {
          append(makeLine("To                         Action      Service"));
          settings.firewallRules.forEach((r) => {
            append(
              makeLine(
                `${r.port.padEnd(27)}${r.action.padEnd(12)}${r.service}`,
                r.action === "ALLOW" ? "normal" : "error"
              )
            );
          });
        }
        break;
      }

      case "ping": {
        const target = args[0] ?? "127.0.0.1";
        if (settings && (settings.airplaneMode || !settings.wifiEnabled)) {
          append(makeLine(`ping: ${target}: Network is unreachable (Offline)`, "error"));
          break;
        }
        const t0 = performance.now();
        try {
          await fetch("/api/kali");
          const ms = Math.max(1, Math.round(performance.now() - t0));
          append(
            makeLine(`PING ${target} (127.0.0.1) 56(84) bytes of data.`, "accent"),
            makeLine(`64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=${ms} ms`),
            makeLine(`64 bytes from 127.0.0.1: icmp_seq=2 ttl=64 time=${ms} ms`),
            makeLine(`--- ${target} ping statistics ---`, "muted"),
            makeLine(`2 packets transmitted, 2 received, 0% packet loss`, "accent")
          );
        } catch {
          append(makeLine(`ping: ${target}: Host unreachable`, "error"));
        }
        break;
      }

      case "ifconfig":
      case "ip":
        append(
          makeLine(
            `eth0: flags=${settings && (!settings.wifiEnabled || settings.airplaneMode) ? "4098<BROADCAST,MULTICAST> (DOWN)" : "4163<UP,BROADCAST,RUNNING,MULTICAST>"}  mtu 1500`,
            "accent"
          ),
          makeLine("        inet 10.10.0.15  netmask 255.255.255.0  broadcast 10.10.0.255"),
          makeLine(`        dns ${settings?.dnsServer ?? "1.1.1.1"}  vpn=${settings?.vpnEnabled ? "active" : "off"}`),
          makeLine("lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536", "accent"),
          makeLine("        inet 127.0.0.1  netmask 255.0.0.0")
        );
        break;

      case "netstat":
      case "ss":
        append(
          makeLine("Proto Recv-Q Send-Q Local Address           State       PID/Program", "accent"),
          makeLine("tcp        0      0 127.0.0.1:3000          LISTEN      101/sureka-httpd"),
          makeLine("tcp        0      0 127.0.0.1:11434         LISTEN      102/senku-neural"),
          makeLine("tcp        0      0 10.10.0.15:22           LISTEN      103/sureka-sshd")
        );
        break;

      case "apt":
      case "apt-get": {
        const sub = args[0]?.toLowerCase();
        if (sub === "update") {
          append(
            makeLine("Hit:1 http://http.kali.org/kali kali-rolling InRelease", "accent"),
            makeLine("Reading package lists... Done"),
            makeLine("All Sureka OS Kali Lab tools are up to date.")
          );
        } else {
          append(
            makeLine("Listing... Done (Sureka OS + Kali Rolling)", "accent"),
            makeLine("nmap/kali-rolling         7.95  amd64 [installed,local-lab]"),
            makeLine("hash-utils/kali-rolling   1.0   amd64 [installed,webcrypto]"),
            makeLine("jwt-inspector/kali-rolling 1.0  all   [installed]"),
            makeLine("senku-ai/sureka           1.0   all   [installed]")
          );
        }
        break;
      }

      case "hash": {
        const alg = args[0]?.toLowerCase();
        const text = args.slice(1).join(" ");
        if (!alg || !text) {
          append(makeLine("Usage: hash <sha256|sha512|base64> <text>", "error"));
          break;
        }
        if (alg === "base64") {
          append(makeLine(btoa(unescape(encodeURIComponent(text))), "accent"));
          break;
        }
        if (alg === "sha256" || alg === "sha512") {
          const digestAlg = alg === "sha256" ? "SHA-256" : "SHA-512";
          const buf = await crypto.subtle.digest(
            digestAlg,
            new TextEncoder().encode(text)
          );
          const hex = Array.from(new Uint8Array(buf))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
          append(makeLine(`${alg}: ${hex}`, "accent"));
        } else {
          append(makeLine(`Unsupported algorithm: ${alg}`, "error"));
        }
        break;
      }

      case "jwt": {
        const token = args[0];
        if (!token) {
          append(makeLine("Usage: jwt <header.payload.signature>", "error"));
          break;
        }
        const segments = token.split(".");
        if (segments.length < 2) {
          append(makeLine("Invalid JWT format.", "error"));
          break;
        }
        try {
          const decodeSeg = (s: string) => {
            const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
            const pad = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
            return JSON.stringify(JSON.parse(atob(pad)), null, 2);
          };
          append(makeLine("Header:", "accent"));
          decodeSeg(segments[0]).split("\n").forEach((l) => append(makeLine(l)));
          append(makeLine("Payload:", "accent"));
          decodeSeg(segments[1]).split("\n").forEach((l) => append(makeLine(l)));
        } catch {
          append(makeLine("Failed to decode JWT segments.", "error"));
        }
        break;
      }

      case "nmap": {
        const target = args.find((a) => !a.startsWith("-")) ?? "127.0.0.1";
        const isLocalLab =
          target === "localhost" ||
          target.startsWith("127.") ||
          target.startsWith("10.") ||
          target.startsWith("192.168.");
        if (!isLocalLab) {
          append(
            makeLine(
              `Sandbox guard: browser nmap simulator only scans local/lab targets (localhost, 127.x, 10.x, 192.168.x).`,
              "error"
            ),
            makeLine(
              `For authorized external targets, attach local WSL2/Docker Kali via "kali status".`,
              "muted"
            )
          );
          break;
        }
        append(
          makeLine(`Starting Nmap 7.95 (Sureka OS Kali Lab) for ${target}`, "accent"),
          makeLine("PORT      STATE  SERVICE       VERSION"),
          makeLine("22/tcp    open   ssh           SurekaSSH 9.6"),
          makeLine("3000/tcp  open   http          SurekaOS Next.js WebUI"),
          makeLine("11434/tcp open   senku-neural  Senku AI Streaming Engine"),
          makeLine("Nmap done: 1 IP address (1 host up) scanned in 0.14 seconds", "muted")
        );
        break;
      }

      case "kali": {
        const sub = args[0]?.toLowerCase() ?? "status";
        if (sub === "status") {
          if (IS_STATIC_EXPORT) {
            append(
              makeLine(
                "Static Web mode (GitHub Pages): browser-native Kali tools (nmap, hash, jwt, whoami, ifconfig, Kali Lab) work offline; host WSL2/Docker bridge requires Node/Vercel server.",
                "accent"
              )
            );
            break;
          }
          append(makeLine("Checking local WSL2 / Docker Kali runtime...", "muted"));
          try {
            const resp = await fetch("/api/kali");
            const data = await resp.json();
            append(
              makeLine(
                `WSL2 installed: ${data.wslInstalled ? "yes" : "no"} | Kali WSL distro: ${data.kaliWslDistro ?? "none"}`,
                data.kaliWslDistro ? "accent" : "normal"
              ),
              makeLine(
                `Docker installed: ${data.dockerInstalled ? "yes" : "no"} | Kali container/image: ${data.kaliDockerContainer ?? (data.kaliDockerImage ? "kalilinux/kali-rolling" : "none")}`,
                data.kaliDockerContainer || data.kaliDockerImage ? "accent" : "normal"
              )
            );
            if (!data.ready) {
              append(
                makeLine(
                  'Tip: Install Kali on Windows with "wsl --install -d kali-linux" or open Kali Lab GUI (`open kali`).',
                  "muted"
                )
              );
            }
          } catch {
            append(makeLine("Failed to query /api/kali.", "error"));
          }
          break;
        }
        if (sub === "exec") {
          const cmdStr = args.slice(1).join(" ").trim();
          if (!cmdStr) {
            append(makeLine("Usage: kali exec <linux-command>", "error"));
            break;
          }
          if (IS_STATIC_EXPORT) {
            append(
              makeLine(
                "Static Web mode (GitHub Pages): live host /api/kali execution is unavailable without a Node server. Use nmap, hash, jwt, netstat, or open kali.",
                "error"
              )
            );
            break;
          }
          append(makeLine(`Executing in local Kali: ${cmdStr}`, "muted"));
          try {
            const resp = await fetch("/api/kali", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ command: cmdStr, runtime: "auto" }),
            });
            const data = await resp.json();
            if (!resp.ok) {
              append(makeLine(data.error ?? "Kali runtime unavailable", "error"));
            } else {
              if (data.stdout) {
                String(data.stdout)
                  .split("\n")
                  .forEach((l) => append(makeLine(l)));
              }
              if (data.stderr) {
                String(data.stderr)
                  .split("\n")
                  .forEach((l) => append(makeLine(l, "error")));
              }
            }
          } catch {
            append(makeLine("Failed to reach /api/kali.", "error"));
          }
          break;
        }
        append(makeLine("Usage: kali <status|exec <cmd>>", "error"));
        break;
      }

      case "open": {
        const aliasMap: Record<string, BuiltinAppId> = {
          senku: "chatgpt",
          ai: "chatgpt",
          chat: "chatgpt",
          chatgpt: "chatgpt",
          kali: "kali",
          kalilab: "kali",
          notepad: "notepad",
          notes: "notepad",
          sheets: "sheets",
          excel: "sheets",
          spreadsheet: "sheets",
          word: "word",
          writer: "word",
          slides: "slides",
          powerpoint: "slides",
          ppt: "slides",
          mail: "mail",
          email: "mail",
          browser: "browser",
          web: "browser",
          account: "settings",
          network: "settings",
          security: "settings",
          files: "files",
          explorer: "files",
          editor: "editor",
          code: "editor",
          studio: "studio",
          monitor: "monitor",
          htop: "monitor",
          calc: "calculator",
          calculator: "calculator",
          settings: "settings",
          terminal: "terminal",
        };
        const appName = args[0]?.toLowerCase();
        const mapped = appName ? aliasMap[appName] : undefined;
        if (!mapped) {
          append(
            makeLine(
              "Usage: open <senku|kali|notepad|sheets|word|slides|mail|files|editor|studio|monitor|calc|settings>",
              "error"
            )
          );
        } else {
          const extra =
            mapped === "editor" && args[1]
              ? { filePath: resolvePath(cwd, args[1]) }
              : appName === "account" || appName === "network" || appName === "security"
                ? { initialSettingsTab: appName as "account" | "network" | "security" }
                : undefined;
          onLaunchApp(mapped, extra);
          append(makeLine(`Launched ${mapped} window.`, "accent"));
        }
        break;
      }

      case "run": {
        if (!args[0]) {
          append(makeLine("Usage: run <path-to-app.html>", "error"));
          break;
        }
        const target = resolvePath(cwd, args[0]);
        const node = vfs[target];
        if (!node || node.type !== "file") {
          append(makeLine(`run: ${args[0]}: File not found`, "error"));
        } else {
          onLaunchApp(
            "runner",
            { customAppPath: target },
            node.name.replace(/\.html$/i, "")
          );
          append(makeLine(`Running ${target} in Sureka OS App Runner...`, "accent"));
        }
        break;
      }

      case "ask": {
        const prompt = args.join(" ").trim();
        if (!prompt) {
          append(makeLine('Usage: ask "<your question>"', "error"));
          break;
        }
        append(makeLine("Querying Senku AI...", "muted"));
        try {
          let full = "";
          await streamSenkuChat({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            onDelta: (delta) => {
              full += delta;
            },
          });
          full.split("\n").forEach((l) => append(makeLine(l)));
        } catch {
          append(makeLine("Failed to query Senku AI.", "error"));
        }
        break;
      }

      default:
        append(
          makeLine(
            `lsh: command not found: ${cmd}. Type "help" for available commands.`,
            "error"
          )
        );
      }
    } finally {
      setIsBusy(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      setLines([]);
      return;
    }
    if (e.ctrlKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      append(makeLine(`${cmdInput}^C`, "muted"));
      setCmdInput("");
      return;
    }
    if (e.key === "Enter") {
      if (isBusy) return;
      const val = cmdInput;
      setCmdInput("");
      void runCommand(val);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = Math.min(historyIdx + 1, history.length - 1);
      setHistoryIdx(nextIdx);
      setCmdInput(history[nextIdx]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        setCmdInput("");
      } else {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setCmdInput(history[nextIdx]);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const tokens = cmdInput.split(" ");
      const partial = tokens[tokens.length - 1] ?? "";
      if (!partial) return;
      const entries = listDir(vfs, cwd);
      const match = entries.find((entry) =>
        entry.node.name.toLowerCase().startsWith(partial.toLowerCase())
      );
      if (match) {
        tokens[tokens.length - 1] = match.node.name;
        setCmdInput(tokens.join(" "));
      }
    }
  };

  const shortCwd = cwd.startsWith("/home/user")
    ? "~" + cwd.slice("/home/user".length)
    : cwd;

  return (
    <div
      onClick={() => {
        if (typeof window !== "undefined" && window.getSelection()?.toString()) {
          return;
        }
        inputRef.current?.focus();
      }}
      className="flex h-full min-h-0 w-full flex-col bg-[#0b0e14] p-3 font-mono text-[13px] text-zinc-200"
    >
      <div className="min-h-0 flex-1 overflow-y-auto space-y-0.5 pr-1">
        {lines.map((line) => (
          <div
            key={line.id}
            className={`whitespace-pre-wrap break-words leading-5 ${
              line.tone === "accent"
                ? "text-emerald-400"
                : line.tone === "error"
                  ? "text-rose-400"
                  : line.tone === "muted"
                    ? "text-zinc-400"
                    : line.tone === "prompt"
                      ? "text-sky-300"
                      : "text-zinc-200"
            }`}
          >
            {line.text}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="mt-2 flex items-center gap-2 border-t border-white/10 pt-2">
        <span className="shrink-0 text-emerald-400">
          {username}@{hostname}:<span className="text-sky-400">{shortCwd}</span>$
        </span>
        <input
          ref={inputRef}
          autoFocus
          value={cmdInput}
          onChange={(e) => setCmdInput(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoComplete="off"
          className="flex-1 bg-transparent text-zinc-100 outline-none disabled:opacity-50"
          disabled={isBusy}
          placeholder={isBusy ? "Running..." : "Enter command..."}
        />
      </div>
    </div>
  );
}
