export interface ChatPayloadMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export function tryEvaluateMath(prompt: string): string | null {
  const cleaned = prompt
    .toLowerCase()
    .replace(/^(what is|calculate|compute|solve|eval|=)\s*/i, "")
    .replace(/\?+$/, "")
    .replace(/\bx\b/g, "*")
    .trim();

  if (!cleaned || !/^[0-9+\-*/().%\s^]+$/.test(cleaned)) return null;
  if (!/[+\-*/%^]/.test(cleaned)) return null;

  try {
    const jsExpr = cleaned.replace(/\^/g, "**");
    const fn = new Function(`"use strict"; return (${jsExpr});`);
    const result = fn();
    if (typeof result === "number" && Number.isFinite(result)) {
      return `**Result:** \`${cleaned} = ${Number(result.toPrecision(12))}\``;
    }
  } catch {
    return null;
  }
  return null;
}

export function buildLocalIntelligentResponse(
  messages: ChatPayloadMessage[],
  model: string
): string {
  const lastUser =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const trimmed = lastUser.trim();
  const lower = trimmed.toLowerCase();

  if (!trimmed) {
    return "Hello! I'm **Senku AI**. How can I help you today?";
  }

  const reasoningIntro =
    model === "o3-mini"
      ? "> *Structured reasoning mode active.*\n\n"
      : "";

  if (
    /^(hi|hello|hey|yo|hola|namaste|good\s+(morning|afternoon|evening))[\s!?.]*$/i.test(
      lower
    ) ||
    lower.includes("who are you") ||
    lower.includes("your name") ||
    lower.includes("what can you do")
  ) {
    return `${reasoningIntro}Hello! I'm **Senku AI**, your built-in assistant inside **Sureka OS**.

Here is what I can help you with right away:
- **Coding & Debugging:** Write TypeScript, React, Python, SQL, Bash, or HTML/CSS/JS apps for **App Studio**.
- **Kali Linux & Security:** Explain commands, analyze subnets, JWTs, or guide you through **Kali Lab** (\`open kali\`).
- **Office & Writing:** Draft emails for **Sureka Mail**, outlines for **Sureka Writer**, formulas for **Sureka Sheets**, or slide decks.
- **Math & Analysis:** Evaluate expressions, build markdown tables, and break down concepts.

What are we building or solving today?`;
  }

  const mathAnswer = tryEvaluateMath(trimmed);
  if (mathAnswer) {
    return `${reasoningIntro}${mathAnswer}`;
  }

  if (
    lower.includes("email") ||
    lower.includes("mail") ||
    lower.includes("letter") ||
    lower.includes("cover letter") ||
    lower.includes("draft")
  ) {
    return `${reasoningIntro}Here is a clean draft you can copy straight into **Sureka Mail** or **Sureka Writer**:

**Subject:** Follow-Up & Project Update

Hi Team,

I wanted to share a quick update on our progress. We have completed the core setup and verified the latest workflow inside Sureka OS.

### Next Steps
1. Review the attached notes and confirm priorities.
2. Finalize testing before our upcoming milestone.
3. Share any feedback or blockers by end of day.

Best regards,  
**User**`;
  }

  if (
    lower.includes("kali") ||
    lower.includes("nmap") ||
    lower.includes("pentest") ||
    lower.includes("security") ||
    lower.includes("jwt") ||
    lower.includes("subnet")
  ) {
    return `${reasoningIntro}**Kali Linux** is integrated into **Sureka OS** in two ways:

### 1. Browser-Native Kali Lab & Terminal Tools (Instant & Offline)
- Open **Kali Lab** from the desktop/dock (or type \`open kali\` in Terminal) for **SHA-256 / SHA-512 / Base64**, **JWT Inspector**, **IPv4 CIDR Subnet Calculator**, and **Kali Tools Guide**.
- Try Kali commands right in **Terminal**:
\`\`\`bash
nmap 127.0.0.1
ifconfig
netstat
hash sha256 "SurekaOS"
apt update
\`\`\`

### 2. Real Local WSL2 / Docker Kali Bridge (\`/api/kali\`)
- Run \`kali status\` in Terminal (or check the **Live Bridge** tab in **Kali Lab**) to detect a local Kali instance.
- Install real Kali Linux on Windows with:
\`\`\`powershell
wsl --install -d kali-linux
\`\`\`
Then execute real Kali commands straight from Sureka OS using \`kali exec uname -a\`.`;
  }

  if (
    lower.includes("linux") ||
    lower.includes("sureka") ||
    lower.includes("kernel") ||
    lower.includes("terminal") ||
    lower.includes("bash") ||
    lower.includes("shell") ||
    lower.includes("notepad") ||
    lower.includes("excel") ||
    lower.includes("sheets") ||
    lower.includes("word") ||
    lower.includes("powerpoint") ||
    lower.includes("slides")
  ) {
    return `${reasoningIntro}Here is how **Sureka OS** brings everything together:

### Integrated Workspace Apps
- **Sureka Terminal (\`/bin/lsh\`)**: Run \`ls\`, \`cd\`, \`cat\`, \`neofetch\`, \`kali status\`, \`nmap 127.0.0.1\`, or \`ask "your question"\`.
- **Sureka Office Suite**:
  - **Sureka Notepad**: Fast plain-text & notes editor synced to \`/home/user/Documents\`.
  - **Sureka Sheets (Excel)**: Formula-enabled spreadsheet (\`=SUM(A1:A5)\`, \`=AVG(...)\`, CSV export).
  - **Sureka Writer (Word)**: Rich formatted document editor with headings, lists, and HTML export.
  - **Sureka Slides (PowerPoint)**: Multi-slide deck builder with fullscreen presentation mode.
  - **Sureka Mail**: Full Inbox/Sent/Drafts client with compose & Senku AI reply drafting.
- **App Studio**: Build custom single-file HTML/CSS/JS apps and run them as native windows.`;
  }

  if (
    lower.includes("code") ||
    lower.includes("react") ||
    lower.includes("next") ||
    lower.includes("typescript") ||
    lower.includes("python") ||
    lower.includes("javascript") ||
    lower.includes("sql") ||
    lower.includes("function") ||
    lower.includes("api") ||
    lower.includes("html") ||
    lower.includes("script") ||
    lower.includes("algorithm") ||
    lower.includes("sort") ||
    lower.includes("bug")
  ) {
    if (lower.includes("sql")) {
      return `${reasoningIntro}Here is a clean SQL query pattern:

\`\`\`sql
SELECT
  user_id,
  COUNT(*) AS total_orders,
  SUM(amount) AS total_spent
FROM orders
WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY user_id
ORDER BY total_spent DESC
LIMIT 10;
\`\`\`

Let me know your exact table schema if you want me to tailor joins or indexes.`;
    }

    if (lower.includes("python")) {
      return `${reasoningIntro}Here is a clean Python implementation you can adapt right away:

\`\`\`python
from dataclasses import dataclass
from typing import Iterable


@dataclass(slots=True)
class TaskItem:
    title: str
    priority: int = 1
    done: bool = False


def summarize_tasks(tasks: Iterable[TaskItem]) -> dict[str, int]:
    """Compute quick completion stats in a single pass."""
    total = completed = high_priority = 0
    for task in tasks:
        total += 1
        completed += int(task.done)
        high_priority += int(not task.done and task.priority >= 3)
    return {"total": total, "completed": completed, "urgent": high_priority}


if __name__ == "__main__":
    sample = [TaskItem("Build Sureka OS shell", 3, True), TaskItem("Add custom app", 3)]
    print(summarize_tasks(sample))
\`\`\``;
    }

    if (lower.includes("html") || lower.includes("pomodoro") || lower.includes("timer")) {
      return `${reasoningIntro}Here is a ready-to-run single-file HTML/CSS/JS app you can paste into **App Studio**:

\`\`\`html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#090d16; color:#f8fafc; font-family:system-ui; }
    .box { text-align:center; padding:28px 36px; border-radius:16px; background:#111827; border:1px solid rgba(255,255,255,.1); }
    .time { font-size:48px; font-weight:700; font-variant-numeric:tabular-nums; margin:12px 0; }
    button { border:0; padding:8px 16px; border-radius:8px; background:#10b981; color:#052e16; font-weight:600; cursor:pointer; margin:0 4px; }
  </style>
</head>
<body>
  <div class="box">
    <div>Focus Timer</div>
    <div id="t" class="time">25:00</div>
    <button onclick="start()">Start</button>
    <button onclick="reset()" style="background:#334155;color:#fff">Reset</button>
  </div>
  <script>
    let s = 1500, id = null;
    const render = () => {
      const m = String(Math.floor(s / 60)).padStart(2, "0");
      const sec = String(s % 60).padStart(2, "0");
      document.getElementById("t").textContent = m + ":" + sec;
    };
    function start() {
      if (id) { clearInterval(id); id = null; return; }
      id = setInterval(() => { if (s > 0) { s--; render(); } }, 1000);
    }
    function reset() { clearInterval(id); id = null; s = 1500; render(); }
  </script>
</body>
</html>
\`\`\``;
    }

    return `${reasoningIntro}Here is a clean TypeScript + React pattern for what you described:

\`\`\`tsx
"use client";

import { useState } from "react";

export function QuickNoteWidget() {
  const [notes, setNotes] = useState<string[]>([
    "Launch Sureka OS Terminal with Alt+T",
    "Create custom apps in App Studio",
  ]);
  const [draft, setDraft] = useState("");

  const addNote = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setNotes((prev) => [trimmed, ...prev]);
    setDraft("");
  };

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-zinc-100">
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addNote()}
          placeholder="Add a quick note..."
          className="flex-1 rounded-lg bg-zinc-800 px-3 py-1.5 text-sm outline-none"
        />
        <button
          onClick={addNote}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium hover:bg-emerald-500"
        >
          Add
        </button>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm text-zinc-300">
        {notes.map((note, idx) => (
          <li key={idx} className="rounded bg-zinc-800/60 px-2.5 py-1.5">
            {note}
          </li>
        ))}
      </ul>
    </div>
  );
}
\`\`\``;
  }

  if (
    lower.includes("compare") ||
    lower.includes("difference") ||
    lower.includes("table") ||
    lower.includes("vs") ||
    lower.includes("explain") ||
    lower.includes("how does") ||
    lower.includes("what is")
  ) {
    return `${reasoningIntro}Here is a clear breakdown of **${trimmed.slice(0, 70)}**:

| Aspect | Lightweight Approach | Heavyweight Approach |
| :--- | :--- | :--- |
| **Footprint** | Minimal resources, fast startup | Large runtime overhead |
| **Architecture** | Modular, single-purpose tools | Monolithic coupled stack |
| **Workflow Speed** | Instant local-first interaction | Slower initialization |

### Key Takeaways
- **Start with clear primitives:** Keep data structures, state, and interfaces simple.
- **Iterate incrementally:** Verify each component works end-to-end before adding complexity.

*(Tip: Click the **API Key** button in the Senku AI header anytime to connect your own OpenAI or Gemini key for full cloud reasoning.)*`;
  }

  if (
    lower.includes("idea") ||
    lower.includes("brainstorm") ||
    lower.includes("plan") ||
    lower.includes("build") ||
    lower.includes("create")
  ) {
    return `${reasoningIntro}Here is a practical step-by-step plan for **${trimmed.slice(0, 65)}**:

1. **Define the Core Loop** — Focus on the primary action the user performs most often.
2. **Keep State Local-First** — Persist documents/data cleanly in Sureka VFS (\`/home/user/Documents\`) or \`localStorage\`.
3. **Verify & Polish** — Test edge cases, keyboard shortcuts, and error states.

Want me to generate the code or draft a document for this in **Sureka Writer** or **App Studio**?`;
  }

  const turnCount = messages.filter((m) => m.role === "user").length;
  return `${reasoningIntro}**Senku AI** received your prompt${turnCount > 1 ? ` (turn #${turnCount})` : ""}:

> ${trimmed.split("\n")[0]}

I'm currently running in **Senku Neural (Offline Local Mode)**, so I can generate code snippets, calculate math, draft emails/docs, explain Linux & Kali commands, and build Sureka OS apps without any API key.

For open-ended general-knowledge conversations using cloud LLMs, click **API Key** in the top-right of Senku AI (or set \`OPENAI_API_KEY\` / \`GEMINI_API_KEY\` in \`.env.local\`) to connect GPT-4o or Gemini live.`;
}
