import crypto from "node:crypto";
import { NextRequest } from "next/server";

export function extractRemoteToken(req: NextRequest): string {
  const auth = req.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return req.headers.get("x-remote-token")?.trim() ?? "";
}

export function isLocalDirectRequest(req: NextRequest): boolean {
  const hasProxyForwarding =
    Boolean(req.headers.get("cf-ray")) ||
    Boolean(req.headers.get("cf-connecting-ip")) ||
    Boolean(req.headers.get("x-forwarded-host")) ||
    Boolean(req.headers.get("x-forwarded-for"));

  if (hasProxyForwarding) return false;
  const host = (req.headers.get("host") ?? "").toLowerCase();
  return host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
}

export function verifyRemoteToken(provided: string): {
  configured: boolean;
  authorized: boolean;
} {
  const expected = process.env.SUREKA_REMOTE_TOKEN?.trim() ?? "";
  if (!expected) {
    return { configured: false, authorized: false };
  }
  if (!provided) {
    return { configured: true, authorized: false };
  }
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    return { configured: true, authorized: false };
  }
  return {
    configured: true,
    authorized: crypto.timingSafeEqual(a, b),
  };
}
