"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AppWindow,
  Calculator,
  Code2,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  Lock,
  Mail,
  MessageSquare,
  Power,
  Presentation,
  Rocket,
  Settings,
  Shield,
  StickyNote,
  Table2,
  Terminal,
  User,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  AuditLogEntry,
  BuiltinAppId,
  DEFAULT_OS_SETTINGS,
  OSSettings,
  OSWindow,
  WALLPAPER_PRESETS,
} from "@/lib/os/types";
import {
  VFSMap,
  createDefaultVFS,
  listDir,
  loadVFS,
  saveVFS,
} from "@/lib/os/vfs";
import { WindowFrame } from "./WindowFrame";
import { DragonSLogo } from "./DragonSLogo";
import { TerminalApp } from "./apps/TerminalApp";
import { FileManagerApp } from "./apps/FileManagerApp";
import { EditorApp } from "./apps/EditorApp";
import { AppStudioApp } from "./apps/AppStudioApp";
import { MonitorApp } from "./apps/MonitorApp";
import { CalculatorApp } from "./apps/CalculatorApp";
import { SettingsApp } from "./apps/SettingsApp";
import { CustomAppRunner } from "./apps/CustomAppRunner";
import { KaliLabApp } from "./apps/KaliLabApp";
import { NotepadApp } from "./apps/NotepadApp";
import { SheetsApp } from "./apps/SheetsApp";
import { WriterApp } from "./apps/WriterApp";
import { SlidesApp } from "./apps/SlidesApp";
import { MailApp } from "./apps/MailApp";
import { BrowserApp } from "./apps/BrowserApp";
import { ChatGPTApp } from "../chat/ChatGPTApp";

const SETTINGS_KEY = "surekaos_settings_v1";
const AUDIT_KEY = "surekaos_audit_v1";

interface AppCatalogItem {
  id: BuiltinAppId;
  name: string;
  description: string;
  defaultSize: { width: number; height: number };
}

const APP_CATALOG: AppCatalogItem[] = [
  {
    id: "terminal",
    name: "Terminal",
    description: "Lightweight bash-like shell (/bin/lsh)",
    defaultSize: { width: 680, height: 420 },
  },
  {
    id: "chatgpt",
    name: "Senku AI",
    description: "Streaming AI assistant with markdown & code",
    defaultSize: { width: 780, height: 520 },
  },
  {
    id: "browser",
    name: "Browser",
    description: "Sureka Web Browser with bookmarks",
    defaultSize: { width: 820, height: 520 },
  },
  {
    id: "notepad",
    name: "Notepad",
    description: "Fast notes & plain text editor",
    defaultSize: { width: 620, height: 440 },
  },
  {
    id: "sheets",
    name: "Sheets (Excel)",
    description: "Spreadsheet grid with live formulas & CSV",
    defaultSize: { width: 780, height: 480 },
  },
  {
    id: "word",
    name: "Writer (Word)",
    description: "Rich document editor with formatting & export",
    defaultSize: { width: 760, height: 500 },
  },
  {
    id: "slides",
    name: "Slides (PPT)",
    description: "Presentation deck builder & fullscreen player",
    defaultSize: { width: 820, height: 520 },
  },
  {
    id: "mail",
    name: "Sureka Mail",
    description: "Email client with Senku AI reply drafting",
    defaultSize: { width: 840, height: 500 },
  },
  {
    id: "kali",
    name: "Kali Lab",
    description: "WSL2/Docker Kali bridge, crypto, JWT & subnet tools",
    defaultSize: { width: 740, height: 480 },
  },
  {
    id: "files",
    name: "Files",
    description: "Browse & manage virtual Linux filesystem",
    defaultSize: { width: 680, height: 430 },
  },
  {
    id: "editor",
    name: "Code Editor",
    description: "Edit & run scripts, notes, and HTML apps",
    defaultSize: { width: 680, height: 460 },
  },
  {
    id: "studio",
    name: "App Studio",
    description: "Build & install your own custom Sureka OS apps",
    defaultSize: { width: 820, height: 500 },
  },
  {
    id: "monitor",
    name: "System Monitor",
    description: "Live CPU, memory, VFS & process manager",
    defaultSize: { width: 600, height: 440 },
  },
  {
    id: "calculator",
    name: "Calculator",
    description: "Scientific & basic desktop calculator",
    defaultSize: { width: 350, height: 470 },
  },
  {
    id: "settings",
    name: "Control Center",
    description: "Account, Network, System & Security",
    defaultSize: { width: 680, height: 490 },
  },
];

function getAppIcon(appId: BuiltinAppId, className = "h-4 w-4") {
  switch (appId) {
    case "terminal":
      return <Terminal className={className} />;
    case "chatgpt":
      return <MessageSquare className={className} />;
    case "browser":
      return <Globe className={className} />;
    case "files":
      return <FolderOpen className={className} />;
    case "editor":
      return <Code2 className={className} />;
    case "studio":
      return <Rocket className={className} />;
    case "kali":
      return <Shield className={className} />;
    case "notepad":
      return <StickyNote className={className} />;
    case "sheets":
      return <Table2 className={className} />;
    case "word":
      return <FileText className={className} />;
    case "slides":
      return <Presentation className={className} />;
    case "mail":
      return <Mail className={className} />;
    case "monitor":
      return <Activity className={className} />;
    case "calculator":
      return <Calculator className={className} />;
    case "settings":
      return <Settings className={className} />;
    case "runner":
      return <AppWindow className={className} />;
  }
}

interface WindowAppBodyProps {
  win: OSWindow;
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  windows: OSWindow[];
  settings: OSSettings;
  setSettings: React.Dispatch<React.SetStateAction<OSSettings>>;
  auditLogs: AuditLogEntry[];
  isOnline: boolean;
  onLogEvent: (category: AuditLogEntry["category"], message: string) => void;
  onLaunchApp: (
    appId: BuiltinAppId,
    props?: OSWindow["props"],
    customTitle?: string
  ) => void;
  onFocusWindow: (id: string) => void;
  onCloseWindow: (id: string) => void;
  onLockScreen: () => void;
  onResetVFS: () => void;
}

const WindowAppBody = memo(function WindowAppBody({
  win,
  vfs,
  setVfs,
  windows,
  settings,
  setSettings,
  auditLogs,
  isOnline,
  onLogEvent,
  onLaunchApp,
  onFocusWindow,
  onCloseWindow,
  onLockScreen,
  onResetVFS,
}: WindowAppBodyProps) {
  switch (win.appId) {
    case "terminal":
      return (
        <TerminalApp
          vfs={vfs}
          setVfs={setVfs}
          windows={windows}
          username={settings.username}
          hostname={settings.hostname}
          settings={settings}
          onLaunchApp={onLaunchApp}
          onCloseSelf={() => onCloseWindow(win.id)}
        />
      );
    case "files":
      return (
        <FileManagerApp vfs={vfs} setVfs={setVfs} onLaunchApp={onLaunchApp} />
      );
    case "editor":
      return (
        <EditorApp
          vfs={vfs}
          setVfs={setVfs}
          initialPath={win.props?.filePath}
          onLaunchApp={onLaunchApp}
        />
      );
    case "studio":
      return (
        <AppStudioApp vfs={vfs} setVfs={setVfs} onLaunchApp={onLaunchApp} />
      );
    case "kali":
      return <KaliLabApp />;
    case "browser":
      return (
        <BrowserApp isOnline={isOnline} initialUrl={win.props?.initialUrl} />
      );
    case "notepad":
      return (
        <NotepadApp
          vfs={vfs}
          setVfs={setVfs}
          initialPath={win.props?.filePath}
          onLaunchApp={onLaunchApp}
        />
      );
    case "sheets":
      return (
        <SheetsApp
          vfs={vfs}
          setVfs={setVfs}
          initialPath={win.props?.filePath}
        />
      );
    case "word":
      return (
        <WriterApp
          vfs={vfs}
          setVfs={setVfs}
          initialPath={win.props?.filePath}
        />
      );
    case "slides":
      return (
        <SlidesApp
          vfs={vfs}
          setVfs={setVfs}
          initialPath={win.props?.filePath}
        />
      );
    case "mail":
      return <MailApp userEmail={settings.email} isOnline={isOnline} />;
    case "chatgpt":
      return (
        <ChatGPTApp
          embedded={true}
          initialPrompt={win.props?.initialPrompt}
        />
      );
    case "monitor":
      return (
        <MonitorApp
          windows={windows}
          vfs={vfs}
          settings={settings}
          onFocusWindow={onFocusWindow}
          onKillWindow={onCloseWindow}
        />
      );
    case "calculator":
      return <CalculatorApp />;
    case "settings":
      return (
        <SettingsApp
          settings={settings}
          setSettings={setSettings}
          vfs={vfs}
          setVfs={setVfs}
          auditLogs={auditLogs}
          onLogEvent={onLogEvent}
          onLockScreen={onLockScreen}
          onResetVFS={onResetVFS}
          initialTab={win.props?.initialSettingsTab}
        />
      );
    case "runner":
      return (
        <CustomAppRunner vfs={vfs} appPath={win.props?.customAppPath} />
      );
  }
});

export function SurekaOSDesktop() {
  const [vfs, setVfs] = useState<VFSMap>(() => createDefaultVFS());
  const [settings, setSettings] = useState<OSSettings>(DEFAULT_OS_SETTINGS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [booting, setBooting] = useState(false);

  const [locked, setLocked] = useState(false);
  const [pinAttempt, setPinAttempt] = useState("");
  const [pinError, setPinError] = useState(false);

  const [launcherOpen, setLauncherOpen] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [clockText, setClockText] = useState("");
  const nextZRef = useRef(20);

  // Clean desktop ready immediately on demo open (no startup popups)
  const [windows, setWindows] = useState<OSWindow[]>([]);

  const logEvent = useCallback(
    (category: AuditLogEntry["category"], message: string) => {
      const entry: AuditLogEntry = {
        id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        category,
        message,
      };
      setAuditLogs((prev) => [entry, ...prev.slice(0, 49)]);
    },
    []
  );

  // Hydrate VFS, OS settings, and audit logs silently with zero blocking splash
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      setVfs(loadVFS());
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<OSSettings>;
          const merged = { ...DEFAULT_OS_SETTINGS, ...parsed };
          setSettings(merged);
          if (merged.pinLockEnabled) setLocked(true);
        }

        const rawLogs = localStorage.getItem(AUDIT_KEY);
        if (rawLogs) {
          const parsedLogs = JSON.parse(rawLogs);
          if (Array.isArray(parsedLogs)) setAuditLogs(parsedLogs);
        } else {
          setAuditLogs([
            {
              id: "init_log",
              time: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }),
              category: "SYSTEM",
              message: "Sureka OS session initialized",
            },
          ]);
        }
      } catch {
        // Ignore
      }
      setHydrated(true);
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => saveVFS(vfs), 250);
    return () => clearTimeout(t);
  }, [vfs, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      } catch {
        // Ignore
      }
    }, 250);
    return () => clearTimeout(t);
  }, [settings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(AUDIT_KEY, JSON.stringify(auditLogs));
      } catch {
        // Ignore
      }
    }, 250);
    return () => clearTimeout(t);
  }, [auditLogs, hydrated]);

  // Live clock
  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      setClockText(
        d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
          " · " +
          d.toLocaleDateString([], { month: "short", day: "numeric" })
      );
    };
    updateClock();
    const id = setInterval(updateClock, 15_000);
    return () => clearInterval(id);
  }, []);

  const launchApp = useCallback(
    (
      appId: BuiltinAppId,
      props?: OSWindow["props"],
      customTitle?: string
    ) => {
      setLauncherOpen(false);
      setTrayOpen(false);
      setCtxMenu(null);
      const meta = APP_CATALOG.find((a) => a.id === appId);
      const defaultSize = meta?.defaultSize ?? { width: 520, height: 420 };
      const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
      const vh = typeof window !== "undefined" ? window.innerHeight : 800;
      const width = Math.min(defaultSize.width, Math.max(320, vw - 24));
      const height = Math.min(defaultSize.height, Math.max(240, vh - 120));
      const z = ++nextZRef.current;

      setWindows((prev) => {
        const offset = (prev.length % 6) * 24;
        const x = Math.max(12, Math.min(130 + offset, vw - width - 12));
        const y = Math.max(44, Math.min(56 + offset, vh - height - 76));
        const newWin: OSWindow = {
          id: `win_${appId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          appId,
          title: customTitle ?? meta?.name ?? "Custom App",
          x,
          y,
          width,
          height,
          zIndex: z,
          minimized: false,
          maximized: false,
          props,
        };
        return [...prev, newWin];
      });
    },
    []
  );

  // Global keyboard shortcuts (Alt+T Terminal, Alt+C Senku AI, Alt+L Lock)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (locked) return;
      if (e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        launchApp("terminal");
      } else if (e.altKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        launchApp("chatgpt");
      } else if (e.altKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        setLocked(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, launchApp]);

  const focusWindow = useCallback((id: string) => {
    const z = ++nextZRef.current;
    setWindows((prev) => {
      const target = prev.find((w) => w.id === id);
      if (target && !target.minimized && target.zIndex === z - 1) return prev;
      return prev.map((w) =>
        w.id === id ? { ...w, zIndex: z, minimized: false } : w
      );
    });
  }, []);

  const closeWindow = useCallback((id: string) => {
    setWindows((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, minimized: true } : w))
    );
  }, []);

  const toggleMaximize = useCallback((id: string) => {
    const z = ++nextZRef.current;
    setWindows((prev) =>
      prev.map((w) =>
        w.id === id ? { ...w, maximized: !w.maximized, zIndex: z } : w
      )
    );
  }, []);

  const moveWindow = useCallback((id: string, x: number, y: number) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, x, y } : w))
    );
  }, []);

  const resizeWindow = useCallback(
    (id: string, width: number, height: number) => {
      setWindows((prev) =>
        prev.map((w) => (w.id === id ? { ...w, width, height } : w))
      );
    },
    []
  );

  const handleLockScreen = useCallback(() => setLocked(true), []);
  const handleResetVFS = useCallback(() => setVfs(createDefaultVFS()), []);

  const topWindow = useMemo(() => {
    const visible = windows.filter((w) => !w.minimized);
    if (visible.length === 0) return null;
    return visible.reduce((a, b) => (a.zIndex > b.zIndex ? a : b));
  }, [windows]);

  const customApps = useMemo(() => {
    return listDir(vfs, "/home/user/Apps").filter(
      (entry) => entry.node.type === "file" && entry.node.name.endsWith(".html")
    );
  }, [vfs]);

  const activeWallpaper =
    WALLPAPER_PRESETS.find((w) => w.id === settings.wallpaperId) ??
    WALLPAPER_PRESETS[0];

  const isOnline = settings.wifiEnabled && !settings.airplaneMode;
  const initials = (settings.fullName || settings.username || "U")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const attemptUnlock = () => {
    if (!settings.pinLockEnabled || pinAttempt === settings.pinCode) {
      setLocked(false);
      setPinAttempt("");
      setPinError(false);
      logEvent("ACCOUNT", `Unlocked session as ${settings.username}`);
    } else {
      setPinError(true);
      logEvent("SECURITY", "Failed unlock PIN attempt");
    }
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden select-none"
      style={{ background: activeWallpaper.style }}
      onClick={() => {
        if (launcherOpen) setLauncherOpen(false);
        if (trayOpen) setTrayOpen(false);
        if (ctxMenu) setCtxMenu(null);
      }}
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).closest("[data-os-window]")) return;
        e.preventDefault();
        setCtxMenu({ x: e.clientX, y: e.clientY });
      }}
    >
      {/* Linux-style fast boot splash */}
      {booting && (
        <div
          onClick={() => setBooting(false)}
          className="fixed inset-0 z-[100] flex flex-col justify-center bg-black px-8 font-mono text-xs text-emerald-400"
        >
          <div className="mx-auto w-full max-w-xl space-y-1">
            <div className="mb-3 flex items-center gap-3">
              <DragonSLogo className="h-8 w-8" />
              <span className="text-base font-bold tracking-wider text-sky-300">
                SUREKA OS 1.0 · ADMIN EDITION
              </span>
            </div>
            <div>[  OK  ] Started Sureka OS Kernel 6.8.0-sureka (WebOS).</div>
            <div>[  OK  ] Mounted POSIX Virtual Filesystem (/home/user).</div>
            <div>[  OK  ] Initialized SurekaWM Compositor, Office Suite & Kali Lab.</div>
            <div>[  OK  ] Loaded Senku AI Neural Streaming Service (/api/chat).</div>
            <div className="pt-2 text-zinc-400">Booting desktop... (click to skip)</div>
          </div>
        </div>
      )}

      {/* Lock Screen */}
      {locked && (
        <div className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-zinc-950/95 text-zinc-100">
          <div
            className="mb-3 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/40 bg-zinc-900 shadow-xl"
          >
            <DragonSLogo className="h-10 w-10" />
          </div>
          <div className="text-lg font-semibold">{settings.fullName}</div>
          <div className="mb-4 text-xs text-zinc-400">
            {settings.username}@{settings.hostname} · Admin
          </div>

          {settings.pinLockEnabled ? (
            <div className="flex flex-col items-center gap-2">
              <input
                autoFocus
                type="password"
                value={pinAttempt}
                onChange={(e) => {
                  setPinAttempt(e.target.value);
                  setPinError(false);
                }}
                onKeyDown={(e) => e.key === "Enter" && attemptUnlock()}
                placeholder="Enter PIN (default: 1234)"
                className="w-56 rounded-xl border border-white/15 bg-black/50 px-3.5 py-2 text-center font-mono text-sm outline-none focus:border-emerald-400"
              />
              {pinError && (
                <div className="text-xs text-rose-400">Incorrect PIN</div>
              )}
              <button
                type="button"
                onClick={attemptUnlock}
                className="mt-1 rounded-xl bg-emerald-600 px-6 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Unlock
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={attemptUnlock}
              className="rounded-xl bg-emerald-600 px-6 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Sign In
            </button>
          )}
        </div>
      )}

      {/* Top Panel */}
      <header className="fixed left-0 right-0 top-0 z-50 flex h-9 items-center justify-between border-b border-white/10 bg-zinc-950/90 px-3 text-xs text-zinc-200">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLauncherOpen((o) => !o);
              setTrayOpen(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
              launcherOpen
                ? "bg-emerald-500/20 text-emerald-300"
                : "hover:bg-white/10"
            }`}
          >
            <DragonSLogo className="h-4 w-4" />
            <span>Sureka OS</span>
          </button>

          {topWindow && (
            <span className="hidden sm:inline-block max-w-[220px] truncate border-l border-white/10 pl-2.5 text-zinc-400">
              {topWindow.title}
            </span>
          )}
        </div>

        <div className="font-medium text-zinc-200">{clockText}</div>

        {/* System Tray: Senku AI link + Network + Security + Account */}
        <div className="flex items-center gap-1.5">
          <Link
            href="/senku"
            className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/25"
          >
            <span>Senku AI</span>
            <ExternalLink className="h-3 w-3" />
          </Link>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setTrayOpen((o) => !o);
              setLauncherOpen(false);
            }}
            className="inline-flex items-center gap-2 rounded-md px-2 py-1 hover:bg-white/10"
            title="Account, Network & Security"
          >
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-rose-400" />
            )}
            <Shield
              className={`h-3.5 w-3.5 ${
                settings.firewallEnabled ? "text-sky-400" : "text-amber-400"
              }`}
            />
            <span
              className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-zinc-950"
              style={{ backgroundColor: settings.avatarColor }}
            >
              {initials}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLocked(true);
              logEvent("ACCOUNT", "Locked Sureka OS session");
            }}
            title="Lock Screen (Alt+L)"
            className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Quick System Tray Popover */}
      {trayOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed right-3 top-11 z-50 w-72 rounded-2xl border border-white/15 bg-zinc-950/98 p-3 text-xs shadow-2xl space-y-2.5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full font-bold text-zinc-950"
                style={{ backgroundColor: settings.avatarColor }}
              >
                {initials}
              </div>
              <div>
                <div className="font-semibold text-zinc-100">
                  {settings.fullName}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {settings.username}@{settings.hostname}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                launchApp("settings", { initialSettingsTab: "account" })
              }
              className="rounded-lg bg-white/10 px-2 py-1 text-[11px] hover:bg-white/15"
            >
              Account
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSettings((p) => ({ ...p, wifiEnabled: !p.wifiEnabled }));
                logEvent("NETWORK", "Toggled Wi-Fi from system tray");
              }}
              className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                isOnline
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-white/10 bg-zinc-900 text-zinc-400"
              }`}
            >
              {isOnline ? (
                <Wifi className="h-4 w-4 shrink-0" />
              ) : (
                <WifiOff className="h-4 w-4 shrink-0" />
              )}
              <div>
                <div className="font-medium">Wi-Fi</div>
                <div className="text-[10px] opacity-75">
                  {isOnline ? "Connected" : "Offline"}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSettings((p) => ({
                  ...p,
                  firewallEnabled: !p.firewallEnabled,
                }));
                logEvent("SECURITY", "Toggled UFW firewall from tray");
              }}
              className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                settings.firewallEnabled
                  ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                  : "border-white/10 bg-zinc-900 text-zinc-400"
              }`}
            >
              <Shield className="h-4 w-4 shrink-0" />
              <div>
                <div className="font-medium">Firewall</div>
                <div className="text-[10px] opacity-75">
                  {settings.firewallEnabled ? "Active" : "Off"}
                </div>
              </div>
            </button>
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-white/10">
            <button
              type="button"
              onClick={() =>
                launchApp("settings", { initialSettingsTab: "network" })
              }
              className="rounded-lg px-2 py-1 text-zinc-300 hover:bg-white/10"
            >
              Network Settings
            </button>
            <button
              type="button"
              onClick={() =>
                launchApp("settings", { initialSettingsTab: "security" })
              }
              className="rounded-lg px-2 py-1 text-zinc-300 hover:bg-white/10"
            >
              Security
            </button>
            <button
              type="button"
              onClick={() => {
                setTrayOpen(false);
                setBooting(true);
                setTimeout(() => setBooting(false), 750);
              }}
              title="Reboot"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Desktop Icons Grid */}
      <div className="fixed left-4 top-14 z-10 flex max-h-[calc(100vh-140px)] flex-col flex-wrap gap-2.5">
        {[
          { id: "terminal" as BuiltinAppId, label: "Terminal" },
          { id: "chatgpt" as BuiltinAppId, label: "Senku AI" },
          { id: "browser" as BuiltinAppId, label: "Browser" },
          { id: "kali" as BuiltinAppId, label: "Kali Lab" },
          { id: "notepad" as BuiltinAppId, label: "Notepad" },
          { id: "sheets" as BuiltinAppId, label: "Sheets" },
          { id: "word" as BuiltinAppId, label: "Writer" },
          { id: "slides" as BuiltinAppId, label: "Slides" },
          { id: "mail" as BuiltinAppId, label: "Sureka Mail" },
          { id: "files" as BuiltinAppId, label: "Files" },
          { id: "studio" as BuiltinAppId, label: "App Studio" },
          { id: "settings" as BuiltinAppId, label: "Settings" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => launchApp(item.id)}
            className="flex w-20 flex-col items-center gap-1 rounded-xl p-1.5 text-center transition hover:bg-white/10 active:scale-95"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-zinc-900/90 text-emerald-400 shadow-lg">
              {getAppIcon(item.id, "h-5 w-5")}
            </div>
            <span className="text-[11px] font-medium text-zinc-100 drop-shadow">
              {item.label}
            </span>
          </button>
        ))}

        {/* User-created custom apps from /home/user/Apps */}
        {customApps.map(({ path, node }) => {
          const cleanName = node.name.replace(/\.html$/i, "");
          return (
            <button
              key={path}
              type="button"
              onClick={() =>
                launchApp("runner", { customAppPath: path }, cleanName)
              }
              className="flex w-20 flex-col items-center gap-1 rounded-xl p-1.5 text-center transition hover:bg-white/10 active:scale-95"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-950/85 text-sky-300 shadow-lg">
                <AppWindow className="h-5 w-5" />
              </div>
              <span className="w-full truncate text-[11px] font-medium text-zinc-100 drop-shadow">
                {cleanName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Desktop Right-Click Context Menu */}
      {ctxMenu && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          className="fixed z-50 w-48 rounded-xl border border-white/15 bg-zinc-950/98 p-1.5 text-xs shadow-2xl"
        >
          <button
            type="button"
            onClick={() => launchApp("terminal")}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-white/10"
          >
            <Terminal className="h-3.5 w-3.5 text-emerald-400" />
            Open Terminal
          </button>
          <button
            type="button"
            onClick={() => launchApp("notepad")}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-white/10"
          >
            <StickyNote className="h-3.5 w-3.5 text-amber-400" />
            New Note
          </button>
          <button
            type="button"
            onClick={() =>
              launchApp("settings", { initialSettingsTab: "system" })
            }
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-white/10"
          >
            <Settings className="h-3.5 w-3.5 text-sky-400" />
            Control Center
          </button>
          <button
            type="button"
            onClick={() =>
              launchApp("settings", { initialSettingsTab: "account" })
            }
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-white/10"
          >
            <User className="h-3.5 w-3.5 text-emerald-400" />
            Account & Security
          </button>
          <div className="my-1 border-t border-white/10" />
          <button
            type="button"
            onClick={() => {
              setCtxMenu(null);
              setLocked(true);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-rose-300 hover:bg-rose-500/20"
          >
            <Lock className="h-3.5 w-3.5" />
            Lock Sureka OS
          </button>
        </div>
      )}

      {/* App Launcher Menu */}
      {launcherOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed left-3 top-11 z-50 w-96 max-w-[92vw] rounded-2xl border border-white/15 bg-zinc-950/98 p-3 shadow-2xl"
        >
          <div className="mb-2 flex items-center justify-between px-1 text-xs font-semibold text-zinc-400">
            <span>Sureka OS Applications</span>
            <span className="font-mono text-[10px] text-emerald-400">
              Alt+T · Alt+C · Alt+L
            </span>
          </div>
          <div className="grid max-h-[65vh] grid-cols-2 gap-1.5 overflow-y-auto pr-1">
            {APP_CATALOG.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => launchApp(app.id)}
                className="flex items-center gap-2.5 rounded-xl p-2 text-left transition hover:bg-white/10"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  {getAppIcon(app.id, "h-4 w-4")}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-zinc-100">
                    {app.name}
                  </div>
                  <div className="truncate text-[10px] text-zinc-500">
                    {app.description}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {customApps.length > 0 && (
            <div className="mt-3 border-t border-white/10 pt-2.5">
              <div className="mb-1.5 px-1 text-[11px] font-semibold text-zinc-400">
                Custom Apps (/home/user/Apps)
              </div>
              <div className="space-y-1">
                {customApps.map(({ path, node }) => {
                  const cleanName = node.name.replace(/\.html$/i, "");
                  return (
                    <button
                      key={path}
                      type="button"
                      onClick={() =>
                        launchApp("runner", { customAppPath: path }, cleanName)
                      }
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-sky-300 hover:bg-white/10"
                    >
                      <AppWindow className="h-3.5 w-3.5" />
                      <span className="truncate">{cleanName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Windows */}
      {windows.map((win) => (
        <div key={win.id} data-os-window="true">
          <WindowFrame
            win={win}
            isFocused={topWindow?.id === win.id}
            icon={getAppIcon(win.appId, "h-3.5 w-3.5")}
            onFocus={focusWindow}
            onClose={closeWindow}
            onMinimize={minimizeWindow}
            onToggleMaximize={toggleMaximize}
            onMove={moveWindow}
            onResize={resizeWindow}
          >
            <WindowAppBody
              win={win}
              vfs={vfs}
              setVfs={setVfs}
              windows={windows}
              settings={settings}
              setSettings={setSettings}
              auditLogs={auditLogs}
              isOnline={isOnline}
              onLogEvent={logEvent}
              onLaunchApp={launchApp}
              onFocusWindow={focusWindow}
              onCloseWindow={closeWindow}
              onLockScreen={handleLockScreen}
              onResetVFS={handleResetVFS}
            />
          </WindowFrame>
        </div>
      ))}

      {/* Bottom Floating Dock */}
      <div className="fixed bottom-3 left-1/2 z-50 flex max-w-[95vw] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-2xl border border-white/15 bg-zinc-950/90 px-2.5 py-1.5 shadow-2xl">
        {APP_CATALOG.map((app) => {
          const running = windows.filter((w) => w.appId === app.id);
          return (
            <button
              key={app.id}
              type="button"
              title={app.name}
              onClick={() => {
                if (running.length > 0) {
                  const target = running[running.length - 1];
                  if (topWindow?.id === target.id && !target.minimized) {
                    minimizeWindow(target.id);
                  } else {
                    focusWindow(target.id);
                  }
                } else {
                  launchApp(app.id);
                }
              }}
              className="group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-300 transition hover:-translate-y-0.5 hover:bg-white/10 hover:text-white"
            >
              {getAppIcon(app.id, "h-4.5 w-4.5")}
              {running.length > 0 && (
                <span className="absolute -bottom-0.5 h-1 w-2.5 rounded-full bg-emerald-400" />
              )}
            </button>
          );
        })}

        {/* Minimized / running custom apps in dock */}
        {windows
          .filter((w) => w.appId === "runner")
          .map((w) => (
            <button
              key={w.id}
              type="button"
              title={w.title}
              onClick={() => focusWindow(w.id)}
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 transition hover:-translate-y-0.5 hover:bg-sky-500/25"
            >
              <AppWindow className="h-4.5 w-4.5" />
              <span className="absolute -bottom-0.5 h-1 w-2.5 rounded-full bg-sky-400" />
            </button>
          ))}
      </div>
    </div>
  );
}
