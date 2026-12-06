import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { NextRequest, NextResponse } from "next/server";
import { extractRemoteToken, verifyRemoteToken } from "@/lib/os/remoteAuth";

const execFileAsync = promisify(execFile);

function authorize(req: NextRequest): NextResponse | null {
  const token = extractRemoteToken(req);
  const { configured, authorized } = verifyRemoteToken(token);
  if (!configured) {
    return NextResponse.json(
      {
        error:
          "Remote access is locked: set SUREKA_REMOTE_TOKEN in .env.local and restart the server.",
        configured: false,
      },
      { status: 503 }
    );
  }
  if (!authorized) {
    return NextResponse.json(
      { error: "Unauthorized: invalid Admin remote token.", configured: true },
      { status: 401 }
    );
  }
  return null;
}

export async function GET(req: NextRequest) {
  const denied = authorize(req);
  if (denied) return denied;

  return NextResponse.json({
    ok: true,
    role: "admin",
    hostname: os.hostname(),
    platform: `${os.type()} ${os.release()} (${os.arch()})`,
    cpus: os.cpus().length,
    uptimeSeconds: Math.round(os.uptime()),
    totalMemMb: Math.round(os.totalmem() / 1024 / 1024),
    freeMemMb: Math.round(os.freemem() / 1024 / 1024),
  });
}

export async function POST(req: NextRequest) {
  const denied = authorize(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      action?: "sysinfo" | "kali-exec";
      command?: string;
    };
    const action = body?.action ?? "sysinfo";

    if (action === "sysinfo") {
      return NextResponse.json({
        ok: true,
        output: [
          `Admin Host: ${os.hostname()}`,
          `Platform: ${os.type()} ${os.release()} (${os.arch()})`,
          `CPUs: ${os.cpus().length} cores`,
          `Free RAM: ${Math.round(os.freemem() / 1024 / 1024)} MB / ${Math.round(
            os.totalmem() / 1024 / 1024
          )} MB`,
          `Uptime: ${Math.round(os.uptime())}s`,
        ].join("\n"),
      });
    }

    if (action === "kali-exec") {
      const cmd = body?.command?.trim();
      if (!cmd) {
        return NextResponse.json(
          { error: "Command is required." },
          { status: 400 }
        );
      }

      if (process.platform === "win32") {
        try {
          const { stdout: wslOut } = await execFileAsync(
            "wsl.exe",
            ["-l", "-q"],
            { timeout: 4000 }
          );
          const distros = wslOut
            .replace(/\u0000/g, "")
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);
          const kali = distros.find((d) => d.toLowerCase().includes("kali"));
          if (kali) {
            const { stdout, stderr } = await execFileAsync(
              "wsl.exe",
              ["-d", kali, "--", "bash", "-lc", cmd],
              { timeout: 15000, maxBuffer: 512 * 1024 }
            );
            return NextResponse.json({
              ok: true,
              runtime: `wsl:${kali}`,
              output: `${stdout}${stderr ? `\n[stderr]\n${stderr}` : ""}`.trim(),
            });
          }
        } catch {
          // Fall through
        }
      }

      return NextResponse.json(
        {
          error:
            "No Kali WSL distro found on host. Install with `wsl --install -d kali-linux`.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
