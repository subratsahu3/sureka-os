import { NextRequest, NextResponse } from "next/server";

interface SearchResultItem {
  title: string;
  snippet: string;
  url: string;
  source: string;
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const results: SearchResultItem[] = [];

  try {
    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=6&namespace=0&format=json`;
    const wikiRes = await fetch(wikiUrl, {
      headers: { "User-Agent": "SurekaOS-Browser/1.0" },
      signal: AbortSignal.timeout(4500),
    });
    if (wikiRes.ok) {
      const data = (await wikiRes.json()) as [string, string[], string[], string[]];
      const titles = data[1] ?? [];
      const descs = data[2] ?? [];
      const urls = data[3] ?? [];
      for (let i = 0; i < titles.length; i++) {
        results.push({
          title: titles[i],
          snippet: descs[i] || `Wikipedia article for ${titles[i]}`,
          url: urls[i],
          source: "Wikipedia",
        });
      }
    }
  } catch {
    // Continue gracefully
  }

  try {
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`;
    const ddgRes = await fetch(ddgUrl, {
      headers: { "User-Agent": "SurekaOS-Browser/1.0" },
      signal: AbortSignal.timeout(4500),
    });
    if (ddgRes.ok) {
      const ddg = await ddgRes.json();
      if (ddg.AbstractText && ddg.AbstractURL) {
        results.unshift({
          title: ddg.Heading || q,
          snippet: ddg.AbstractText,
          url: ddg.AbstractURL,
          source: ddg.AbstractSource || "DuckDuckGo Instant",
        });
      }
    }
  } catch {
    // Continue gracefully
  }

  return NextResponse.json({ query: q, results });
}
