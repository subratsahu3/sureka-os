"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Play,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { VFSMap, writeVFSFile } from "@/lib/os/vfs";

interface SlidesAppProps {
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  initialPath?: string;
}

type SlideTheme = "emerald" | "kali" | "light" | "sunset";

interface SlideItem {
  id: string;
  title: string;
  subtitle: string;
  bullets: string;
  notes: string;
  theme: SlideTheme;
}

const DEFAULT_DECK: SlideItem[] = [
  {
    id: "s1",
    title: "Sureka OS 1.0",
    subtitle: "Lightweight Linux-inspired WebOS + Senku AI",
    bullets:
      "Browser-native Desktop & Window Manager\nIntegrated Kali Linux Lab & Terminal (/bin/lsh)\nBuilt-in Office Suite & Custom App Studio",
    notes: "Opening overview slide for Sureka OS.",
    theme: "emerald",
  },
  {
    id: "s2",
    title: "Senku AI Assistant",
    subtitle: "Streaming Intelligence Inside Your OS",
    bullets:
      "Runs offline with Senku Neural local engine\nConnects OpenAI or Gemini API keys anytime\nAvailable in-window and standalone at /senku",
    notes: "Highlight streaming responses and API key flexibility.",
    theme: "kali",
  },
  {
    id: "s3",
    title: "Sureka Office & App Studio",
    subtitle: "Create, Compute, Present & Communicate",
    bullets:
      "Notepad, Sheets (formulas), Writer, Slides & Mail\nAll files persisted cleanly in Virtual Filesystem\nBuild custom HTML/JS apps in App Studio",
    notes: "Show how everything saves to /home/user/Documents.",
    theme: "sunset",
  },
];

const THEME_STYLES: Record<SlideTheme, string> = {
  emerald:
    "bg-gradient-to-br from-zinc-950 via-emerald-950/60 to-zinc-900 text-zinc-100",
  kali: "bg-gradient-to-br from-slate-950 via-sky-950/70 to-zinc-900 text-zinc-100",
  sunset:
    "bg-gradient-to-br from-zinc-950 via-rose-950/50 to-amber-950/40 text-zinc-100",
  light: "bg-gradient-to-br from-white via-zinc-50 to-zinc-100 text-zinc-900",
};

export function SlidesApp({ vfs, setVfs, initialPath }: SlidesAppProps) {
  const deckPath =
    initialPath && initialPath.endsWith(".sdeck.json")
      ? initialPath
      : "/home/user/Documents/deck.sdeck.json";
  const [slides, setSlides] = useState<SlideItem[]>(() => {
    const saved = vfs[deckPath];
    if (saved?.type === "file" && saved.content) {
      try {
        const parsed = JSON.parse(saved.content);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // Fallback
      }
    }
    return DEFAULT_DECK;
  });

  const [activeIdx, setActiveIdx] = useState(0);
  const [presenting, setPresenting] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const current = slides[activeIdx] ?? slides[0];

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPresenting(false);
      else if (e.key === "ArrowRight" || e.key === " ")
        setActiveIdx((i) => Math.min(slides.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setActiveIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenting, slides.length]);

  const updateCurrent = (patch: Partial<SlideItem>) => {
    setSlides((prev) =>
      prev.map((s, idx) => (idx === activeIdx ? { ...s, ...patch } : s))
    );
  };

  const addSlide = () => {
    const next: SlideItem = {
      id: `s_${Date.now().toString(36)}`,
      title: `Slide ${slides.length + 1}`,
      subtitle: "Subtitle goes here",
      bullets: "First key point\nSecond key point",
      notes: "",
      theme: current?.theme ?? "emerald",
    };
    setSlides((prev) => [...prev, next]);
    setActiveIdx(slides.length);
  };

  const duplicateSlide = () => {
    if (!current) return;
    const copy: SlideItem = {
      ...current,
      id: `s_${Date.now().toString(36)}`,
      title: `${current.title} (Copy)`,
    };
    const next = [
      ...slides.slice(0, activeIdx + 1),
      copy,
      ...slides.slice(activeIdx + 1),
    ];
    setSlides(next);
    setActiveIdx(activeIdx + 1);
  };

  const deleteSlide = () => {
    if (slides.length <= 1) return;
    const next = slides.filter((_, idx) => idx !== activeIdx);
    setSlides(next);
    setActiveIdx(Math.max(0, activeIdx - 1));
  };

  const handleSave = () => {
    const res = writeVFSFile(
      vfs,
      deckPath,
      JSON.stringify(slides, null, 2)
    );
    if (!res.error) {
      setVfs(res.vfs);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1500);
    }
  };

  const moveSlide = (dir: -1 | 1) => {
    const target = activeIdx + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [item] = next.splice(activeIdx, 1);
    next.splice(target, 0, item);
    setSlides(next);
    setActiveIdx(target);
  };

  const exportDeckHtml = () => {
    const sections = slides
      .map(
        (s, i) =>
          `<section style="min-height:100vh;padding:64px;box-sizing:border-box;border-bottom:1px solid #333;"><h1>${i + 1}. ${s.title}</h1><h3>${s.subtitle}</h3><ul>${s.bullets
            .split("\n")
            .filter(Boolean)
            .map((b) => `<li>${b}</li>`)
            .join("")}</ul></section>`
      )
      .join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Sureka Slides Deck</title><style>body{margin:0;font-family:system-ui;background:#090d16;color:#f8fafc;}</style></head><body>${sections}</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sureka-deck.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-zinc-950 text-zinc-100">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-900/80 px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-amber-400 mr-1">Sureka Slides</span>
          <button
            type="button"
            onClick={addSlide}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <Plus className="h-3.5 w-3.5" />
            New Slide
          </button>
          <button
            type="button"
            onClick={duplicateSlide}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => moveSlide(-1)}
            disabled={activeIdx === 0}
            title="Move Slide Up"
            className="rounded-lg bg-white/10 p-1 hover:bg-white/15 disabled:opacity-40"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => moveSlide(1)}
            disabled={activeIdx === slides.length - 1}
            title="Move Slide Down"
            className="rounded-lg bg-white/10 p-1 hover:bg-white/15 disabled:opacity-40"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={deleteSlide}
            disabled={slides.length <= 1}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={current.theme}
            onChange={(e) =>
              updateCurrent({ theme: e.target.value as SlideTheme })
            }
            className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 text-xs outline-none"
          >
            <option value="emerald">Emerald Dark</option>
            <option value="kali">Kali Cyber</option>
            <option value="sunset">Amber Sunset</option>
            <option value="light">Clean Light</option>
          </select>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 hover:bg-white/15"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
          <button
            type="button"
            onClick={exportDeckHtml}
            title="Export HTML Deck"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          {savedFlag && <span className="text-emerald-400">Saved!</span>}

          <button
            type="button"
            onClick={() => setPresenting(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 font-medium text-white hover:bg-amber-500"
          >
            <Play className="h-3.5 w-3.5" />
            Present
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="flex min-h-0 flex-1">
        {/* Filmstrip */}
        <aside className="w-44 shrink-0 overflow-y-auto border-r border-white/10 bg-zinc-900/50 p-2 space-y-2">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`w-full rounded-lg border p-2 text-left transition ${
                idx === activeIdx
                  ? "border-amber-400 bg-amber-500/10"
                  : "border-white/10 bg-zinc-900 hover:border-white/25"
              }`}
            >
              <div className="text-[10px] text-zinc-400 mb-1">
                Slide {idx + 1}
              </div>
              <div className="truncate text-xs font-semibold">{s.title}</div>
              <div className="truncate text-[10px] text-zinc-500">
                {s.subtitle}
              </div>
            </button>
          ))}
        </aside>

        {/* Slide Preview + Editor */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 gap-3">
          {/* Live Slide Canvas */}
          <div
            className={`aspect-video w-full rounded-2xl border border-white/15 p-8 shadow-2xl flex flex-col justify-center ${
              THEME_STYLES[current.theme]
            }`}
          >
            <h2 className="text-2xl font-bold tracking-tight">{current.title}</h2>
            <p className="mt-1 text-sm opacity-75">{current.subtitle}</p>
            <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm">
              {current.bullets
                .split("\n")
                .filter((l) => l.trim())
                .map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
            </ul>
          </div>

          {/* Fields */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
            <div>
              <label className="mb-1 block text-zinc-400">Slide Title</label>
              <input
                value={current.title}
                onChange={(e) => updateCurrent({ title: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-zinc-400">Subtitle</label>
              <input
                value={current.subtitle}
                onChange={(e) => updateCurrent({ subtitle: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-zinc-400">
                Bullets (one per line)
              </label>
              <textarea
                rows={3}
                value={current.bullets}
                onChange={(e) => updateCurrent({ bullets: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-zinc-900 p-2 font-mono text-xs outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-zinc-400">Speaker Notes</label>
              <input
                value={current.notes}
                onChange={(e) => updateCurrent({ notes: e.target.value })}
                placeholder="Speaker notes..."
                className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-xs outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Presentation Overlay */}
      {presenting && (
        <div
          className={`fixed inset-0 z-[120] flex flex-col justify-between p-12 ${
            THEME_STYLES[current.theme]
          }`}
        >
          <div className="flex items-center justify-between text-xs opacity-60">
            <span>Sureka Slides · Presentation</span>
            <button
              type="button"
              onClick={() => setPresenting(false)}
              className="rounded-lg bg-black/30 p-2 hover:bg-black/50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mx-auto w-full max-w-4xl">
            <h1 className="text-5xl font-bold tracking-tight">{current.title}</h1>
            <p className="mt-3 text-xl opacity-80">{current.subtitle}</p>
            <ul className="mt-8 list-disc space-y-3 pl-8 text-2xl">
              {current.bullets
                .split("\n")
                .filter((l) => l.trim())
                .map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
            </ul>
          </div>

          <div className="flex items-center justify-between text-sm opacity-75">
            <span>
              Slide {activeIdx + 1} / {slides.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                className="rounded-lg bg-black/30 p-2 hover:bg-black/50"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveIdx((i) => Math.min(slides.length - 1, i + 1))
                }
                className="rounded-lg bg-black/30 p-2 hover:bg-black/50"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
