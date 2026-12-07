"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpDown,
  Bold,
  Download,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { VFSMap, writeVFSFile } from "@/lib/os/vfs";

interface SheetsAppProps {
  vfs: VFSMap;
  setVfs: React.Dispatch<React.SetStateAction<VFSMap>>;
  initialPath?: string;
}

interface CellData {
  raw: string;
  bold?: boolean;
  align?: "left" | "center" | "right";
  bg?: string;
}

type SheetGrid = Record<string, CellData>;

const COLS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
const ROWS = Array.from({ length: 22 }, (_, i) => i + 1);

const DEFAULT_SHEET: SheetGrid = {
  A1: { raw: "Item", bold: true },
  B1: { raw: "Qty", bold: true, align: "right" },
  C1: { raw: "Unit Price", bold: true, align: "right" },
  D1: { raw: "Total", bold: true, align: "right" },
  A2: { raw: "Cloud VPS" },
  B2: { raw: "2", align: "right" },
  C2: { raw: "12", align: "right" },
  D2: { raw: "=B2*C2", align: "right" },
  A3: { raw: "Domain Name" },
  B3: { raw: "1", align: "right" },
  C3: { raw: "15", align: "right" },
  D3: { raw: "=B3*C3", align: "right" },
  A4: { raw: "AI API Credits" },
  B4: { raw: "3", align: "right" },
  C4: { raw: "10", align: "right" },
  D4: { raw: "=B4*C4", align: "right" },
  A6: { raw: "Grand Total", bold: true },
  D6: { raw: "=SUM(D2:D4)", bold: true, align: "right" },
  A7: { raw: "Average", bold: true },
  D7: { raw: "=ROUND(AVG(D2:D4),2)", align: "right" },
  A8: { raw: "Max Item", bold: true },
  D8: { raw: "=MAX(D2:D4)", align: "right" },
};

function expandRange(startRef: string, endRef: string): string[] {
  const m1 = /^([A-J])(\d+)$/.exec(startRef.toUpperCase());
  const m2 = /^([A-J])(\d+)$/.exec(endRef.toUpperCase());
  if (!m1 || !m2) return [];
  const c1 = COLS.indexOf(m1[1]);
  const c2 = COLS.indexOf(m2[1]);
  const r1 = Number(m1[2]);
  const r2 = Number(m2[2]);
  const refs: string[] = [];
  for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) {
    for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
      refs.push(`${COLS[c]}${r}`);
    }
  }
  return refs;
}

function evaluateCell(
  ref: string,
  grid: SheetGrid,
  visited = new Set<string>()
): string {
  const raw = grid[ref]?.raw ?? "";
  if (!raw.startsWith("=")) return raw;
  if (visited.has(ref)) return "#CYCLE!";
  visited.add(ref);

  let expr = raw.slice(1).trim();

  const numericValues = (rangeStr: string): number[] => {
    const parts = rangeStr.split(",").map((s) => s.trim());
    const nums: number[] = [];
    for (const part of parts) {
      if (part.includes(":")) {
        const [a, b] = part.split(":");
        for (const r of expandRange(a, b)) {
          const val = Number(evaluateCell(r, grid, new Set(visited)));
          if (Number.isFinite(val)) nums.push(val);
        }
      } else {
        const val = Number(
          evaluateCell(part.toUpperCase(), grid, new Set(visited))
        );
        if (Number.isFinite(val)) nums.push(val);
      }
    }
    return nums;
  };

  // Replace aggregate functions
  expr = expr.replace(
    /\b(SUM|AVG|AVERAGE|MIN|MAX|COUNT)\(([^)]+)\)/gi,
    (_, fnName: string, arg: string) => {
      const vals = numericValues(arg);
      const upper = fnName.toUpperCase();
      if (upper === "COUNT") return String(vals.length);
      if (vals.length === 0) return "0";
      if (upper === "SUM") return String(vals.reduce((a, b) => a + b, 0));
      if (upper === "AVG" || upper === "AVERAGE")
        return String(vals.reduce((a, b) => a + b, 0) / vals.length);
      if (upper === "MIN") return String(Math.min(...vals));
      if (upper === "MAX") return String(Math.max(...vals));
      return "0";
    }
  );

  // Replace cell references like A1, D4
  expr = expr.replace(/\b([A-J][1-9]\d?)\b/gi, (_, cellRef: string) => {
    const resolved = evaluateCell(
      cellRef.toUpperCase(),
      grid,
      new Set(visited)
    );
    const num = Number(resolved);
    return Number.isFinite(num) && resolved !== "" ? String(num) : "0";
  });

  // Support ROUND(x, n) and SQRT(x)
  expr = expr.replace(
    /\bROUND\(([^,]+),\s*(\d+)\)/gi,
    (_, inner: string, digits: string) => `Number((${inner}).toFixed(${digits}))`
  );
  expr = expr.replace(/\bSQRT\(([^)]+)\)/gi, (_, inner: string) => `Math.sqrt(${inner})`);

  if (!/^[0-9+\-*/().\sNumbertoFixedMathsqrt,]+$/.test(expr)) return "#ERR";
  try {
    const fn = new Function(`"use strict"; return (${expr});`);
    const out = fn();
    if (typeof out === "number" && Number.isFinite(out)) {
      return String(Number(out.toPrecision(10)));
    }
    return "#ERR";
  } catch {
    return "#ERR";
  }
}

export function SheetsApp({ vfs, setVfs, initialPath }: SheetsAppProps) {
  const initialFile =
    initialPath && initialPath.startsWith("/home/user/Documents/")
      ? initialPath.replace("/home/user/Documents/", "")
      : "budget.csv";
  const [sheetName, setSheetName] = useState(initialFile);
  const [grid, setGrid] = useState<SheetGrid>(() => {
    const saved =
      (initialPath ? vfs[initialPath] : undefined) ??
      vfs["/home/user/Documents/budget.csv"];
    if (saved?.type === "file" && saved.content?.trim()) {
      const parsed: SheetGrid = {};
      saved.content.split("\n").forEach((line, rIdx) => {
        if (rIdx >= ROWS.length) return;
        line.split(",").forEach((val, cIdx) => {
          if (cIdx < COLS.length && val !== "") {
            parsed[`${COLS[cIdx]}${rIdx + 1}`] = { raw: val };
          }
        });
      });
      if (Object.keys(parsed).length > 0) return parsed;
    }
    return DEFAULT_SHEET;
  });

  const [selected, setSelected] = useState("D6");
  const [savedFlag, setSavedFlag] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const computedGrid = useMemo(() => {
    const map: Record<string, string> = {};
    for (const key of Object.keys(grid)) {
      map[key] = evaluateCell(key, grid);
    }
    return map;
  }, [grid]);

  const updateCell = (ref: string, raw: string) => {
    setGrid((prev) => ({
      ...prev,
      [ref]: { ...prev[ref], raw },
    }));
  };

  const updateStyle = (patch: Partial<CellData>) => {
    setGrid((prev) => ({
      ...prev,
      [selected]: { ...(prev[selected] ?? { raw: "" }), ...patch },
    }));
  };

  const sortSelectedColumn = () => {
    const colLetter = selected[0];
    const items: string[] = [];
    for (let r = 2; r <= ROWS.length; r++) {
      const val = grid[`${colLetter}${r}`]?.raw ?? "";
      if (val) items.push(val);
    }
    items.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    setGrid((prev) => {
      const next = { ...prev };
      for (let r = 2; r <= ROWS.length; r++) {
        const ref = `${colLetter}${r}`;
        const val = items[r - 2];
        if (val !== undefined) next[ref] = { ...next[ref], raw: val };
        else delete next[ref];
      }
      return next;
    });
  };

  const toCSV = () => {
    return ROWS.map((r) =>
      COLS.map((c) => (grid[`${c}${r}`]?.raw ?? "").replace(/,/g, ";")).join(",")
    )
      .join("\n")
      .replace(/\n+$/, "");
  };

  const handleSaveToVFS = () => {
    const clean = sheetName.trim().endsWith(".csv")
      ? sheetName.trim()
      : `${sheetName.trim() || "sheet"}.csv`;
    const res = writeVFSFile(vfs, `/home/user/Documents/${clean}`, toCSV());
    if (!res.error) {
      setVfs(res.vfs);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1500);
    }
  };

  const handleDownloadCSV = () => {
    const blob = new Blob([toCSV()], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = sheetName || "sureka-sheet.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    const next: SheetGrid = {};
    content.split(/\r?\n/).forEach((line, rIdx) => {
      if (rIdx >= ROWS.length) return;
      line.split(",").forEach((val, cIdx) => {
        if (cIdx < COLS.length && val.trim() !== "") {
          next[`${COLS[cIdx]}${rIdx + 1}`] = { raw: val.trim() };
        }
      });
    });
    setGrid(next);
    setSheetName(file.name);
    e.target.value = "";
  };

  const selectedCell = grid[selected]?.raw ?? "";

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[#0d1117] text-zinc-100">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-900/80 px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-emerald-400 mr-1">
            Sureka Sheets
          </span>
          <input
            value={sheetName}
            onChange={(e) => setSheetName(e.target.value)}
            className="w-28 rounded border border-white/10 bg-zinc-950 px-2 py-1 font-mono text-xs outline-none"
          />
          <button
            type="button"
            onClick={() => updateStyle({ bold: !grid[selected]?.bold })}
            title="Bold"
            className={`rounded p-1.5 transition ${
              grid[selected]?.bold
                ? "bg-emerald-500/20 text-emerald-300"
                : "hover:bg-white/10"
            }`}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateStyle({ align: "left" })}
            title="Align Left"
            className="rounded p-1.5 hover:bg-white/10"
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateStyle({ align: "center" })}
            title="Align Center"
            className="rounded p-1.5 hover:bg-white/10"
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateStyle({ align: "right" })}
            title="Align Right"
            className="rounded p-1.5 hover:bg-white/10"
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={sortSelectedColumn}
            title="Sort selected column A-Z"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            Sort
          </button>
          <button
            type="button"
            onClick={handleSaveToVFS}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-medium text-white hover:bg-emerald-500"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCSV}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            title="Import CSV"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDownloadCSV}
            title="Export CSV"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          {savedFlag && <span className="text-emerald-400">Saved!</span>}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGrid(DEFAULT_SHEET)}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 hover:bg-white/15"
          >
            <Plus className="h-3.5 w-3.5" />
            Sample
          </button>
          <button
            type="button"
            onClick={() => setGrid({})}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Formula Bar */}
      <div className="flex items-center gap-2 border-b border-white/10 bg-zinc-900/50 px-3 py-1.5 text-xs">
        <span className="w-10 rounded bg-zinc-800 px-2 py-1 text-center font-mono font-semibold text-emerald-400">
          {selected}
        </span>
        <span className="font-mono italic text-zinc-400">fx</span>
        <input
          value={selectedCell}
          onChange={(e) => updateCell(selected, e.target.value)}
          placeholder="Value or formula e.g. =SUM(D2:D4), =ROUND(AVG(D2:D4),2)"
          className="flex-1 rounded bg-black/40 px-2.5 py-1 font-mono text-xs outline-none ring-1 ring-white/10 focus:ring-emerald-500/50"
        />
      </div>

      {/* Grid */}
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-zinc-900 text-zinc-400">
            <tr>
              <th className="w-10 border border-white/10 px-2 py-1 text-center font-mono">
                #
              </th>
              {COLS.map((c) => (
                <th
                  key={c}
                  className="min-w-[92px] border border-white/10 px-2 py-1 text-center font-mono"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r}>
                <td className="border border-white/10 bg-zinc-900/70 px-2 py-1 text-center font-mono text-zinc-500">
                  {r}
                </td>
                {COLS.map((c) => {
                  const ref = `${c}${r}`;
                  const isSel = selected === ref;
                  const cell = grid[ref];
                  const display = isSel
                    ? cell?.raw ?? ""
                    : computedGrid[ref] ?? "";
                  const alignClass =
                    cell?.align === "center"
                      ? "text-center"
                      : cell?.align === "right" ||
                          (!cell?.align &&
                            !isSel &&
                            display !== "" &&
                            !Number.isNaN(Number(display)))
                        ? "text-right font-mono"
                        : "text-left";
                  return (
                    <td
                      key={ref}
                      onClick={() => setSelected(ref)}
                      className={`border p-0 ${
                        isSel
                          ? "border-emerald-400 bg-emerald-500/10"
                          : "border-white/10"
                      }`}
                    >
                      <input
                        value={display}
                        onFocus={() => setSelected(ref)}
                        onChange={(e) => updateCell(ref, e.target.value)}
                        className={`w-full bg-transparent px-2 py-1 outline-none ${
                          cell?.bold ? "font-semibold text-white" : "text-zinc-200"
                        } ${alignClass}`}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
