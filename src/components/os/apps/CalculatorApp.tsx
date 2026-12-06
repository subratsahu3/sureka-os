"use client";

import React, { useState } from "react";

const BASIC_BUTTONS = [
  "C", "(", ")", "/",
  "7", "8", "9", "*",
  "4", "5", "6", "-",
  "1", "2", "3", "+",
  "0", ".", "DEL", "=",
];

const SCI_BUTTONS = ["sin(", "cos(", "tan(", "sqrt(", "log(", "pi", "e", "^"];

function safeEvaluate(expr: string): string {
  const transformed = expr
    .replace(/\bpi\b/gi, String(Math.PI))
    .replace(/\be\b/gi, String(Math.E))
    .replace(/\bsin\(/gi, "Math.sin(")
    .replace(/\bcos\(/gi, "Math.cos(")
    .replace(/\btan\(/gi, "Math.tan(")
    .replace(/\bsqrt\(/gi, "Math.sqrt(")
    .replace(/\blog\(/gi, "Math.log10(")
    .replace(/\^/g, "**");

  if (
    !/^[0-9+\-*/().\sMathsincoqrtlgEPI,]+$/.test(transformed)
  ) {
    return "Err";
  }
  try {
    const fn = new Function(`"use strict"; return (${transformed});`);
    const result = fn();
    if (typeof result !== "number" || !Number.isFinite(result)) return "Err";
    return String(Number(result.toPrecision(12)));
  } catch {
    return "Err";
  }
}

export function CalculatorApp() {
  const [expr, setExpr] = useState("");
  const [display, setDisplay] = useState("0");
  const [sciMode, setSciMode] = useState(true);
  const [history, setHistory] = useState<Array<{ expr: string; result: string }>>([]);

  const press = (btn: string) => {
    if (btn === "C") {
      setExpr("");
      setDisplay("0");
      return;
    }
    if (btn === "DEL") {
      const next = expr.slice(0, -1);
      setExpr(next);
      setDisplay(next || "0");
      return;
    }
    if (btn === "=") {
      if (!expr) return;
      const result = safeEvaluate(expr);
      setDisplay(result);
      if (result !== "Err") {
        setHistory((prev) => [{ expr, result }, ...prev.slice(0, 7)]);
      }
      setExpr(result === "Err" ? "" : result);
      return;
    }
    const next = expr + btn;
    setExpr(next);
    setDisplay(next);
  };

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        if (/^[0-9+\-*/().^]$/.test(e.key)) {
          press(e.key);
        } else if (e.key === "Enter" || e.key === "=") {
          e.preventDefault();
          press("=");
        } else if (e.key === "Backspace") {
          press("DEL");
        } else if (e.key === "Escape") {
          press("C");
        }
      }}
      className="flex h-full min-h-0 w-full flex-col bg-zinc-950 p-3 text-zinc-100 outline-none"
    >
      <div className="mb-2 flex items-center justify-between text-[11px]">
        <span className="font-semibold text-emerald-400">Sureka Calc</span>
        <button
          type="button"
          onClick={() => setSciMode((s) => !s)}
          className="rounded bg-white/10 px-2 py-0.5 text-zinc-300 hover:bg-white/15"
        >
          {sciMode ? "Basic" : "Scientific"}
        </button>
      </div>

      <div className="mb-2.5 rounded-xl border border-white/10 bg-zinc-900 p-3 text-right">
        <div className="h-4 truncate font-mono text-xs text-zinc-500">
          {expr || " "}
        </div>
        <div className="mt-1 truncate font-mono text-2xl font-semibold">
          {display}
        </div>
      </div>

      {sciMode && (
        <div className="mb-2 grid grid-cols-4 gap-1.5">
          {SCI_BUTTONS.map((btn) => (
            <button
              key={btn}
              type="button"
              onClick={() => press(btn)}
              className="rounded-lg bg-zinc-900 py-1.5 font-mono text-xs text-sky-300 hover:bg-zinc-800"
            >
              {btn.replace("(", "")}
            </button>
          ))}
        </div>
      )}

      <div className="grid flex-1 grid-cols-4 gap-1.5">
        {BASIC_BUTTONS.map((btn) => {
          const isEquals = btn === "=";
          const isOp = ["/", "*", "-", "+", "(", ")"].includes(btn);
          const isClear = btn === "C" || btn === "DEL";
          return (
            <button
              key={btn}
              type="button"
              onClick={() => press(btn)}
              className={`rounded-xl font-mono text-sm font-medium transition active:scale-95 ${
                isEquals
                  ? "bg-emerald-600 text-white hover:bg-emerald-500"
                  : isOp
                    ? "bg-zinc-800 text-emerald-300 hover:bg-zinc-700"
                    : isClear
                      ? "bg-zinc-800/80 text-rose-300 hover:bg-zinc-700"
                      : "bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
              }`}
            >
              {btn}
            </button>
          );
        })}
      </div>

      {history.length > 0 && (
        <div className="mt-2 max-h-16 overflow-y-auto border-t border-white/10 pt-1.5 font-mono text-[11px] text-zinc-400">
          {history.map((h, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setExpr(h.result);
                setDisplay(h.result);
              }}
              className="flex w-full justify-between rounded px-1 py-0.5 hover:bg-white/5"
            >
              <span className="truncate">{h.expr}</span>
              <span className="text-emerald-400">= {h.result}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
