export interface VFSNode {
  type: "file" | "dir";
  name: string;
  content?: string;
  updatedAt: number;
}

export type VFSMap = Record<string, VFSNode>;

const VFS_STORAGE_KEY = "surekaos_vfs_v1";

const DEFAULT_POMODORO_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; font-family: system-ui, sans-serif; }
    body {
      margin: 0; min-height: 100vh; display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      background: #0f172a; color: #f8fafc; gap: 16px;
    }
    .timer { font-size: 54px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: 2px; }
    .row { display: flex; gap: 10px; }
    button {
      border: 0; padding: 10px 18px; border-radius: 10px; cursor: pointer;
      font-weight: 600; background: #10b981; color: #052e16;
    }
    button.sec { background: #334155; color: #e2e8f0; }
  </style>
</head>
<body>
  <div style="font-size:13px;opacity:.7;text-transform:uppercase;letter-spacing:1.5px;">Sureka OS Pomodoro</div>
  <div id="clock" class="timer">25:00</div>
  <div class="row">
    <button id="toggle">Start</button>
    <button id="reset" class="sec">Reset</button>
  </div>
  <script>
    let secs = 25 * 60, timer = null;
    const clock = document.getElementById('clock');
    const toggle = document.getElementById('toggle');
    function render() {
      const m = String(Math.floor(secs / 60)).padStart(2, '0');
      const s = String(secs % 60).padStart(2, '0');
      clock.textContent = m + ':' + s;
    }
    toggle.onclick = () => {
      if (timer) { clearInterval(timer); timer = null; toggle.textContent = 'Start'; }
      else {
        toggle.textContent = 'Pause';
        timer = setInterval(() => {
          if (secs > 0) { secs--; render(); }
          else { clearInterval(timer); timer = null; toggle.textContent = 'Done!'; }
        }, 1000);
      }
    };
    document.getElementById('reset').onclick = () => {
      clearInterval(timer); timer = null; secs = 25 * 60; toggle.textContent = 'Start'; render();
    };
  </script>
</body>
</html>`;

const DEFAULT_SKETCHPAD_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; font-family: system-ui, sans-serif; }
    body { margin: 0; height: 100vh; display: flex; flex-direction: column; background: #111827; color: #fff; }
    header { padding: 8px 12px; display: flex; align-items: center; gap: 10px; background: #1f2937; font-size: 13px; }
    canvas { flex: 1; cursor: crosshair; display: block; width: 100%; height: 100%; }
    button, input { border-radius: 6px; border: 0; padding: 4px 10px; }
    button { background: #ef4444; color: #fff; cursor: pointer; }
  </style>
</head>
<body>
  <header>
    <span>SurekaDraw</span>
    <input type="color" id="color" value="#34d399" />
    <button id="clear">Clear</button>
  </header>
  <canvas id="pad"></canvas>
  <script>
    const canvas = document.getElementById('pad');
    const ctx = canvas.getContext('2d');
    const color = document.getElementById('color');
    function resize() {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    }
    resize();
    window.addEventListener('resize', resize);
    let drawing = false;
    canvas.onpointerdown = (e) => { drawing = true; ctx.beginPath(); ctx.moveTo(e.offsetX, e.offsetY); };
    canvas.onpointermove = (e) => {
      if (!drawing) return;
      ctx.strokeStyle = color.value;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineTo(e.offsetX, e.offsetY);
      ctx.stroke();
    };
    window.onpointerup = () => { drawing = false; };
    document.getElementById('clear').onclick = () => ctx.clearRect(0, 0, canvas.width, canvas.height);
  </script>
</body>
</html>`;

export function createDefaultVFS(now = 0): VFSMap {
  return {
    "/": { type: "dir", name: "/", updatedAt: now },
    "/etc": { type: "dir", name: "etc", updatedAt: now },
    "/etc/apt": { type: "dir", name: "apt", updatedAt: now },
    "/etc/apt/sources.list": {
      type: "file",
      name: "sources.list",
      content: `# Kali Linux Rolling repository descriptor for Sureka OS\ndeb http://http.kali.org/kali kali-rolling main contrib non-free non-free-firmware`,
      updatedAt: now,
    },
    "/etc/os-release": {
      type: "file",
      name: "os-release",
      content: `NAME="Sureka OS (Kali Integrated)"\nVERSION="1.0.0 (Kernel-Web)"\nID=surekaos\nID_LIKE=debian kali\nPRETTY_NAME="Sureka OS 1.0 · Kali Rolling Edition"\nARCH=x86_64-wasm\nSHELL=/bin/lsh`,
      updatedAt: now,
    },
    "/usr": { type: "dir", name: "usr", updatedAt: now },
    "/usr/share": { type: "dir", name: "share", updatedAt: now },
    "/usr/share/wordlists": { type: "dir", name: "wordlists", updatedAt: now },
    "/usr/share/wordlists/README.txt": {
      type: "file",
      name: "README.txt",
      content: "Sureka OS Kali Lab wordlists placeholder.\nUse `kali status` in Terminal to connect a local WSL2/Docker Kali environment for full apt packages.",
      updatedAt: now,
    },
    "/bin": { type: "dir", name: "bin", updatedAt: now },
    "/bin/lsh": {
      type: "file",
      name: "lsh",
      content: "#!/bin/lsh\n# Sureka OS Lightweight Shell binary descriptor",
      updatedAt: now,
    },
    "/home": { type: "dir", name: "home", updatedAt: now },
    "/home/user": { type: "dir", name: "user", updatedAt: now },
    "/home/user/README.md": {
      type: "file",
      name: "README.md",
      content: `# Welcome to Sureka OS 1.0\n\nSureka OS is your lightweight Linux-inspired WebOS.\n\n## Included Apps\n- Terminal (/bin/lsh) — run ls, cd, cat, neofetch, ask "prompt", run <app.html>\n- Senku AI — full streaming assistant + /chat standalone view\n- App Studio — build & install your own custom HTML/CSS/JS apps\n- File Manager & Code Editor — edit files right inside /home/user\n`,
      updatedAt: now,
    },
    "/home/user/Kali-Cheatsheet.md": {
      type: "file",
      name: "Kali-Cheatsheet.md",
      content: `# Sureka OS · Kali Linux Quick Reference\n\n## Terminal Commands\n- \`kali status\` — check local WSL2 / Docker Kali runtime\n- \`kali exec uname -a\` — run commands in local Kali Linux\n- \`nmap 127.0.0.1\` — run local sandboxed port inspection\n- \`hash sha256 hello\` — generate cryptographic hashes\n- \`jwt <token>\` — decode JWT header & payload\n- \`ifconfig\` / \`netstat\` — inspect Sureka OS network interfaces & listeners\n- \`open kali\` — launch the Kali Lab GUI\n`,
      updatedAt: now,
    },
    "/home/user/Documents": { type: "dir", name: "Documents", updatedAt: now },
    "/home/user/Documents/notes.txt": {
      type: "file",
      name: "notes.txt",
      content: "Ideas for Sureka OS:\n1. Build custom apps in /home/user/Apps\n2. Use `ask \"...\"` in Terminal to query Senku AI\n3. Try `neofetch` in Terminal!\n",
      updatedAt: now,
    },
    "/home/user/Projects": { type: "dir", name: "Projects", updatedAt: now },
    "/home/user/Projects/hello.js": {
      type: "file",
      name: "hello.js",
      content: `function greet(system = "Sureka OS") {\n  console.log(\`Hello from \${system}!\`);\n}\n\ngreet();\n`,
      updatedAt: now,
    },
    "/home/user/Apps": { type: "dir", name: "Apps", updatedAt: now },
    "/home/user/Apps/pomodoro.html": {
      type: "file",
      name: "pomodoro.html",
      content: DEFAULT_POMODORO_HTML,
      updatedAt: now,
    },
    "/home/user/Apps/sketchpad.html": {
      type: "file",
      name: "sketchpad.html",
      content: DEFAULT_SKETCHPAD_HTML,
      updatedAt: now,
    },
  };
}

export function loadVFS(): VFSMap {
  if (typeof window === "undefined") return createDefaultVFS();
  try {
    const raw = localStorage.getItem(VFS_STORAGE_KEY);
    if (!raw) return createDefaultVFS();
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed["/"]) {
      return parsed as VFSMap;
    }
    return createDefaultVFS();
  } catch {
    return createDefaultVFS();
  }
}

export function saveVFS(vfs: VFSMap): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(VFS_STORAGE_KEY, JSON.stringify(vfs));
  } catch {
    // Ignore quota errors
  }
}

export function normalizePath(path: string): string {
  const parts = path.split("/").filter(Boolean);
  const stack: string[] = [];
  for (const part of parts) {
    if (part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return "/" + stack.join("/");
}

export function resolvePath(cwd: string, target: string): string {
  if (!target || target === "~") return "/home/user";
  if (target.startsWith("~/")) {
    return normalizePath(`/home/user/${target.slice(2)}`);
  }
  if (target.startsWith("/")) {
    return normalizePath(target);
  }
  return normalizePath(`${cwd}/${target}`);
}

export function getParentPath(path: string): string {
  const norm = normalizePath(path);
  if (norm === "/") return "/";
  const idx = norm.lastIndexOf("/");
  return idx <= 0 ? "/" : norm.slice(0, idx);
}

export function getBaseName(path: string): string {
  const norm = normalizePath(path);
  if (norm === "/") return "/";
  const idx = norm.lastIndexOf("/");
  return norm.slice(idx + 1);
}

export function listDir(vfs: VFSMap, dirPath: string): Array<{ path: string; node: VFSNode }> {
  const norm = normalizePath(dirPath);
  const entries: Array<{ path: string; node: VFSNode }> = [];
  for (const [p, node] of Object.entries(vfs)) {
    if (p === "/") continue;
    if (getParentPath(p) === norm) {
      entries.push({ path: p, node });
    }
  }
  return entries.sort((a, b) => {
    if (a.node.type !== b.node.type) return a.node.type === "dir" ? -1 : 1;
    return a.node.name.localeCompare(b.node.name);
  });
}

export function writeVFSFile(
  vfs: VFSMap,
  filePath: string,
  content: string
): { vfs: VFSMap; error?: string } {
  const norm = normalizePath(filePath);
  const parent = getParentPath(norm);
  if (!vfs[parent] || vfs[parent].type !== "dir") {
    return { vfs, error: `Directory does not exist: ${parent}` };
  }
  if (vfs[norm]?.type === "dir") {
    return { vfs, error: `Cannot overwrite directory: ${norm}` };
  }
  return {
    vfs: {
      ...vfs,
      [norm]: {
        type: "file",
        name: getBaseName(norm),
        content,
        updatedAt: Date.now(),
      },
    },
  };
}

export function makeVFSDir(
  vfs: VFSMap,
  dirPath: string
): { vfs: VFSMap; error?: string } {
  const norm = normalizePath(dirPath);
  if (vfs[norm]) return { vfs, error: `Already exists: ${norm}` };
  const parent = getParentPath(norm);
  if (!vfs[parent] || vfs[parent].type !== "dir") {
    return { vfs, error: `Parent directory does not exist: ${parent}` };
  }
  return {
    vfs: {
      ...vfs,
      [norm]: {
        type: "dir",
        name: getBaseName(norm),
        updatedAt: Date.now(),
      },
    },
  };
}

export function removeVFSNode(
  vfs: VFSMap,
  targetPath: string
): { vfs: VFSMap; error?: string } {
  const norm = normalizePath(targetPath);
  if (norm === "/" || norm === "/home" || norm === "/home/user") {
    return { vfs, error: `Permission denied: cannot remove ${norm}` };
  }
  if (!vfs[norm]) return { vfs, error: `No such file or directory: ${norm}` };

  const next: VFSMap = {};
  const prefix = `${norm}/`;
  for (const [k, v] of Object.entries(vfs)) {
    if (k === norm || k.startsWith(prefix)) continue;
    next[k] = v;
  }
  return { vfs: next };
}
