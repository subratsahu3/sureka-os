import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  extractRemoteToken,
  isLocalDirectRequest,
  verifyRemoteToken,
} from "@/lib/os/remoteAuth";

const execFileAsync = promisify(execFile);

interface KaliStatus {
  platform: string;
  wslInstalled: boolean;
  wslDistros: string[];
  kaliWslDistro: string | null;
  dockerInstalled: boolean;
  kaliDockerContainer: string | null;
  kaliDockerImage: boolean;
  ready: boolean;
}

function cleanWslOutput(raw: string): string[] {
  return raw
    .replace(/\u0000/g, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

async function detectKaliEnvironment(): Promise<KaliStatus> {
  const status: KaliStatus = {
    platform: process.platform,
    wslInstalled: false,
    wslDistros: [],
    kaliWslDistro: null,
    dockerInstalled: false,
    kaliDockerContainer: null,
    kaliDockerImage: false,
    ready: false,
  };

  if (process.platform === "win32") {
    try {
      const { stdout } = await execFileAsync("wsl.exe", ["-l", "-q"], {
        timeout: 4000,
      });
      status.wslInstalled = true;
      const distros = cleanWslOutput(stdout);
      status.wslDistros = distros;
      const kali = distros.find((d) => d.toLowerCase().includes("kali"));
      if (kali) status.kaliWslDistro = kali;
    } catch {
      // wsl.exe may exist even when no distro is installed yet
      try {
        await execFileAsync("wsl.exe", ["--status"], { timeout: 3000 });
        status.wslInstalled = true;
      } catch {
        status.wslInstalled = false;
      }
    }
  }

  try {
    const { stdout: psOut } = await execFileAsync(
      "docker",
      ["ps", "--format", "{{.Names}} {{.Image}}"],
      { timeout: 4000 }
    );
    status.dockerInstalled = true;
    for (const line of psOut.split(/\r?\n/)) {
      const [name, image] = line.trim().split(/\s+/);
      if (image?.toLowerCase().includes("kali") || name?.toLowerCase().includes("kali")) {
        status.kaliDockerContainer = name;
        break;
      }
    }
    if (!status.kaliDockerContainer) {
      const { stdout: imgOut } = await execFileAsync(
        "docker",
        ["images", "--format", "{{.Repository}}"],
        { timeout: 4000 }
      );
      if (imgOut.toLowerCase().includes("kalilinux/kali")) {
        status.kaliDockerImage = true;
      }
    }
  } catch {
    status.dockerInstalled = false;
  }

  status.ready = Boolean(
    status.kaliWslDistro || status.kaliDockerContainer || status.kaliDockerImage
  );
  return status;
}

export async function GET() {
  const status = await detectKaliEnvironment();
  return NextResponse.json(status);
}

export async function POST(req: NextRequest) {
  // Require Admin Remote Token when exposed publicly or when SUREKA_REMOTE_TOKEN is set
  const token = extractRemoteToken(req);
  const { configured, authorized } = verifyRemoteToken(token);
  const isLocal = isLocalDirectRequest(req);
  if (!isLocal && !authorized) {
    return NextResponse.json(
      {
        error: configured
          ? "Unauthorized: public Kali execution requires Admin Remote Token."
          : "Blocked: public Kali execution is disabled until SUREKA_REMOTE_TOKEN is configured in .env.local.",
      },
      { status: configured ? 401 : 403 }
    );
  }
  if (configured && !authorized && !isLocal) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      command?: string;
      runtime?: "auto" | "wsl" | "docker";
    };
    const command = body?.command?.trim();
    if (!command) {
      return NextResponse.json(
        { error: "Command is required." },
        { status: 400 }
      );
    }

    const status = await detectKaliEnvironment();
    const preference = body?.runtime ?? "auto";

    const useWsl =
      (preference === "wsl" || preference === "auto") &&
      Boolean(status.kaliWslDistro);
    const useDockerContainer =
      !useWsl &&
      (preference === "docker" || preference === "auto") &&
      Boolean(status.kaliDockerContainer);
    const useDockerImage =
      !useWsl &&
      !useDockerContainer &&
      (preference === "docker" || preference === "auto") &&
      status.kaliDockerImage;

    if (!useWsl && !useDockerContainer && !useDockerImage) {
      return NextResponse.json(
        {
          error:
            "No local Kali Linux runtime detected. Install Kali via `wsl --install -d kali-linux` or `docker pull kalilinux/kali-rolling`.",
          status,
        },
        { status: 404 }
      );
    }

    let execResult: { stdout: string; stderr: string; exitCode: number; runtime: string };

    try {
      if (useWsl && status.kaliWslDistro) {
        const { stdout, stderr } = await execFileAsync(
          "wsl.exe",
          ["-d", status.kaliWslDistro, "--", "bash", "-lc", command],
          { timeout: 15000, maxBuffer: 512 * 1024 }
        );
        execResult = {
          stdout,
          stderr,
          exitCode: 0,
          runtime: `wsl:${status.kaliWslDistro}`,
        };
      } else if (useDockerContainer && status.kaliDockerContainer) {
        const { stdout, stderr } = await execFileAsync(
          "docker",
          ["exec", status.kaliDockerContainer, "bash", "-lc", command],
          { timeout: 15000, maxBuffer: 512 * 1024 }
        );
        execResult = {
          stdout,
          stderr,
          exitCode: 0,
          runtime: `docker:${status.kaliDockerContainer}`,
        };
      } else {
        const { stdout, stderr } = await execFileAsync(
          "docker",
          ["run", "--rm", "kalilinux/kali-rolling", "bash", "-lc", command],
          { timeout: 15000, maxBuffer: 512 * 1024 }
        );
        execResult = {
          stdout,
          stderr,
          exitCode: 0,
          runtime: "docker:kalilinux/kali-rolling",
        };
      }
    } catch (err) {
      const e = err as {
        stdout?: string;
        stderr?: string;
        code?: number;
        message?: string;
      };
      execResult = {
        stdout: e.stdout ?? "",
        stderr: e.stderr ?? e.message ?? "Command execution failed",
        exitCode: typeof e.code === "number" ? e.code : 1,
        runtime: useWsl
          ? `wsl:${status.kaliWslDistro}`
          : `docker:${status.kaliDockerContainer ?? "kalilinux/kali-rolling"}`,
      };
    }

    return NextResponse.json(execResult);
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload" },
      { status: 400 }
    );
  }
}
