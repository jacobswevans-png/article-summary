import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";

const json = (status, data) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "Content-Type"
  }
});

function safeUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error("Enter a valid article URL."); }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP and HTTPS article URLs are supported.");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const blocked = host === "localhost" || host.endsWith(".localhost") || host === "::1" ||
    host === "0.0.0.0" || host === "127.0.0.1" || host.endsWith(".local") ||
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(host) ||
    host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:");
  if (blocked) throw new Error("That address is not available.");
  return url.toString();
}

async function extract(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: "error",
      headers: { "User-Agent": "ArticleSummaryBot/1.0", "Accept": "text/html" }
    });
    if (!response.ok) throw new Error("The article page returned HTTP " + response.status + ".");
    if (!(response.headers.get("content-type") || "").includes("text/html")) throw new Error("The URL did not return an HTML article.");
    const html = await response.text();
    if (html.length > 3000000) throw new Error("The article page is too large.");
    const dom = new JSDOM(html, { url });
    const article = new Readability(dom.window.document).parse();
    if (!article?.textContent?.trim()) throw new Error("Could not extract readable article text. Try pasting the article text instead.");
    return {
      title: article.title || new URL(url).hostname,
      byline: article.byline || "",
      siteName: article.siteName || new URL(url).hostname,
      text: article.textContent.replace(/\s+/g, " ").trim().slice(0, 24000)
    };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req) {
  if (req.method === "OPTIONS") return json(200, { ok: true });
  if (req.method !== "POST") return json(405, { error: "Use POST." });
  try {
    const body = await req.json();
    const mode = ["short", "medium", "detailed"].includes(body.mode) ? body.mode : "medium";
    let article;
    if (typeof body.text === "string" && body.text.trim()) {
      article = {
        title: String(body.title || "Pasted article").slice(0, 200),
        byline: "",
        siteName: "Pasted text",
        text: body.text.trim().slice(0, 24000)
      };
    } else if (typeof body.url === "string") {
      article = await extract(safeUrl(body.url));
    } else {
      return json(400, { error: "Provide an article URL or article text." });
    }
    if (article.text.length < 80) return json(400, { error: "The article text is too short to summarise." });
    if (!process.env.OPENAI_API_KEY) {
      return json(503, { error: "The summarisation service is not configured yet. Add OPENAI_API_KEY to the server environment." });
    }

    const prompt = "Summarise the supplied article faithfully. Do not add facts not present in it. Summary depth: " + mode +
      ". Return valid JSON with keys: summary (string), key_points (array of 3-7 strings), important_facts (array of strings), suggested_headline (string), estimated_reading_minutes (integer). Clearly preserve uncertainty and attribution.";
    const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
    const response = await fetch(base + "/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + process.env.OPENAI_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.SUMMARY_MODEL || "gpt-4.1-mini",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: prompt },
          { role: "user", content: "ARTICLE TITLE: " + article.title + "\nSOURCE: " + (body.url || "Pasted text") + "\nARTICLE TEXT:\n" + article.text }
        ]
      })
    });
    const data = await response.json();
    if (!response.ok) return json(502, { error: data?.error?.message || "The AI provider request failed." });
    let result;
    try {
      result = JSON.parse(data.choices?.[0]?.message?.content || "{}");
    } catch {
      return json(502, { error: "The AI returned an unreadable summary. Please try again." });
    }
    return json(200, {
      article: { title: article.title, byline: article.byline, siteName: article.siteName, url: body.url || null },
      ...result
    });
  } catch (error) {
    return json(400, {
      error: error.name === "AbortError" ? "The article took too long to load." : error.message || "Something went wrong."
    });
  }
}
