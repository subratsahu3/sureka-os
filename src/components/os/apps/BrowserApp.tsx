"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ExternalLink,
  Home,
  RotateCw,
  Search,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { DragonSLogo } from "../DragonSLogo";
import { searchWebWithFallback, withBasePath } from "@/lib/os/clientApi";

interface BrowserAppProps {
  isOnline?: boolean;
  initialUrl?: string;
}

type SearchEngineId =
  | "google"
  | "duckduckgo"
  | "bing"
  | "brave"
  | "wikipedia"
  | "github";

const SEARCH_ENGINES: Array<{
  id: SearchEngineId;
  name: string;
  badge: string;
  buildUrl: (q: string) => string;
}> = [
  {
    id: "google",
    name: "Google",
    badge: "G",
    buildUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "duckduckgo",
    name: "DuckDuckGo",
    badge: "DDG",
    buildUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
  {
    id: "bing",
    name: "Bing",
    badge: "B",
    buildUrl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "brave",
    name: "Brave Search",
    badge: "Br",
    buildUrl: (q) => `https://search.brave.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "wikipedia",
    name: "Wikipedia",
    badge: "W",
    buildUrl: (q) =>
      `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q)}`,
  },
  {
    id: "github",
    name: "GitHub",
    badge: "GH",
    buildUrl: (q) => `https://github.com/search?q=${encodeURIComponent(q)}`,
  },
];

const BOOKMARKS = [
  { label: "Sureka Start", url: "sureka://start" },
  { label: "Senku AI", url: "/senku" },
  { label: "Remote Admin", url: "/remote" },
  { label: "Wikipedia", url: "https://en.m.wikipedia.org" },
  { label: "Example", url: "https://example.com" },
];

interface SearchResultItem {
  title: string;
  snippet: string;
  url: string;
  source: string;
}

export function BrowserApp({
  isOnline = true,
  initialUrl = "sureka://start",
}: BrowserAppProps) {
  const [history, setHistory] = useState<string[]>([initialUrl]);
  const [histIdx, setHistIdx] = useState(0);
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [engine, setEngine] = useState<SearchEngineId>("google");
  const [reloadNonce, setReloadNonce] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);

  const currentUrl = history[histIdx] ?? "sureka://start";
  const activeEngine =
    SEARCH_ENGINES.find((e) => e.id === engine) ?? SEARCH_ENGINES[0];

  const runSearch = async (query: string) => {
    const q = query.trim();
    if (!q) return;
    const searchMarker = `sureka://search?engine=${engine}&q=${encodeURIComponent(q)}`;
    const nextHist = [...history.slice(0, histIdx + 1), searchMarker];
    setHistory(nextHist);
    setHistIdx(nextHist.length - 1);
    setUrlInput(searchMarker);
    setSearchQuery(q);

    if (!isOnline) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const results = await searchWebWithFallback(q);
      setSearchResults(results);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const navigate = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    if (
      trimmed === "sureka://start" ||
      trimmed.startsWith("/") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://")
    ) {
      const nextHist = [...history.slice(0, histIdx + 1), trimmed];
      setHistory(nextHist);
      setHistIdx(nextHist.length - 1);
      setUrlInput(trimmed);
      return;
    }

    if (trimmed.includes(".") && !trimmed.includes(" ")) {
      const target = `https://${trimmed}`;
      const nextHist = [...history.slice(0, histIdx + 1), target];
      setHistory(nextHist);
      setHistIdx(nextHist.length - 1);
      setUrlInput(target);
      return;
    }

    void runSearch(trimmed);
  };

  const goBack = () => {
    if (histIdx <= 0) return;
    const next = histIdx - 1;
    setHistIdx(next);
    setUrlInput(history[next]);
  };

  const goForward = () => {
    if (histIdx >= history.length - 1) return;
    const next = histIdx + 1;
    setHistIdx(next);
    setUrlInput(history[next]);
  };

  const isSearchView = currentUrl.startsWith("sureka://search");

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-zinc-950 text-zinc-100">
      {/* Address Bar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 bg-zinc-900/90 px-2.5 py-2 text-xs">
        <button
          type="button"
          onClick={goBack}
          disabled={histIdx === 0}
          className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-35"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={goForward}
          disabled={histIdx >= history.length - 1}
          className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-35"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setReloadNonce((n) => n + 1)}
          className="rounded-lg p-1.5 hover:bg-white/10"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => navigate("sureka://start")}
          className="rounded-lg p-1.5 hover:bg-white/10"
        >
          <Home className="h-3.5 w-3.5" />
        </button>

        <select
          value={engine}
          onChange={(e) => setEngine(e.target.value as SearchEngineId)}
          title="Default Search Engine"
          className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 text-xs font-medium text-sky-300 outline-none"
        >
          {SEARCH_ENGINES.map((se) => (
            <option key={se.id} value={se.id}>
              {se.name}
            </option>
          ))}
        </select>

        <div className="flex min-w-[160px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-1">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && navigate(urlInput)}
            placeholder={`Search ${activeEngine.name} or enter URL...`}
            className="w-full bg-transparent font-mono text-xs outline-none"
          />
        </div>

        {currentUrl.startsWith("http") && (
          <a
            href={currentUrl}
            target="_blank"
            rel="noreferrer"
            title="Open in external tab"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {/* Bookmarks Bar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-white/10 bg-zinc-900/50 px-3 py-1 text-[11px]">
        <Bookmark className="mr-1 h-3 w-3 text-zinc-500" />
        {BOOKMARKS.map((bm) => (
          <button
            key={bm.url}
            type="button"
            onClick={() => navigate(bm.url)}
            className="rounded px-2 py-0.5 text-zinc-300 hover:bg-white/10"
          >
            {bm.label}
          </button>
        ))}
      </div>

      {/* Viewport */}
      <div className="relative min-h-0 flex-1 overflow-y-auto bg-zinc-950">
        {!isOnline && currentUrl !== "sureka://start" ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
            <WifiOff className="h-10 w-10 text-rose-400" />
            <div className="text-base font-semibold">No Internet Connection</div>
            <p className="max-w-sm text-xs text-zinc-400">
              Sureka OS Network is currently offline or in Airplane Mode. Re-enable
              Wi-Fi in Control Center → Network or the Top Panel.
            </p>
          </div>
        ) : currentUrl === "sureka://start" ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-zinc-900 shadow-xl">
              <DragonSLogo className="h-9 w-9" />
            </div>
            <h2 className="text-xl font-bold">Sureka Browser</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Choose your search engine or enter any URL
            </p>

            {/* Search Engine Pills */}
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {SEARCH_ENGINES.map((se) => (
                <button
                  key={se.id}
                  type="button"
                  onClick={() => setEngine(se.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition ${
                    engine === se.id
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-300 font-semibold"
                      : "border-white/10 bg-zinc-900 text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-75">
                    {se.badge}
                  </span>
                  {se.name}
                </button>
              ))}
            </div>

            <div className="mt-4 flex w-full max-w-lg gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-zinc-900 px-3.5 py-2">
                <Search className="h-4 w-4 text-zinc-500" />
                <input
                  value={urlInput === "sureka://start" ? "" : urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && navigate(urlInput)}
                  placeholder={`Search with ${activeEngine.name} or type a URL...`}
                  className="w-full bg-transparent text-xs outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => navigate(urlInput)}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Search
              </button>
            </div>
          </div>
        ) : isSearchView ? (
          <div className="mx-auto max-w-2xl space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <div className="text-xs text-zinc-400">
                  Search results for{" "}
                  <span className="font-semibold text-white">
                    &ldquo;{searchQuery}&rdquo;
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SEARCH_ENGINES.map((se) => (
                  <a
                    key={se.id}
                    href={se.buildUrl(searchQuery)}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      se.id === engine
                        ? "bg-emerald-600 text-white hover:bg-emerald-500"
                        : "bg-white/10 text-zinc-200 hover:bg-white/15"
                    }`}
                  >
                    <span>{se.name}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            </div>

            {searching ? (
              <div className="py-8 text-center text-xs text-zinc-400">
                Searching web index...
              </div>
            ) : searchResults.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-4 text-xs text-zinc-300">
                No instant summary found in local index. Click{" "}
                <strong className="text-emerald-300">{activeEngine.name}</strong>{" "}
                above to view full live results in a browser tab.
              </div>
            ) : (
              <div className="space-y-3">
                {searchResults.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-white/10 bg-zinc-900/50 p-3.5 hover:border-white/20"
                  >
                    <div className="text-[10px] uppercase tracking-wider text-emerald-400">
                      {item.source}
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(item.url)}
                      className="mt-0.5 text-left text-sm font-semibold text-sky-300 hover:underline"
                    >
                      {item.title}
                    </button>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                      {item.snippet}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="truncate max-w-[360px]">{item.url}</span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-zinc-400 hover:text-white"
                      >
                        Open Tab <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <iframe
            key={`${currentUrl}_${reloadNonce}`}
            src={withBasePath(currentUrl)}
            title="Sureka Browser"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            className="h-full w-full border-0 bg-white"
          />
        )}
      </div>
    </div>
  );
}
