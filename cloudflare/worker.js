/* Crosswind's Worker: serves the site and asks Gemma to write the Research page's answers.
     POST /api/answer     { asset, findings: [text], question, before? }  ->  { claims }
     POST /api/translate  { lang: "az" | "ru", texts: [text] }            ->  { texts }
   The page works out every number itself and checks what comes back (gemma.js, brain.js checkAI).
   Gemma runs through the AI binding, so there is no key anywhere. Questions and answers are not logged or stored. */
import { DurableObject } from "cloudflare:workers";
import { ANSWER_RULES, ANSWER_SCHEMA, TRANSLATE_SCHEMA, translateRules } from "./prompt.js";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const PER_MINUTE = 12, // requests from one visitor (an answer in Azerbaijani or Russian takes two)
  PER_DAY = 100;
const MAX_BODY = 40000; // bytes
const DAY = 86400000;

// one of these per visitor's network address: it holds two counts, and clears itself a day later
export class Visitor extends DurableObject {
  async allow() {
    const now = Date.now(),
      day = Math.floor(now / DAY),
      minute = Math.floor(now / 60000);
    let c = (await this.ctx.storage.get("count")) || {};
    if (c.day !== day) c = { day, today: 0 };
    if (c.minute !== minute) Object.assign(c, { minute, thisMinute: 0 });
    if (c.thisMinute >= PER_MINUTE) return "minute";
    if (c.today >= PER_DAY) return "day";
    c.thisMinute++;
    c.today++;
    await this.ctx.storage.put("count", c);
    if (c.today === 1) await this.ctx.storage.setAlarm(now + DAY);
    return "";
  }
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

class Refused extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

const isText = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const areTexts = (v, count, max) => Array.isArray(v) && v.length > 0 && v.length <= count && v.every((t) => isText(t, max));

async function readBody(request) {
  const size = Number(request.headers.get("content-length"));
  if (!size || size > MAX_BODY) throw new Refused(413, "too_long");
  try {
    return (await request.json()) || {};
  } catch {
    throw new Refused(400, "bad_request");
  }
}

async function gemma(env, system, user, schema, maxTokens) {
  let reply;
  try {
    reply = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: "json_schema", json_schema: { name: "reply", schema } },
      temperature: 0.2,
      max_tokens: maxTokens,
    });
  } catch (e) {
    const text = String((e && e.message) || e);
    console.error(JSON.stringify({ event: "ai_failed", message: text.slice(0, 200) }));
    // 4006: the account's free allowance for today is used up
    throw /4006|daily free allocation/i.test(text) ? new Refused(429, "used_up") : new Refused(502, "ai_failed");
  }
  const choice = reply?.choices?.[0];
  if (choice?.finish_reason === "length") throw new Refused(502, "cut_off");
  try {
    return JSON.parse(choice.message.content);
  } catch {
    throw new Refused(502, "bad_reply");
  }
}

async function answer(env, body) {
  const { asset, findings, question, before } = body;
  if (!isText(asset, 200) || !areTexts(findings, 90, 600) || !isText(question, 500)) throw new Refused(400, "bad_request");
  const parts = ["Asset: " + asset, "Findings:\n" + findings.map((t, i) => "F" + (i + 1) + " " + t).join("\n")];
  if (isText(before, 1500)) parts.push("What was said just before (only to understand the question):\n" + before);
  parts.push("Question: " + question);
  const { claims } = await gemma(env, ANSWER_RULES, parts.join("\n\n"), ANSWER_SCHEMA, 900);
  if (!Array.isArray(claims)) throw new Refused(502, "bad_reply");
  return { claims };
}

async function translate(env, body) {
  const { lang, texts } = body;
  if ((lang !== "az" && lang !== "ru") || !areTexts(texts, 10, 700)) throw new Refused(400, "bad_request");
  const out = await gemma(env, translateRules(lang), JSON.stringify({ texts }), TRANSLATE_SCHEMA, 1800);
  if (!areTexts(out.texts, texts.length, 2000) || out.texts.length !== texts.length) throw new Refused(502, "bad_reply");
  return { texts: out.texts };
}

const ROUTES = { "/api/answer": answer, "/api/translate": translate };

export default {
  async fetch(request, env) {
    const url = new URL(request.url),
      route = ROUTES[url.pathname],
      origin = request.headers.get("origin") || "";
    if (!route) return new Response("Not found", { status: 404 });

    // browsers on other websites are turned away; ALLOWED_ORIGINS lists the ones that may call from elsewhere
    const allowed = origin === url.origin || (env.ALLOWED_ORIGINS || "").split(/[\s,]+/).includes(origin);
    if (!origin || !allowed) return Response.json({ error: "wrong_site" }, { status: 403 });
    const headers = { "access-control-allow-origin": origin, vary: "Origin", "cache-control": "no-store" };
    if (request.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: { ...headers, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" },
      });
    if (request.method !== "POST") return Response.json({ error: "bad_request" }, { status: 405, headers });

    try {
      const body = await readBody(request);
      const visitor = env.VISITORS.get(env.VISITORS.idFromName(request.headers.get("cf-connecting-ip") || "unknown"));
      const over = await visitor.allow();
      if (over) throw new Refused(429, over === "day" ? "visitor_day" : "visitor_minute");
      return Response.json(await route(env, body), { headers });
    } catch (e) {
      if (!(e instanceof Refused)) console.error(JSON.stringify({ event: "failed", message: String(e).slice(0, 200) }));
      return Response.json({ error: e instanceof Refused ? e.message : "failed" }, { status: e.status || 500, headers });
    }
  },
};
