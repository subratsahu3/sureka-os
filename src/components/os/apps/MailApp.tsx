"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  FileText,
  Forward,
  Inbox,
  Mail,
  PenSquare,
  Reply,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import { streamSenkuChat } from "@/lib/os/clientApi";

interface MailAppProps {
  userEmail?: string;
  isOnline?: boolean;
}

type MailFolder = "inbox" | "starred" | "sent" | "drafts" | "trash";

interface EmailMessage {
  id: string;
  from: string;
  to: string;
  subject: string;
  body: string;
  timestamp: string;
  folder: "inbox" | "sent" | "drafts" | "trash";
  unread: boolean;
  starred: boolean;
}

const MAIL_STORAGE_KEY = "surekaos_mail_v1";

const DEFAULT_EMAILS: EmailMessage[] = [
  {
    id: "m1",
    from: "senku@sureka.os",
    to: "user@sureka-box",
    subject: "Welcome to Sureka OS & Sureka Mail",
    body: `Hi there,\n\nWelcome to Sureka Mail! Your lightweight desktop email environment is ready.\n\nYou can:\n- Read, star, reply, archive, and search messages\n- Compose new emails or save drafts locally\n- Click "Draft with Senku AI" inside Compose to generate an email reply automatically.\n\nBest,\nSenku AI · Sureka OS`,
    timestamp: "Today, 10:15 AM",
    folder: "inbox",
    unread: true,
    starred: true,
  },
  {
    id: "m2",
    from: "kali-lab@sureka.os",
    to: "user@sureka-box",
    subject: "Kali Linux Lab Status Report",
    body: `Hello Admin,\n\nSureka OS Kali Lab tools (SHA-256/512, JWT Inspector, Subnet Calculator, and Local WSL2/Docker Bridge) are active.\n\nRun \`kali status\` in Terminal anytime to inspect your host WSL2 or Docker connection.\n\n— Sureka Security Daemon`,
    timestamp: "Today, 09:40 AM",
    folder: "inbox",
    unread: true,
    starred: false,
  },
  {
    id: "m3",
    from: "office@sureka.os",
    to: "user@sureka-box",
    subject: "Sureka Office Suite Ready",
    body: `Your Sureka Office apps are installed:\n• Sureka Notepad (~/Documents/*.txt)\n• Sureka Sheets (formulas & CSV export)\n• Sureka Writer (rich formatted documents)\n• Sureka Slides (presentations with fullscreen mode)\n\nHappy creating!`,
    timestamp: "Yesterday",
    folder: "inbox",
    unread: false,
    starred: false,
  },
];

export function MailApp({
  userEmail = "user@sureka.os",
  isOnline = true,
}: MailAppProps) {
  const [emails, setEmails] = useState<EmailMessage[]>(DEFAULT_EMAILS);
  const [hydrated, setHydrated] = useState(false);
  const [folder, setFolder] = useState<MailFolder>("inbox");
  const [selectedId, setSelectedId] = useState<string>("m1");
  const [search, setSearch] = useState("");

  const [composeOpen, setComposeOpen] = useState(false);
  const [toInput, setToInput] = useState("");
  const [subjectInput, setSubjectInput] = useState("");
  const [bodyInput, setBodyInput] = useState("");
  const [aiDrafting, setAiDrafting] = useState(false);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(MAIL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setEmails(parsed);
            setSelectedId(parsed[0].id);
          }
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
    try {
      localStorage.setItem(MAIL_STORAGE_KEY, JSON.stringify(emails));
    } catch {
      // Ignore
    }
  }, [emails, hydrated]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return emails.filter((m) => {
      const inFolder =
        folder === "starred"
          ? m.starred && m.folder !== "trash"
          : m.folder === folder;
      if (!inFolder) return false;
      if (!q) return true;
      return (
        m.subject.toLowerCase().includes(q) ||
        m.from.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q)
      );
    });
  }, [emails, folder, search]);

  const activeMail =
    filtered.find((m) => m.id === selectedId) ?? filtered[0] ?? null;

  const selectMail = (id: string) => {
    setSelectedId(id);
    setEmails((prev) =>
      prev.map((m) => (m.id === id ? { ...m, unread: false } : m))
    );
  };

  const toggleStar = (id: string) => {
    setEmails((prev) =>
      prev.map((m) => (m.id === id ? { ...m, starred: !m.starred } : m))
    );
  };

  const moveToTrash = (id: string) => {
    setEmails((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, folder: m.folder === "trash" ? "inbox" : "trash" }
          : m
      )
    );
  };

  const handleSend = (asDraft = false) => {
    if (!toInput.trim() && !asDraft) return;
    const saveAsDraft = asDraft || !isOnline;
    const msg: EmailMessage = {
      id: `m_${Date.now().toString(36)}`,
      from: userEmail,
      to: toInput.trim() || "draft@sureka.os",
      subject: subjectInput.trim() || "(No subject)",
      body: bodyInput,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      folder: saveAsDraft ? "drafts" : "sent",
      unread: false,
      starred: false,
    };
    setEmails((prev) => [msg, ...prev]);
    setComposeOpen(false);
    setToInput("");
    setSubjectInput("");
    setBodyInput("");
    setFolder(saveAsDraft ? "drafts" : "sent");
    setSelectedId(msg.id);
  };

  const handleForward = (mail: EmailMessage) => {
    setToInput("");
    setSubjectInput(
      mail.subject.startsWith("Fwd:") ? mail.subject : `Fwd: ${mail.subject}`
    );
    setBodyInput(`\n\n---------- Forwarded message ---------\nFrom: ${mail.from}\nSubject: ${mail.subject}\n\n${mail.body}`);
    setComposeOpen(true);
  };

  const handleReply = (mail: EmailMessage) => {
    setToInput(mail.from);
    setSubjectInput(
      mail.subject.startsWith("Re:") ? mail.subject : `Re: ${mail.subject}`
    );
    setBodyInput(`\n\n--- On ${mail.timestamp}, ${mail.from} wrote: ---\n${mail.body}`);
    setComposeOpen(true);
  };

  const draftWithSenkuAI = async () => {
    if (aiDrafting) return;
    setAiDrafting(true);
    try {
      let full = "";
      await streamSenkuChat({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "user",
            content: `Write a concise, polite email about: "${subjectInput || "Project update in Sureka OS"}". To: ${toInput || "Team"}.`,
          },
        ],
        onDelta: (delta) => {
          full += delta;
        },
      });
      if (full) setBodyInput(full);
    } finally {
      setAiDrafting(false);
    }
  };

  const unreadInboxCount = emails.filter(
    (m) => m.folder === "inbox" && m.unread
  ).length;

  return (
    <div className="relative flex h-full min-h-0 w-full bg-zinc-950 text-zinc-100">
      {/* Sidebar Folders */}
      <aside className="flex w-44 shrink-0 flex-col border-r border-white/10 bg-zinc-900/60 p-2.5">
        <button
          type="button"
          onClick={() => {
            setToInput("");
            setSubjectInput("");
            setBodyInput("");
            setComposeOpen(true);
          }}
          className="mb-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
        >
          <PenSquare className="h-3.5 w-3.5" />
          Compose
        </button>

        <nav className="space-y-1 text-xs">
          {[
            { id: "inbox" as MailFolder, label: "Inbox", icon: Inbox, badge: unreadInboxCount },
            { id: "starred" as MailFolder, label: "Starred", icon: Star, badge: 0 },
            { id: "sent" as MailFolder, label: "Sent", icon: Send, badge: 0 },
            { id: "drafts" as MailFolder, label: "Drafts", icon: FileText, badge: 0 },
            { id: "trash" as MailFolder, label: "Trash", icon: Trash2, badge: 0 },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFolder(f.id)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition ${
                  folder === f.id
                    ? "bg-emerald-500/20 text-emerald-300 font-medium"
                    : "text-zinc-300 hover:bg-white/5"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5" />
                  {f.label}
                </span>
                {f.badge > 0 && (
                  <span className="rounded-full bg-emerald-500 px-1.5 py-0.2 text-[10px] font-bold text-zinc-950">
                    {f.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Message List */}
      <div className="flex w-64 shrink-0 flex-col border-r border-white/10">
        <div className="border-b border-white/10 p-2">
          <div className="flex items-center gap-2 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs">
            <Search className="h-3.5 w-3.5 text-zinc-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search mail..."
              className="w-full bg-transparent outline-none"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-white/5">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500">
              No messages in {folder}
            </div>
          ) : (
            filtered.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMail(m.id)}
                className={`w-full p-3 text-left transition ${
                  activeMail?.id === m.id
                    ? "bg-white/10"
                    : "hover:bg-white/5"
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={`truncate ${
                      m.unread ? "font-bold text-white" : "text-zinc-400"
                    }`}
                  >
                    {folder === "sent" ? `To: ${m.to}` : m.from}
                  </span>
                  <span className="shrink-0 text-zinc-500">{m.timestamp}</span>
                </div>
                <div
                  className={`mt-0.5 truncate text-xs ${
                    m.unread ? "font-semibold text-emerald-300" : "text-zinc-200"
                  }`}
                >
                  {m.subject}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-zinc-500">
                  {m.body}
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Reader Pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {activeMail ? (
          <>
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold">
                  {activeMail.subject}
                </h2>
                <div className="mt-0.5 text-xs text-zinc-400">
                  From <span className="text-zinc-200">{activeMail.from}</span> →{" "}
                  <span>{activeMail.to}</span> · {activeMail.timestamp}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleStar(activeMail.id)}
                  title="Star"
                  className={`rounded-lg p-1.5 hover:bg-white/10 ${
                    activeMail.starred ? "text-amber-400" : "text-zinc-400"
                  }`}
                >
                  <Star className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleReply(activeMail)}
                  title="Reply"
                  className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/10"
                >
                  <Reply className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleForward(activeMail)}
                  title="Forward"
                  className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/10"
                >
                  <Forward className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveToTrash(activeMail.id)}
                  title="Delete / Restore"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5 whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
              {activeMail.body}
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-zinc-500 text-xs gap-2">
            <Mail className="h-7 w-7 opacity-40" />
            <span>Select a message to read</span>
          </div>
        )}
      </div>

      {/* Compose Overlay */}
      {composeOpen && (
        <div className="absolute inset-4 z-30 flex flex-col rounded-2xl border border-white/15 bg-zinc-900 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs font-semibold">
            <span>New Message — Sureka Mail</span>
            <button
              type="button"
              onClick={() => setComposeOpen(false)}
              className="rounded p-1 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-2 border-b border-white/10 p-3 text-xs">
            <input
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
              placeholder="To (e.g. team@sureka.os)"
              className="w-full rounded-lg bg-black/30 px-3 py-1.5 outline-none"
            />
            <input
              value={subjectInput}
              onChange={(e) => setSubjectInput(e.target.value)}
              placeholder="Subject"
              className="w-full rounded-lg bg-black/30 px-3 py-1.5 outline-none"
            />
          </div>
          <textarea
            value={bodyInput}
            onChange={(e) => setBodyInput(e.target.value)}
            placeholder="Write your email..."
            className="min-h-0 flex-1 resize-none bg-transparent p-3 text-sm outline-none"
          />
          <div className="flex items-center justify-between border-t border-white/10 px-3 py-2 text-xs">
            <button
              type="button"
              onClick={draftWithSenkuAI}
              disabled={aiDrafting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600/20 px-2.5 py-1.5 text-sky-300 hover:bg-sky-600/30 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiDrafting ? "Drafting..." : "Draft with Senku AI"}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSend(true)}
                className="rounded-lg bg-white/10 px-3 py-1.5 hover:bg-white/15"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => handleSend(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 font-medium text-white hover:bg-emerald-500"
              >
                {!isOnline && <WifiOff className="h-3.5 w-3.5" />}
                <Send className="h-3.5 w-3.5" />
                {isOnline ? "Send" : "Save to Drafts (Offline)"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
