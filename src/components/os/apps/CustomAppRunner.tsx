"use client";

import React from "react";
import { VFSMap } from "@/lib/os/vfs";

interface CustomAppRunnerProps {
  vfs: VFSMap;
  appPath?: string;
}

export function CustomAppRunner({ vfs, appPath }: CustomAppRunnerProps) {
  const node = appPath ? vfs[appPath] : undefined;
  const html = node?.type === "file" ? node.content ?? "" : "";

  if (!node) {
    return (
      <div className="flex h-full items-center justify-center bg-zinc-950 p-4 text-xs text-zinc-400">
        App file not found: {appPath ?? "unknown"}
      </div>
    );
  }

  return (
    <iframe
      title={node.name}
      sandbox="allow-scripts"
      srcDoc={html}
      className="h-full w-full border-0 bg-white"
    />
  );
}
