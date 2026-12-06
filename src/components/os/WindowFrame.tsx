"use client";

import React, { useRef } from "react";
import { Maximize2, Minimize2, Minus, X } from "lucide-react";
import { OSWindow } from "@/lib/os/types";

interface WindowFrameProps {
  win: OSWindow;
  isFocused: boolean;
  icon: React.ReactNode;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onMove: (x: number, y: number) => void;
  onResize: (width: number, height: number) => void;
  children: React.ReactNode;
}

export function WindowFrame({
  win,
  isFocused,
  icon,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMove,
  onResize,
  children,
}: WindowFrameProps) {
  const dragState = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const resizeState = useRef<{
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);

  if (win.minimized) return null;

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized) return;
    if ((e.target as HTMLElement).closest("button")) return;
    onFocus();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
  };

  const moveDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    const nextX = Math.max(-win.width + 120, dragState.current.origX + dx);
    const nextY = Math.max(36, dragState.current.origY + dy);
    onMove(nextX, nextY);
  };

  const endDrag = () => {
    dragState.current = null;
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized) return;
    e.stopPropagation();
    onFocus();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeState.current = {
      startX: e.clientX,
      startY: e.clientY,
      origW: win.width,
      origH: win.height,
    };
  };

  const moveResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeState.current) return;
    const dx = e.clientX - resizeState.current.startX;
    const dy = e.clientY - resizeState.current.startY;
    onResize(
      Math.max(340, resizeState.current.origW + dx),
      Math.max(240, resizeState.current.origH + dy)
    );
  };

  const endResize = () => {
    resizeState.current = null;
  };

  const frameStyle: React.CSSProperties = win.maximized
    ? {
        top: 36,
        left: 0,
        right: 0,
        bottom: 64,
        width: "100%",
        height: "calc(100vh - 100px)",
        zIndex: win.zIndex,
      }
    : {
        top: win.y,
        left: win.x,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex,
      };

  return (
    <div
      onMouseDown={onFocus}
      style={frameStyle}
      className={`fixed flex flex-col overflow-hidden border backdrop-blur-xl transition-shadow ${
        win.maximized ? "rounded-none" : "rounded-xl"
      } ${
        isFocused
          ? "border-emerald-500/40 bg-zinc-950/92 shadow-[0_24px_64px_rgba(0,0,0,0.65)]"
          : "border-white/12 bg-zinc-950/85 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
      }`}
    >
      {/* Window Titlebar */}
      <div
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onDoubleClick={onToggleMaximize}
        className={`flex h-9 shrink-0 select-none items-center justify-between border-b px-3 ${
          isFocused
            ? "border-white/10 bg-zinc-900/95 text-zinc-100"
            : "border-white/5 bg-zinc-900/75 text-zinc-400"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium">
          <span className="text-emerald-400">{icon}</span>
          <span className="truncate">{win.title}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onMinimize}
            title="Minimize"
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            title={win.maximized ? "Restore" : "Maximize"}
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            {win.maximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 transition hover:bg-rose-500/80 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Window Content */}
      <div className="relative min-h-0 flex-1 overflow-hidden select-text">{children}</div>

      {/* Resize handle */}
      {!win.maximized && (
        <div
          onPointerDown={startResize}
          onPointerMove={moveResize}
          onPointerUp={endResize}
          title="Resize"
          className="absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize"
        >
          <svg
            viewBox="0 0 16 16"
            className="h-full w-full text-zinc-500/60"
            fill="none"
          >
            <path
              d="M11 15L15 11M7 15L15 7"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </div>
  );
}
