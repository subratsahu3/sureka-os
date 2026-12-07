"use client";

import React, { memo, useEffect, useRef } from "react";
import { Maximize2, Minimize2, Minus, X } from "lucide-react";
import { OSWindow } from "@/lib/os/types";

interface WindowFrameProps {
  win: OSWindow;
  isFocused: boolean;
  icon: React.ReactNode;
  onFocus: (id: string) => void;
  onClose: (id: string) => void;
  onMinimize: (id: string) => void;
  onToggleMaximize: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onResize: (id: string, width: number, height: number) => void;
  children: React.ReactNode;
}

export const WindowFrame = memo(function WindowFrame({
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
  const frameRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const dragState = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    lastX: number;
    lastY: number;
  } | null>(null);

  const resizeState = useRef<{
    startX: number;
    startY: number;
    origW: number;
    origH: number;
    lastW: number;
    lastH: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      document.body.classList.remove("sureka-dragging");
    };
  }, []);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized) return;
    if ((e.target as HTMLElement).closest("button")) return;
    onFocus(win.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.classList.add("sureka-dragging");
    dragState.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      lastX: win.x,
      lastY: win.y,
    };
  };

  const moveDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragState.current;
    if (!state) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const nextX = Math.max(-win.width + 120, state.origX + dx);
    const nextY = Math.max(36, state.origY + dy);
    state.lastX = nextX;
    state.lastY = nextY;

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (frameRef.current && dragState.current) {
          frameRef.current.style.left = `${dragState.current.lastX}px`;
          frameRef.current.style.top = `${dragState.current.lastY}px`;
        }
      });
    }
  };

  const endDrag = () => {
    const state = dragState.current;
    if (!state) return;
    dragState.current = null;
    document.body.classList.remove("sureka-dragging");
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (state.lastX !== state.origX || state.lastY !== state.origY) {
      onMove(win.id, state.lastX, state.lastY);
    }
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized) return;
    e.stopPropagation();
    onFocus(win.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.classList.add("sureka-dragging");
    resizeState.current = {
      startX: e.clientX,
      startY: e.clientY,
      origW: win.width,
      origH: win.height,
      lastW: win.width,
      lastH: win.height,
    };
  };

  const moveResize = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = resizeState.current;
    if (!state) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const nextW = Math.max(320, state.origW + dx);
    const nextH = Math.max(220, state.origH + dy);
    state.lastW = nextW;
    state.lastH = nextH;

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (frameRef.current && resizeState.current) {
          frameRef.current.style.width = `${resizeState.current.lastW}px`;
          frameRef.current.style.height = `${resizeState.current.lastH}px`;
        }
      });
    }
  };

  const endResize = () => {
    const state = resizeState.current;
    if (!state) return;
    resizeState.current = null;
    document.body.classList.remove("sureka-dragging");
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (state.lastW !== state.origW || state.lastH !== state.origH) {
      onResize(win.id, state.lastW, state.lastH);
    }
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
      ref={frameRef}
      onMouseDown={() => onFocus(win.id)}
      style={frameStyle}
      className={`fixed flex-col overflow-hidden border ${
        win.minimized ? "hidden" : "flex"
      } ${win.maximized ? "rounded-none" : "rounded-xl"} ${
        isFocused
          ? "border-emerald-500/45 bg-zinc-950/95 shadow-[0_18px_48px_rgba(0,0,0,0.6)]"
          : "border-white/12 bg-zinc-950/92 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
      }`}
    >
      {/* Window Titlebar */}
      <div
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => onToggleMaximize(win.id)}
        className={`flex h-9 shrink-0 select-none items-center justify-between border-b px-3 ${
          isFocused
            ? "border-white/10 bg-zinc-900 text-zinc-100"
            : "border-white/5 bg-zinc-900/80 text-zinc-400"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium">
          <span className="text-emerald-400">{icon}</span>
          <span className="truncate">{win.title}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMinimize(win.id)}
            title="Minimize"
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleMaximize(win.id)}
            title={win.maximized ? "Restore" : "Maximize"}
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            {win.maximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onClose(win.id)}
            title="Close"
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-rose-500/80 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Window Content */}
      <div className="relative min-h-0 flex-1 overflow-hidden select-text">
        {children}
      </div>

      {/* Resize handle */}
      {!win.maximized && (
        <div
          onPointerDown={startResize}
          onPointerMove={moveResize}
          onPointerUp={endResize}
          onPointerCancel={endResize}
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
});
