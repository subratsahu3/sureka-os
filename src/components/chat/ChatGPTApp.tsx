"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Edit3,
  ExternalLink,
  KeyRound,
  MessageSquare,
  Monitor,
  Moon,
  Paperclip,
  PanelLeft,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Sun,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import {
  AttachmentItem,
  CHAT_MODELS,
  ChatMessage,
  ChatThread,
  ModelId,
} from "@/lib/chat/types";
import {
  createNewThread,
  deriveThreadTitle,
  generateId,
  loadActiveThreadId,
  loadChatTheme,
  loadThreads,
  nowTimestamp,
  saveActiveThreadId,
  saveChatTheme,
  saveThreads,
} from "@/lib/chat/storage";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { EngineMode, streamSenkuChat } from "@/lib/os/clientApi";

interface ChatGPTAppProps {
  embedded?: boolean;
  initialPrompt?: string;
}

const STARTER_PROMPTS = [
  {
    title: "Build a Sureka OS App",
    subtitle: "Generate a single-file HTML/JS Pomodoro timer for App Studio",
    prompt:
      "Write a lightweight Pomodoro timer app in single-file HTML, CSS, and JavaScript that I can paste into Sureka OS App Studio.",
  },
  {
    title: "Linux Architecture",
    subtitle: "Compare lightweight Linux kernels vs full desktop distros",
    prompt:
      "Compare lightweight Linux setups like Alpine + BusyBox vs full desktop Ubuntu in a clean markdown table.",
  },
  {
    title: "React + TypeScript",
    subtitle: "Write a clean reusable custom widget component",
    prompt: "Show me a clean TypeScript React quick-notes widget with local state.",
  },
  {
    title: "Terminal Cheatsheet",
    subtitle: "Essential Sureka OS & POSIX shell commands to explore",
    prompt: "Explain the essential Linux shell commands available in Sureka OS Terminal.",
  },
];

function groupThreadsByDate(threads: ChatThread[], now: number) {
  const dayMs = 86_400_000;
  const groups: Record<string, ChatThread[]> = {
    Today: [],
    Yesterday: [],
    "Previous 7 Days": [],
    Older: [],
  };

  for (const t of threads) {
    const diff = Math.max(0, now - t.updatedAt);
    if (diff < dayMs) groups.Today.push(t);
    else if (diff < dayMs * 2) groups.Yesterday.push(t);
    else if (diff < dayMs * 7) groups["Previous 7 Days"].push(t);
    else groups.Older.push(t);
  }
  return groups;
}

export function ChatGPTApp({ embedded = false, initialPrompt }: ChatGPTAppProps) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);
  const [renderNow, setRenderNow] = useState(0);

  const [sidebarOpen, setSidebarOpen] = useState(!embedded);
  const [searchQuery, setSearchQuery] = useState("");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [modelMenuOpen, setModelMenuOpen] = useState(false);

  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgContent, setEditingMsgContent] = useState("");
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [openAiKeyInput, setOpenAiKeyInput] = useState("");
  const [geminiKeyInput, setGeminiKeyInput] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialPromptHandledRef = useRef(false);

  // Hydrate persisted threads & theme
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      setRenderNow(nowTimestamp());
      const saved = loadThreads();
      const savedTheme = loadChatTheme();
      setTheme(savedTheme);
      try {
        setOpenAiKeyInput(localStorage.getItem("surekaos_openai_key") ?? "");
        setGeminiKeyInput(localStorage.getItem("surekaos_gemini_key") ?? "");
      } catch {
        // Ignore
      }

      if (saved.length > 0) {
        const sorted = [...saved].sort((a, b) => b.updatedAt - a.updatedAt);
        setThreads(sorted);
        const savedActive = loadActiveThreadId();
        const target =
          sorted.find((t) => t.id === savedActive)?.id ?? sorted[0].id;
        setActiveId(target);
      } else {
        const fresh = createNewThread("gpt-4o");
        setThreads([fresh]);
        setActiveId(fresh.id);
      }
      setHydrated(true);
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => saveThreads(threads), 250);
    return () => clearTimeout(t);
  }, [threads, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveActiveThreadId(activeId);
  }, [activeId, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveChatTheme(theme);
  }, [theme, hydrated]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? threads[0],
    [threads, activeId]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [threads, searchQuery]);

  const groupedThreads = useMemo(
    () => groupThreadsByDate(filteredThreads, renderNow),
    [filteredThreads, renderNow]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length, isStreaming]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const createAndSelectNewChat = () => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
    }
    // If current thread is already an empty "New chat", focus it
    if (activeThread && activeThread.messages.length === 0) {
      textareaRef.current?.focus();
      return;
    }
    const fresh = createNewThread(activeThread?.model ?? "gpt-4o");
    setThreads((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setInput("");
    setAttachments([]);
  };

  const deleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (next.length === 0) {
        const fresh = createNewThread();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) {
        setActiveId(next[0].id);
      }
      return next;
    });
  };

  const updateModel = (model: ModelId) => {
    setModelMenuOpen(false);
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) => (t.id === activeThread.id ? { ...t, model } : t))
    );
  };

  const streamAssistantReply = async (
    threadId: string,
    conversationMessages: ChatMessage[],
    model: ModelId
  ) => {
    const assistantMsgId = generateId("msg");
    const createdNow = nowTimestamp();
    const placeholder: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      createdAt: createdNow,
      model,
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              messages: [...conversationMessages, placeholder],
              updatedAt: createdNow,
            }
          : t
      )
    );

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    try {
      const payloadMessages = conversationMessages.map((m) => {
        const attachmentNote =
          m.attachments && m.attachments.length > 0
            ? `\n\n[Attached files: ${m.attachments
                .map((a) =>
                  a.previewText
                    ? `${a.name}\n\`\`\`\n${a.previewText.slice(0, 2000)}\n\`\`\``
                    : a.name
                )
                .join(", ")}]`
            : "";
        return {
          role: m.role,
          content: `${m.content}${attachmentNote}`,
        };
      });

      let accumulated = "";
      let detectedMode: EngineMode = "local";

      await streamSenkuChat({
        messages: payloadMessages,
        model,
        openAiKey: openAiKeyInput,
        geminiKey: geminiKeyInput,
        signal: controller.signal,
        onDelta: (delta, mode) => {
          accumulated += delta;
          detectedMode = mode;
          const nextText = accumulated;
          const nextMode = detectedMode;
          const updatedAt = nowTimestamp();

          setThreads((prev) =>
            prev.map((t) => {
              if (t.id !== threadId) return t;
              return {
                ...t,
                updatedAt,
                messages: t.messages.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, content: nextText, engineMode: nextMode }
                    : m
                ),
              };
            })
          );
        },
      });
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        const msgText =
          err instanceof Error && err.message
            ? `Error: ${err.message}`
            : "Sorry, something went wrong generating that response. Please try again.";
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id !== threadId) return t;
            return {
              ...t,
              messages: t.messages.map((m) =>
                m.id === assistantMsgId && !m.content
                  ? {
                      ...m,
                      content: msgText,
                    }
                  : m
              ),
            };
          })
        );
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSend = async (overrideText?: string) => {
    if (!activeThread || isStreaming) return;
    const text = (overrideText ?? input).trim();
    if (!text && attachments.length === 0) return;

    const sentNow = nowTimestamp();
    const userMsg: ChatMessage = {
      id: generateId("msg"),
      role: "user",
      content: text || "Analyze attached file(s)",
      createdAt: sentNow,
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    const nextMessages = [...activeThread.messages, userMsg];
    const nextTitle =
      activeThread.messages.length === 0
        ? deriveThreadTitle(userMsg.content)
        : activeThread.title;

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: nextTitle,
              messages: nextMessages,
              updatedAt: sentNow,
            }
          : t
      )
    );

    if (!overrideText) setInput("");
    setAttachments([]);

    await streamAssistantReply(activeThread.id, nextMessages, activeThread.model);
  };

  const streamReplyRef = useRef<
    (threadId: string, msgs: ChatMessage[], model: ModelId) => Promise<void>
  >(async () => {});

  useEffect(() => {
    streamReplyRef.current = streamAssistantReply;
  });

  // Support launching with an initial prompt from Sureka OS Terminal / Desktop
  useEffect(() => {
    if (
      hydrated &&
      initialPrompt &&
      !initialPromptHandledRef.current &&
      activeThread
    ) {
      initialPromptHandledRef.current = true;
      const fresh = createNewThread(activeThread.model);
      setThreads((prev) => [fresh, ...prev]);
      setActiveId(fresh.id);
      setTimeout(() => {
        const userMsg: ChatMessage = {
          id: generateId("msg"),
          role: "user",
          content: initialPrompt,
          createdAt: Date.now(),
        };
        setThreads((prev) =>
          prev.map((t) =>
            t.id === fresh.id
              ? {
                  ...t,
                  title: deriveThreadTitle(initialPrompt),
                  messages: [userMsg],
                  updatedAt: Date.now(),
                }
              : t
          )
        );
        void streamReplyRef.current(fresh.id, [userMsg], fresh.model);
      }, 60);
    }
  }, [hydrated, initialPrompt, activeThread]);

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleRegenerate = async () => {
    if (!activeThread || isStreaming || activeThread.messages.length === 0) return;
    const lastIdx = activeThread.messages.length - 1;
    const baseMessages =
      activeThread.messages[lastIdx].role === "assistant"
        ? activeThread.messages.slice(0, lastIdx)
        : activeThread.messages;
    if (baseMessages.length === 0) return;
    await streamAssistantReply(activeThread.id, baseMessages, activeThread.model);
  };

  const handleSaveEditedUserMessage = async (msgId: string) => {
    if (!activeThread || isStreaming) return;
    const trimmed = editingMsgContent.trim();
    if (!trimmed) return;
    const idx = activeThread.messages.findIndex((m) => m.id === msgId);
    if (idx === -1) return;

    const updatedHistory = activeThread.messages
      .slice(0, idx + 1)
      .map((m, i) => (i === idx ? { ...m, content: trimmed } : m));

    setEditingMsgId(null);
    setEditingMsgContent("");
    await streamAssistantReply(activeThread.id, updatedHistory, activeThread.model);
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // Ignore
    }
  };

  const toggleFeedback = (msgId: string, val: "up" | "down") => {
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              messages: t.messages.map((m) =>
                m.id === msgId
                  ? { ...m, feedback: m.feedback === val ? null : val }
                  : m
              ),
            }
          : t
      )
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const items: AttachmentItem[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      let previewText: string | undefined;
      if (
        file.type.startsWith("text/") ||
        /\.(md|txt|json|js|ts|tsx|py|html|css|sh)$/i.test(file.name)
      ) {
        try {
          previewText = await file.text();
        } catch {
          previewText = undefined;
        }
      }
      items.push({
        id: generateId("att"),
        name: file.name,
        size: file.size,
        type: file.type || "file",
        previewText,
      });
    }
    setAttachments((prev) => [...prev, ...items]);
    e.target.value = "";
  };

  const isLight = theme === "light";
  const currentModel =
    CHAT_MODELS.find((m) => m.id === activeThread?.model) ?? CHAT_MODELS[0];

  return (
    <div
      className={`flex h-full w-full overflow-hidden ${
        isLight ? "bg-white text-zinc-900" : "bg-[#212121] text-zinc-100"
      }`}
    >
      {/* Sidebar */}
      {sidebarOpen && (
        <aside
          className={`flex h-full w-64 shrink-0 flex-col border-r ${
            isLight
              ? "border-zinc-200 bg-zinc-50"
              : "border-white/10 bg-[#171717]"
          }`}
        >
          <div className="flex items-center justify-between p-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              title="Close sidebar"
              className={`rounded-lg p-2 transition ${
                isLight ? "hover:bg-zinc-200/70" : "hover:bg-white/10"
              }`}
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={createAndSelectNewChat}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                isLight
                  ? "bg-zinc-900 text-white hover:bg-zinc-800"
                  : "bg-white/10 text-white hover:bg-white/15"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              New chat
            </button>
          </div>

          {/* Search */}
          <div className="px-2.5 pb-2">
            <div
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                isLight
                  ? "border-zinc-200 bg-white text-zinc-700"
                  : "border-white/10 bg-white/5 text-zinc-300"
              }`}
            >
              <Search className="h-3.5 w-3.5 opacity-60" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats..."
                className="w-full bg-transparent outline-none placeholder:opacity-60"
              />
            </div>
          </div>

          {/* Thread list */}
          <div className="flex-1 overflow-y-auto px-2 py-1 space-y-3">
            {Object.entries(groupedThreads).map(([label, list]) =>
              list.length === 0 ? null : (
                <div key={label}>
                  <div className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider opacity-45">
                    {label}
                  </div>
                  <div className="space-y-0.5">
                    {list.map((thread) => {
                      const isActive = thread.id === activeThread?.id;
                      return (
                        <div
                          key={thread.id}
                          className={`group flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm cursor-pointer transition ${
                            isActive
                              ? isLight
                                ? "bg-zinc-200/80 font-medium"
                                : "bg-white/10 font-medium"
                              : isLight
                                ? "hover:bg-zinc-200/50"
                                : "hover:bg-white/5"
                          }`}
                          onClick={() => setActiveId(thread.id)}
                        >
                          <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-60" />
                          {editingThreadId === thread.id ? (
                            <input
                              autoFocus
                              value={editingTitle}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  setThreads((prev) =>
                                    prev.map((t) =>
                                      t.id === thread.id
                                        ? {
                                            ...t,
                                            title:
                                              editingTitle.trim() || t.title,
                                          }
                                        : t
                                    )
                                  );
                                  setEditingThreadId(null);
                                } else if (e.key === "Escape") {
                                  setEditingThreadId(null);
                                }
                              }}
                              onBlur={() => setEditingThreadId(null)}
                              className="w-full rounded bg-black/20 px-1 text-xs outline-none"
                            />
                          ) : (
                            <span className="flex-1 truncate text-[13px]">
                              {thread.title}
                            </span>
                          )}
                          <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                            <button
                              type="button"
                              title="Rename"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingThreadId(thread.id);
                                setEditingTitle(thread.title);
                              }}
                              className="rounded p-1 opacity-70 hover:bg-black/15 hover:opacity-100"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title="Delete"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteThread(thread.id);
                              }}
                              className="rounded p-1 opacity-70 hover:bg-red-500/20 hover:text-red-400 hover:opacity-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )
            )}
          </div>

          {/* Sidebar footer */}
          <div
            className={`border-t p-2.5 flex items-center justify-between text-xs ${
              isLight ? "border-zinc-200" : "border-white/10"
            }`}
          >
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${
                isLight ? "hover:bg-zinc-200" : "hover:bg-white/10"
              }`}
            >
              {isLight ? (
                <>
                  <Moon className="h-3.5 w-3.5" /> Dark
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" /> Light
                </>
              )}
            </button>
            {!embedded && (
              <Link
                href="/"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition ${
                  isLight
                    ? "bg-emerald-600 text-white hover:bg-emerald-500"
                    : "bg-emerald-600/90 text-white hover:bg-emerald-500"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                Sureka OS
              </Link>
            )}
          </div>
        </aside>
      )}

      {/* Main area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Header */}
        <header
          className={`flex h-12 shrink-0 items-center justify-between border-b px-3 ${
            isLight ? "border-zinc-200" : "border-white/10"
          }`}
        >
          <div className="flex items-center gap-2">
            {!sidebarOpen && (
              <>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  title="Open sidebar"
                  className={`rounded-lg p-1.5 transition ${
                    isLight ? "hover:bg-zinc-100" : "hover:bg-white/10"
                  }`}
                >
                  <PanelLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={createAndSelectNewChat}
                  title="New chat"
                  className={`rounded-lg p-1.5 transition ${
                    isLight ? "hover:bg-zinc-100" : "hover:bg-white/10"
                  }`}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </>
            )}

            {/* Model selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setModelMenuOpen((o) => !o)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  isLight ? "hover:bg-zinc-100" : "hover:bg-white/10"
                }`}
              >
                <span>{currentModel.name}</span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                  {currentModel.badge}
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </button>

              {modelMenuOpen && (
                <div
                  className={`absolute left-0 top-full z-40 mt-1.5 w-72 rounded-xl border p-1.5 shadow-2xl ${
                    isLight
                      ? "border-zinc-200 bg-white"
                      : "border-white/10 bg-[#2a2a2a]"
                  }`}
                >
                  {CHAT_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updateModel(m.id)}
                      className={`flex w-full items-start justify-between rounded-lg px-3 py-2 text-left transition ${
                        m.id === currentModel.id
                          ? isLight
                            ? "bg-zinc-100"
                            : "bg-white/10"
                          : isLight
                            ? "hover:bg-zinc-50"
                            : "hover:bg-white/5"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <span>{m.name}</span>
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
                            {m.badge}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs opacity-60">
                          {m.description}
                        </p>
                      </div>
                      {m.id === currentModel.id && (
                        <Check className="mt-0.5 h-4 w-4 text-emerald-400" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setApiModalOpen((o) => !o)}
              title="Configure OpenAI / Gemini API Key"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition ${
                openAiKeyInput.trim() || geminiKeyInput.trim()
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "opacity-75 hover:opacity-100"
              } ${isLight ? "hover:bg-zinc-100" : "hover:bg-white/10"}`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>
                {openAiKeyInput.trim()
                  ? "OpenAI Connected"
                  : geminiKeyInput.trim()
                    ? "Gemini Connected"
                    : "API Key"}
              </span>
            </button>
            {embedded ? (
              <Link
                href="/senku"
                title="Open full-screen Senku AI"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs opacity-75 transition hover:opacity-100 ${
                  isLight ? "hover:bg-zinc-100" : "hover:bg-white/10"
                }`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Full view
              </Link>
            ) : (
              <Link
                href="/"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  isLight
                    ? "border-zinc-200 hover:bg-zinc-100"
                    : "border-white/15 hover:bg-white/10"
                }`}
              >
                <Monitor className="h-3.5 w-3.5 text-emerald-400" />
                Open Sureka OS
              </Link>
            )}
          </div>
        </header>

        {apiModalOpen && (
          <div
            className={`border-b px-4 py-3 text-xs ${
              isLight
                ? "border-zinc-200 bg-zinc-50"
                : "border-white/10 bg-[#1a1a1a]"
            }`}
          >
            <div className="mx-auto flex max-w-3xl flex-wrap items-end gap-3">
              <div className="min-w-[180px] flex-1">
                <label className="mb-1 block font-medium opacity-75">
                  OpenAI API Key (optional, saved in browser)
                </label>
                <input
                  type="password"
                  value={openAiKeyInput}
                  onChange={(e) => setOpenAiKeyInput(e.target.value)}
                  placeholder="sk-..."
                  className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs outline-none ${
                    isLight
                      ? "border-zinc-300 bg-white"
                      : "border-white/15 bg-black/30"
                  }`}
                />
              </div>
              <div className="min-w-[180px] flex-1">
                <label className="mb-1 block font-medium opacity-75">
                  Gemini API Key (optional, saved in browser)
                </label>
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIza..."
                  className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs outline-none ${
                    isLight
                      ? "border-zinc-300 bg-white"
                      : "border-white/15 bg-black/30"
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem(
                      "surekaos_openai_key",
                      openAiKeyInput.trim()
                    );
                    localStorage.setItem(
                      "surekaos_gemini_key",
                      geminiKeyInput.trim()
                    );
                  } catch {
                    // Ignore
                  }
                  setApiModalOpen(false);
                }}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500"
              >
                Save Keys
              </button>
            </div>
          </div>
        )}

        {/* Messages or Empty State */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
          {!activeThread || activeThread.messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <Sparkles className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Senku AI — What can I help with?
              </h1>
              <p className="mt-1.5 text-sm opacity-60">
                Streaming AI assistant with markdown, code blocks, and Sureka OS
                integration.
              </p>

              <div className="mt-7 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleSend(item.prompt)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      isLight
                        ? "border-zinc-200 hover:bg-zinc-50"
                        : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
                    }`}
                  >
                    <div className="text-sm font-medium">{item.title}</div>
                    <div className="mt-0.5 text-xs opacity-60">
                      {item.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {activeThread.messages.map((msg, idx) => {
                const isUser = msg.role === "user";
                const isLastAssistant =
                  !isUser && idx === activeThread.messages.length - 1;

                return (
                  <div
                    key={msg.id}
                    className={`group flex gap-3.5 ${
                      isUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    {!isUser && (
                      <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30">
                        <Sparkles className="h-3.5 w-3.5" />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] ${
                        isUser
                          ? `rounded-2xl px-4 py-2.5 ${
                              isLight
                                ? "bg-zinc-100 text-zinc-900"
                                : "bg-[#2f2f2f] text-zinc-100"
                            }`
                          : "flex-1 min-w-0"
                      }`}
                    >
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {msg.attachments.map((att) => (
                            <span
                              key={att.id}
                              className="inline-flex items-center gap-1 rounded-md bg-black/20 px-2 py-0.5 text-xs opacity-85"
                            >
                              <Paperclip className="h-3 w-3" />
                              {att.name}
                            </span>
                          ))}
                        </div>
                      )}

                      {isUser && editingMsgId === msg.id ? (
                        <div className="space-y-2">
                          <textarea
                            value={editingMsgContent}
                            onChange={(e) => setEditingMsgContent(e.target.value)}
                            rows={3}
                            className="w-full min-w-[240px] rounded-lg bg-black/20 p-2 text-sm outline-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="rounded-md px-2.5 py-1 text-xs opacity-75 hover:opacity-100"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditedUserMessage(msg.id)}
                              className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                            >
                              Save & Submit
                            </button>
                          </div>
                        </div>
                      ) : isUser ? (
                        <div className="whitespace-pre-wrap text-[15px] leading-relaxed">
                          {msg.content}
                        </div>
                      ) : (
                        <div>
                          <MarkdownRenderer
                            content={msg.content}
                            isLight={isLight}
                          />
                          {isStreaming && isLastAssistant && (
                            <span className="streaming-cursor" />
                          )}
                        </div>
                      )}

                      {/* Message Action Bar */}
                      {!isStreaming && (
                        <div
                          className={`mt-1.5 flex items-center gap-1 text-xs opacity-0 transition group-hover:opacity-100 ${
                            isUser ? "justify-end" : "justify-start"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg)}
                            title="Copy"
                            className={`rounded p-1 transition ${
                              isLight
                                ? "hover:bg-zinc-200"
                                : "hover:bg-white/10"
                            }`}
                          >
                            {copiedMsgId === msg.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 opacity-70" />
                            )}
                          </button>

                          {isUser ? (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditingMsgContent(msg.content);
                              }}
                              title="Edit message"
                              className={`rounded p-1 transition ${
                                isLight
                                  ? "hover:bg-zinc-200"
                                  : "hover:bg-white/10"
                              }`}
                            >
                              <Edit3 className="h-3.5 w-3.5 opacity-70" />
                            </button>
                          ) : (
                            <>
                              {isLastAssistant && (
                                <button
                                  type="button"
                                  onClick={handleRegenerate}
                                  title="Regenerate"
                                  className={`rounded p-1 transition ${
                                    isLight
                                      ? "hover:bg-zinc-200"
                                      : "hover:bg-white/10"
                                  }`}
                                >
                                  <RotateCcw className="h-3.5 w-3.5 opacity-70" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => toggleFeedback(msg.id, "up")}
                                title="Good response"
                                className={`rounded p-1 transition ${
                                  msg.feedback === "up"
                                    ? "text-emerald-400"
                                    : "opacity-70"
                                } ${
                                  isLight
                                    ? "hover:bg-zinc-200"
                                    : "hover:bg-white/10"
                                }`}
                              >
                                <ThumbsUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleFeedback(msg.id, "down")}
                                title="Bad response"
                                className={`rounded p-1 transition ${
                                  msg.feedback === "down"
                                    ? "text-rose-400"
                                    : "opacity-70"
                                } ${
                                  isLight
                                    ? "hover:bg-zinc-200"
                                    : "hover:bg-white/10"
                                }`}
                              >
                                <ThumbsDown className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="shrink-0 px-4 pb-4 pt-1">
          <div className="mx-auto max-w-3xl">
            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs ${
                      isLight
                        ? "border-zinc-200 bg-zinc-100"
                        : "border-white/10 bg-[#2f2f2f]"
                    }`}
                  >
                    <Paperclip className="h-3 w-3 opacity-70" />
                    <span className="max-w-[160px] truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) =>
                          prev.filter((a) => a.id !== att.id)
                        )
                      }
                      className="opacity-60 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div
              className={`flex items-end gap-2 rounded-2xl border px-3 py-2 shadow-sm ${
                isLight
                  ? "border-zinc-300 bg-zinc-50 focus-within:border-zinc-400"
                  : "border-white/10 bg-[#2f2f2f] focus-within:border-white/25"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach file"
                className={`mb-0.5 rounded-lg p-1.5 opacity-70 transition hover:opacity-100 ${
                  isLight ? "hover:bg-zinc-200" : "hover:bg-white/10"
                }`}
              >
                <Paperclip className="h-4 w-4" />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Message Senku AI..."
                className="max-h-44 flex-1 resize-none bg-transparent py-1.5 text-[15px] outline-none placeholder:opacity-50"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  title="Stop generating"
                  className="mb-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-white text-zinc-900 transition hover:opacity-90"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={!input.trim() && attachments.length === 0}
                  title="Send message"
                  className={`mb-0.5 flex h-8 w-8 items-center justify-center rounded-full transition ${
                    input.trim() || attachments.length > 0
                      ? isLight
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-white text-zinc-900 hover:bg-zinc-200"
                      : "bg-white/10 opacity-40 cursor-not-allowed"
                  }`}
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="mt-1.5 text-center text-[11px] opacity-45">
              Sureka OS · Senku AI · Local streaming works offline; set{" "}
              <code className="font-mono">OPENAI_API_KEY</code> or{" "}
              <code className="font-mono">GEMINI_API_KEY</code> for cloud models.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
