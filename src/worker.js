const RAW_BASE = "https://raw.githubusercontent.com/magiafacil41-coder/minibio/main/public";
const OVERLAY_VERSION = 13;

const ASSET_ROUTES = {
  "/": { file: "index.html", type: "text/html; charset=utf-8" },
  "/index.html": { file: "index.html", type: "text/html; charset=utf-8" },
  "/koorzha": { file: "bio.html", type: "text/html; charset=utf-8" },
  "/koorzha/": { file: "bio.html", type: "text/html; charset=utf-8" },
  "/bio.html": { file: "bio.html", type: "text/html; charset=utf-8" },
  "/bio.css": { file: "bio.css", type: "text/css; charset=utf-8" },
  "/editor.css": { file: "editor.css", type: "text/css; charset=utf-8" },
  "/renderer.js": { file: "renderer.js", type: "application/javascript; charset=utf-8" },
  "/editor.js": { file: "editor.js", type: "application/javascript; charset=utf-8" },
  "/analytics": { file: "analytics.html", type: "text/html; charset=utf-8" },
  "/analytics/": { file: "analytics.html", type: "text/html; charset=utf-8" },
  "/style.css": { file: "style.css", type: "text/css; charset=utf-8" },
  "/analytics.js": { file: "analytics.js", type: "application/javascript; charset=utf-8" },
  "/stream": { file: "stream.html", type: "text/html; charset=utf-8" },
  "/stream/": { file: "stream.html", type: "text/html; charset=utf-8" },
  "/stream-login": { file: "pin-login.html", type: "text/html; charset=utf-8" },
  "/pin-login": { file: "pin-login.html", type: "text/html; charset=utf-8" },
  "/stream.css": { file: "stream.css", type: "text/css; charset=utf-8" },
  "/stream.js": { file: "stream.js", type: "application/javascript; charset=utf-8" },
  "/overlay/all": { file: "overlay.html", type: "text/html; charset=utf-8" },
  "/overlay/alerts": { file: "overlay.html", type: "text/html; charset=utf-8" },
  "/overlay/goal": { file: "overlay.html", type: "text/html; charset=utf-8" },
  "/overlay/counter": { file: "overlay.html", type: "text/html; charset=utf-8" },
  "/overlay/wheel": { file: "overlay.html", type: "text/html; charset=utf-8" },
  "/overlay/poll": { file: "overlay.html", type: "text/html; charset=utf-8" },
};

const ALLOWED_EVENTS = new Set(["page_view", "link_click", "reaction"]);
const ALLOWED_GRIDS = new Set(["bento", "list", "grid2", "grid3", "widget", ""]);
const ALLOWED_BLOCK_TYPES = new Set([
  "header", "links", "images", "followers", "divider", "text",
  "poll", "wheel", "qa", "newsletter", "countdown", "reaction",
]);
const ALLOWED_ANIMS = new Set(["pop", "bounce", "shake", "confetti"]);
const ALLOWED_STYLES = new Set(["neon", "glass", "cyber", "minimal", "gaming", "gold"]);
const ALLOWED_POLL_STYLES = new Set(["bars", "versus", "pills", "minimal"]);
const ALLOWED_PRESET_SOUNDS = new Set([
  "preset:chime", "preset:coin", "preset:victory", "preset:laser", "preset:pop", "preset:horn", "preset:none",
]);

const BASE_LAYOUT_ELEMENTS = {
  alerts: { x: 50, y: 18, scale: 1, visible: true, label: "📢 Alerta Rápida" },
  goal: { x: 50, y: 86, scale: 1, visible: true, label: "🎯 Meta" },
  counter: { x: 80, y: 12, scale: 1, visible: true, label: "🔢 Contador" },
  wheel: { x: 50, y: 50, scale: 1, visible: true, label: "🎡 Ruleta" },
  poll: { x: 50, y: 68, scale: 1, visible: true, label: "📊 Encuesta" },
};

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: JSON_HEADERS });
const cleanStr = (v, m = 120) => (typeof v === "string" ? v.trim().slice(0, m) : "");

function securePickRandom(arr) {
  if (!Array.isArray(arr) || !arr.length) return "";
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return arr[buf[0] % arr.length];
}

const safeMediaUrl = (v) => {
  const s = cleanStr(v, 500);
  if (ALLOWED_PRESET_SOUNDS.has(s)) return s;
  return /^https?:\/\//i.test(s) ? s : "";
};

async function resolveSoundUrl(rawUrl) {
  const url = safeMediaUrl(rawUrl);
  if (!url || url.startsWith("preset:")) return url;
  try {
    const u = new URL(url);
    if (u.hostname.includes("myinstants.com") && !u.pathname.toLowerCase().endsWith(".mp3")) {
      const res = await fetch(url, {
        headers: { "user-agent": "Mozilla/5.0 (compatible; MiniBioStudio/1.0)" },
      });
      if (res.ok) {
        const html = await res.text();
        const og = html.match(/property=["']og:audio["']\s+content=["'](https?:\/\/[^"']+\.mp3)["']/i)
          || html.match(/content=["'](https?:\/\/[^"']+\.mp3)["']\s+property=["']og:audio["']/i);
        if (og && og[1]) return og[1];
        const pre = html.match(/preloadAudioUrl\s*=\s*['"](\/media\/sounds\/[^'"]+\.mp3)['"]/i)
          || html.match(/data-url=["'](\/media\/sounds\/[^"']+\.mp3)["']/i);
        if (pre && pre[1]) return `https://www.myinstants.com${pre[1]}`;
      }
    }
  } catch {}
  return url;
}

function detectDevice(ua = "") {
  const s = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(s)) return "Tablet";
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/.test(s)) return "Mobile";
  return "Desktop";
}

function normalizeReferrer(raw, utm) {
  const ref = cleanStr(utm || raw || "", 120).toLowerCase();
  if (!ref) return "Directo";
  try {
    if (ref.startsWith("http://") || ref.startsWith("https://")) {
      const h = new URL(ref).hostname.replace(/^www\./, "");
      if (h.includes("instagram") || h === "l.instagram.com") return "Instagram";
      if (h.includes("tiktok")) return "TikTok";
      if (h.includes("youtube") || h === "youtu.be") return "YouTube";
      if (h.includes("twitter") || h === "x.com" || h === "t.co") return "X / Twitter";
      if (h.includes("twitch")) return "Twitch";
      if (h.includes("google")) return "Google";
      if (h.includes("koorzha.workers.dev")) return "Directo";
      return h.slice(0, 40);
    }
  } catch {}
  return ({ ig: "Instagram", instagram: "Instagram", tt: "TikTok", tiktok: "TikTok", yt: "YouTube", youtube: "YouTube", x: "X / Twitter", twitter: "X / Twitter", twitch: "Twitch", fb: "Facebook", discord: "Discord", telegram: "Telegram" })[ref] || ref.slice(0, 40);
}

async function readSafeJson(req, max = 65536) {
  const len = Number(req.headers.get("content-length") || "0");
  if (len > max) return { error: "Payload too large", status: 413 };
  const text = await req.text();
  if (text.length > max) return { error: "Payload too large", status: 413 };
  try { return { data: text ? JSON.parse(text) : {} }; } catch { return { error: "Invalid JSON", status: 400 }; }
}

function getSinceIso(r) {
  const n = Date.now();
  if (r === "1d") return new Date(n - 86400000).toISOString();
  if (r === "7d") return new Date(n - 7 * 86400000).toISOString();
  if (r === "30d") return new Date(n - 30 * 86400000).toISOString();
  return null;
}

const metaFrom = (req) => ({
  device: detectDevice(req.headers.get("user-agent") || ""),
  country: cleanStr(req.cf?.country || "XX", 8).toUpperCase() || "XX",
});

function getCookieValue(req, name) {
  const cookie = req.headers.get("cookie") || "";
  for (const part of cookie.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function timingSafeEq(provided, expected) {
  if (!provided || !expected || provided.length !== expected.length) return false;
  const enc = new TextEncoder(), a = enc.encode(provided), b = enc.encode(expected);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function verifyStreamKey(req, env) {
  const expected = String(env.STREAM_KEY || "");
  if (!expected) return false;
  const provided = cleanStr(
    req.headers.get("x-stream-key") ||
      new URL(req.url).searchParams.get("key") ||
      getCookieValue(req, "mb_stream_key") ||
      "",
    128
  );
  return timingSafeEq(provided, expected);
}

async function computeAdminToken(env) {
  const pin = String(env.ADMIN_PIN || "");
  if (!pin) return "";
  const secretMaterial = `${pin}:${String(env.STREAM_KEY || "mb")}:minibio-v1`;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secretMaterial),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("admin-session"));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyAdminAccess(req, env) {
  const expectedToken = await computeAdminToken(env);
  if (!expectedToken) return false;
  const cookieToken = cleanStr(getCookieValue(req, "mb_admin_session"), 128);
  return timingSafeEq(cookieToken, expectedToken);
}

async function verifyStreamOrAdmin(req, env) {
  if (await verifyAdminAccess(req, env)) return true;
  return await verifyStreamKey(req, env);
}

async function handleAuthApi(path, req, env) {
  if (path === "/api/auth/logout" && req.method === "POST") {
    const headers = new Headers(JSON_HEADERS);
    headers.append("set-cookie", "mb_admin_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
    headers.append("set-cookie", "mb_stream_key=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }

  if (path === "/api/auth/login" && req.method === "POST") {
    const p = await readSafeJson(req, 1024);
    if (p.error) return json({ ok: false, error: p.error }, p.status);
    const providedPin = cleanStr(String(p.data?.pin || ""), 16).replace(/\D/g, "");
    const expectedPin = String(env.ADMIN_PIN || "");
    if (!expectedPin) return json({ ok: false, error: "PIN not configured" }, 500);

    const ip = cleanStr(req.headers.get("cf-connecting-ip") || "global", 64) || "global";
    const nowSec = Math.floor(Date.now() / 1000);
    const WINDOW_SEC = 900; // 15 minutes
    const MAX_FAILS = 5;

    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS auth_attempts (ip TEXT PRIMARY KEY, fails INTEGER NOT NULL DEFAULT 0, window_start INTEGER NOT NULL DEFAULT 0)"
    ).run();
    const row = await env.DB.prepare("SELECT fails, window_start FROM auth_attempts WHERE ip = ?").bind(ip).first();
    const inWindow = row && nowSec - Number(row.window_start || 0) < WINDOW_SEC;
    const curFails = inWindow ? Number(row.fails || 0) : 0;

    if (curFails >= MAX_FAILS) {
      return json({ ok: false, error: "Bloqueado temporalmente. Espera 15 minutos." }, 429);
    }

    if (!timingSafeEq(providedPin, expectedPin)) {
      const nextFails = curFails + 1;
      const winStart = inWindow ? Number(row.window_start) : nowSec;
      await env.DB.prepare(
        "INSERT OR REPLACE INTO auth_attempts (ip, fails, window_start) VALUES (?, ?, ?)"
      )
        .bind(ip, nextFails, winStart)
        .run();
      return json(
        {
          ok: false,
          error: "Código incorrecto",
          remaining: Math.max(0, MAX_FAILS - nextFails),
        },
        401
      );
    }

    await env.DB.prepare("DELETE FROM auth_attempts WHERE ip = ?").bind(ip).run();
    const token = await computeAdminToken(env);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        ...JSON_HEADERS,
        "set-cookie": `mb_admin_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`,
      },
    });
  }

  return json({ ok: false, error: "Not found" }, 404);
}

async function getStreamActions(env) {
  const res = await env.DB.prepare("SELECT * FROM stream_actions ORDER BY created_at ASC").all();
  return (res.results || []).map((a) => ({
    id: a.id,
    name: a.name,
    screen: a.screen || "Screen 1",
    duration: Math.max(1, Math.min(60, Number(a.duration || 6))),
    points_delta: Number(a.points_delta || 0),
    counter_delta: Number(a.counter_delta || 0),
    anim: ALLOWED_ANIMS.has(a.anim) ? a.anim : "pop",
    style: ALLOWED_STYLES.has(a.style) ? a.style : "neon",
    image_url: a.image_url || "",
    sound_url: a.sound_url || "",
    video_url: a.video_url || "",
    webhook_url: a.webhook_url || "",
    alert_title: a.alert_title || "",
    alert_msg: a.alert_msg || "",
    spin_wheel: Number(a.spin_wheel) ? 1 : 0,
    enabled: Number(a.enabled) ? 1 : 0,
  }));
}

function normalizeUnifiedLayout(rawLayout, actions) {
  const res = typeof rawLayout?.res === "string" ? rawLayout.res : "1080x1920";
  const incoming = (rawLayout && typeof rawLayout.elements === "object" && rawLayout.elements) || {};
  const elements = {};

  for (const [k, def] of Object.entries(BASE_LAYOUT_ELEMENTS)) {
    const src = incoming[k] || {};
    elements[k] = {
      x: Math.max(5, Math.min(95, Number(src.x ?? def.x))),
      y: Math.max(5, Math.min(95, Number(src.y ?? def.y))),
      scale: Math.max(0.4, Math.min(2.2, Number(src.scale ?? def.scale))),
      visible: src.visible !== false,
      label: def.label,
    };
  }

  actions.forEach((a, idx) => {
    const src = incoming[a.id] || {};
    const defaultY = Math.min(82, 30 + (idx % 5) * 11);
    const defaultX = idx >= 5 ? 72 : 50;
    elements[a.id] = {
      x: Math.max(5, Math.min(95, Number(src.x ?? defaultX))),
      y: Math.max(5, Math.min(95, Number(src.y ?? defaultY))),
      scale: Math.max(0.4, Math.min(2.2, Number(src.scale ?? 1))),
      visible: src.visible !== false,
      label: `⚡ ${a.name}`,
    };
  });

  return { res, elements };
}

async function getStreamStateRow(env, preloadedActions) {
  await env.DB.prepare("INSERT OR IGNORE INTO stream_state (id) VALUES ('main')").run();
  const [row, actions] = await Promise.all([
    env.DB.prepare("SELECT * FROM stream_state WHERE id = 'main'").first(),
    preloadedActions ? Promise.resolve(preloadedActions) : getStreamActions(env),
  ]);
  let prizes = ["Saludo", "VIP", "Reto", "Cofre", "Gira otra vez"];
  let rawLayout = {};
  let livePoll = {
    active: false,
    question: "¿Qué jugamos hoy?",
    style: "bars",
    sound_url: "preset:chime",
    launch_id: 0,
    options: [
      { cmd: "!1", label: "Minecraft", votes: 0 },
      { cmd: "!2", label: "Roblox", votes: 0 },
    ],
  };
  try { prizes = JSON.parse(row?.wheel_prizes_json || "[]"); } catch {}
  try { rawLayout = JSON.parse(row?.layout_json || "{}"); } catch {}
  try {
    const parsedPoll = JSON.parse(row?.live_poll_json || "{}");
    if (parsedPoll && Array.isArray(parsedPoll.options) && parsedPoll.options.length) {
      livePoll = {
        active: Boolean(parsedPoll.active),
        question: cleanStr(parsedPoll.question || "¿Qué jugamos hoy?", 80),
        style: ALLOWED_POLL_STYLES.has(parsedPoll.style) ? parsedPoll.style : "bars",
        sound_url: safeMediaUrl(parsedPoll.sound_url) || "preset:chime",
        launch_id: Math.max(0, Math.round(Number(parsedPoll.launch_id || 0))),
        options: parsedPoll.options.slice(0, 6).map((o, i) => ({
          cmd: cleanStr(o.cmd || `!${i + 1}`, 16),
          label: cleanStr(o.label || `Opción ${i + 1}`, 40),
          votes: Math.max(0, Math.round(Number(o.votes || 0))),
        })),
      };
    }
  } catch {}
  if (!Array.isArray(prizes) || !prizes.length) prizes = ["Saludo", "VIP", "Reto"];
  const layout = normalizeUnifiedLayout(rawLayout, actions);

  return {
    overlay_version: OVERLAY_VERSION,
    goal_title: row?.goal_title || "Meta de seguidores",
    goal_current: Number(row?.goal_current || 0),
    goal_target: Math.max(1, Number(row?.goal_target || 100)),
    counter_title: row?.counter_title || "Victorias",
    counter_value: Number(row?.counter_value || 0),
    wheel_prizes: prizes,
    wheel_spin_id: Number(row?.wheel_spin_id || 0),
    wheel_last_prize: row?.wheel_last_prize || "",
    layout,
    live_poll: livePoll,
    last_overlay_at: row?.last_overlay_at || "",
    last_webhook_at: row?.last_webhook_at || "",
    server_now: new Date().toISOString(),
  };
}

async function getStreamEvents(env) {
  const res = await env.DB.prepare("SELECT * FROM stream_events ORDER BY created_at ASC").all();
  return (res.results || []).map((e) => {
    let actionIds = [];
    try { actionIds = JSON.parse(e.action_ids_json || "[]"); } catch {}
    return {
      id: e.id,
      active: Number(e.active) ? 1 : 0,
      target_user: e.target_user || "Any",
      trigger_type: e.trigger_type,
      trigger_label: e.trigger_label || e.trigger_type,
      action_ids: Array.isArray(actionIds) ? actionIds : [],
    };
  });
}

async function executeAction(action, env, ctx = {}) {
  if (!action || !action.enabled) return null;
  const user = cleanStr(ctx.user || "Alguien", 40) || "Alguien";
  const gift = cleanStr(ctx.gift || "", 40);
  const hasMedia = Boolean(action.video_url || action.image_url);
  const titleRaw = action.alert_title || (hasMedia ? "" : `⚡ ${action.name}`);
  const msgRaw = action.alert_msg || "";
  const title = titleRaw.replaceAll("{user}", user).replaceAll("{gift}", gift);
  const message = msgRaw.replaceAll("{user}", user).replaceAll("{gift}", gift);

  const payload = {
    action_id: action.id,
    action_name: action.name,
    screen: action.screen || "Screen 1",
    duration: Math.max(1, Math.min(60, Number(action.duration || 6))),
    anim: ALLOWED_ANIMS.has(action.anim) ? action.anim : "pop",
    style: ALLOWED_STYLES.has(action.style) ? action.style : "neon",
    image_url: safeMediaUrl(action.image_url),
    sound_url: safeMediaUrl(action.sound_url),
    video_url: safeMediaUrl(action.video_url),
    title,
    message,
    spin_wheel: Number(action.spin_wheel) ? 1 : 0,
  };

  const stmts = [
    env.DB.prepare("INSERT INTO stream_alerts (type, title, message, shown, payload_json) VALUES ('action', ?, ?, 0, ?)").bind(
      title,
      message,
      JSON.stringify(payload)
    ),
  ];

  const gd = Math.round(Number(action.points_delta || 0));
  const cd = Math.round(Number(action.counter_delta || 0));
  if (gd !== 0 || cd !== 0) {
    stmts.push(
      env.DB.prepare("UPDATE stream_state SET goal_current = MAX(0, goal_current + ?), counter_value = counter_value + ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(gd, cd)
    );
  }

  let wheelWinner = "";
  if (Number(action.spin_wheel) === 1) {
    const cur = await getStreamStateRow(env);
    const prizes = cur.wheel_prizes || ["Saludo", "VIP", "Reto"];
    wheelWinner = prizes[Math.floor(Math.random() * prizes.length)];
    stmts.push(
      env.DB.prepare("UPDATE stream_state SET wheel_spin_id = wheel_spin_id + 1, wheel_last_prize = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(wheelWinner)
    );
  }

  await env.DB.batch(stmts);
  return { payload, wheel_winner: wheelWinner };
}

async function ensureStreamExtraTables(env) {
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS stream_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS stream_chat_users (username TEXT PRIMARY KEY, authorized INTEGER NOT NULL DEFAULT 0, last_seen TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')))"
    ),
  ]);
}

async function getAutoQaEnabled(env) {
  await ensureStreamExtraTables(env);
  const row = await env.DB.prepare("SELECT value FROM stream_settings WHERE key = 'auto_qa_on_screen'").first();
  return row?.value === "1";
}

async function getStreamChatUsers(env) {
  await ensureStreamExtraTables(env);
  const res = await env.DB.prepare(
    "SELECT username, authorized, last_seen FROM stream_chat_users ORDER BY authorized DESC, last_seen DESC LIMIT 80"
  ).all();
  return (res.results || []).map((r) => ({
    username: r.username,
    authorized: Number(r.authorized) === 1,
    last_seen: r.last_seen || "",
  }));
}

async function moderateAnonymousMessage(msg, env) {
  const low = msg.toLowerCase();
  // 1. Block URLs, domains, links, or obvious spam
  if (/https?:\/\/|www\.|\.(com|net|org|io|gg|tv|xyz|me|ly|ru|tk)\b/i.test(low)) {
    return false;
  }
  // 2. Fast keyword guard for severe slurs/obscenity
  if (/\b(puta|puto|verga|pene|vagina|porno|xxx|nazi|suicid|mátate|matate|cog[eé]r|follar)\b/i.test(low)) {
    return false;
  }
  // 3. Workers AI moderation check
  if (env.AI && typeof env.AI.run === "function") {
    try {
      const out = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
        messages: [
          {
            role: "system",
            content:
              'Eres moderador de un stream familiar de Roblox en TikTok. Responde SOLO JSON {"safe":true} o {"safe":false}. Marca safe:false si el mensaje contiene groserías, obscenidades, contenido sexual, odio, acoso, enlaces, promoción o spam.',
          },
          { role: "user", content: msg },
        ],
        temperature: 0,
        max_tokens: 30,
      });
      const raw = typeof out === "string" ? out : String(out?.response || "");
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const parsed = JSON.parse(m[0]);
        if (typeof parsed.safe === "boolean") return parsed.safe;
      }
    } catch {}
  }
  return true;
}

async function handleStreamApi(path, req, env) {
  if (path === "/api/stream/login" && req.method === "POST") {
    const p = await readSafeJson(req, 1024); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const provided = cleanStr(p.data?.key || "", 128);
    if (!timingSafeEq(provided, String(env.STREAM_KEY || ""))) return json({ ok: false, error: "Invalid key" }, 401);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...JSON_HEADERS, "set-cookie": `mb_stream_key=${encodeURIComponent(provided)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800` },
    });
  }
  if (path === "/api/stream/logout" && req.method === "POST") {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...JSON_HEADERS, "set-cookie": "mb_stream_key=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" },
    });
  }

  if (!(await verifyStreamOrAdmin(req, env))) return json({ ok: false, error: "Unauthorized" }, 401);

  if (path === "/api/stream/state" && req.method === "GET") {
    const [actions, events, autoQa, chatUsers] = await Promise.all([
      getStreamActions(env),
      getStreamEvents(env),
      getAutoQaEnabled(env),
      getStreamChatUsers(env),
    ]);
    const state = await getStreamStateRow(env, actions);
    return json({ ok: true, state, actions, events, auto_qa: autoQa, chat_users: chatUsers, stream_key: String(env.STREAM_KEY || "") });
  }

  if (path === "/api/stream/auto-qa" && req.method === "POST") {
    const p = await readSafeJson(req, 1024); if (p.error) return json({ ok: false, error: p.error }, p.status);
    await ensureStreamExtraTables(env);
    const enabled = Boolean(p.data?.enabled);
    await env.DB.prepare("INSERT OR REPLACE INTO stream_settings (key, value) VALUES ('auto_qa_on_screen', ?)")
      .bind(enabled ? "1" : "0")
      .run();
    return json({ ok: true, auto_qa: enabled });
  }

  if (path === "/api/stream/chat-users/toggle" && req.method === "POST") {
    const p = await readSafeJson(req, 1024); if (p.error) return json({ ok: false, error: p.error }, p.status);
    await ensureStreamExtraTables(env);
    const username = cleanStr(p.data?.username || "", 40);
    if (!username) return json({ ok: false, error: "username required" }, 400);
    const auth = p.data?.authorized ? 1 : 0;
    await env.DB.prepare(
      "INSERT INTO stream_chat_users (username, authorized, last_seen) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%SZ','now')) ON CONFLICT(username) DO UPDATE SET authorized = excluded.authorized"
    ).bind(username, auth).run();
    return json({ ok: true, chat_users: await getStreamChatUsers(env) });
  }

  if (path === "/api/stream/resolve-audio" && req.method === "POST") {
    const p = await readSafeJson(req, 2048); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const resolved = await resolveSoundUrl(p.data?.url || "");
    return json({ ok: true, resolved });
  }

  if (path === "/api/stream/poll" && req.method === "GET") {
    const mode = new URL(req.url).searchParams.get("mode") || "all";
    await env.DB.prepare("UPDATE stream_state SET last_overlay_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").run();
    const state = await getStreamStateRow(env);
    let alert = null;
    let alerts = [];
    if (mode === "alerts" || mode === "all") {
      const pending = await env.DB.prepare("SELECT id, title, message, payload_json FROM stream_alerts WHERE shown = 0 ORDER BY id ASC LIMIT 6").all();
      const rows = pending.results || [];
      if (rows.length) {
        alerts = rows.map((r) => {
          let payload = {};
          try { payload = JSON.parse(r.payload_json || "{}"); } catch {}
          return { id: r.id, title: r.title, message: r.message, payload };
        });
        alert = alerts[0];
        const markStmts = rows.map((r) => env.DB.prepare("UPDATE stream_alerts SET shown = 1 WHERE id = ?").bind(r.id));
        await env.DB.batch(markStmts);
      }
    }
    return json({ ok: true, overlay_version: OVERLAY_VERSION, state, alert, alerts });
  }

  if (path === "/api/stream/poll-config" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const d = p.data || {};
    const curState = await getStreamStateRow(env);
    const prevPoll = curState.live_poll || {};
    const rawOpts = Array.isArray(d.options) ? d.options.slice(0, 6) : [];
    const options = rawOpts.map((o, i) => ({
      cmd: cleanStr(o.cmd || `!${i + 1}`, 16) || `!${i + 1}`,
      label: cleanStr(o.label || `Opción ${i + 1}`, 40),
      votes: Math.max(0, Math.round(Number(o.votes || 0))),
    })).filter((o) => o.label);
    const nextActive = Boolean(d.active);
    const nextQuestion = cleanStr(d.question || "¿Qué jugamos hoy?", 80);
    const resolvedSound = (await resolveSoundUrl(d.sound_url || prevPoll.sound_url || "preset:chime")) || "preset:chime";
    let launchId = 0;
    if (nextActive) {
      if (!prevPoll.active || d.bump_launch || nextQuestion !== prevPoll.question || !prevPoll.launch_id) {
        launchId = Date.now();
      } else {
        launchId = Number(prevPoll.launch_id);
      }
    }
    const poll = {
      active: nextActive,
      question: nextQuestion,
      style: ALLOWED_POLL_STYLES.has(d.style) ? d.style : "bars",
      sound_url: resolvedSound,
      launch_id: launchId,
      options: options.length ? options : [{ cmd: "!1", label: "Opción 1", votes: 0 }, { cmd: "!2", label: "Opción 2", votes: 0 }],
    };
    await env.DB.prepare("UPDATE stream_state SET live_poll_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(JSON.stringify(poll)).run();
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  if (path === "/api/stream/ai-command" && req.method === "POST") {
    return await handleVoiceAiCommand(req, env);
  }

  if (path === "/api/stream/ai-voice" && req.method === "POST") {
    return await handleVoiceAudioAiCommand(req, env);
  }

  if (path === "/api/stream/chat" && req.method === "POST") {
    const p = await readSafeJson(req, 2048); if (p.error) return json({ ok: false, error: p.error }, p.status);
    await env.DB.prepare("UPDATE stream_state SET last_webhook_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").run();
    const rawUser = cleanStr(p.data?.user || "", 40);
    const rawText = cleanStr(p.data?.text || "", 200);
    const text = rawText.toLowerCase();

    if (rawUser && rawUser !== "TikFinityBridge" && rawUser !== "TestViewer" && rawUser !== "ChatSim") {
      await ensureStreamExtraTables(env);
      await env.DB.prepare(
        "INSERT INTO stream_chat_users (username, authorized, last_seen) VALUES (?, 0, strftime('%Y-%m-%dT%H:%M:%SZ','now')) ON CONFLICT(username) DO UPDATE SET last_seen = excluded.last_seen"
      ).bind(rawUser).run();

      if (text.startsWith("!encuesta ") || text.startsWith("!poll ")) {
        const uRow = await env.DB.prepare("SELECT authorized FROM stream_chat_users WHERE username = ?").bind(rawUser).first();
        if (uRow && Number(uRow.authorized) === 1) {
          const cmdBody = rawText.replace(/^!(encuesta|poll)\s+/i, "").trim();
          if (cmdBody) {
            const curState = await getStreamStateRow(env);
            let q = "";
            let optLabels = [];
            let style = "bars";
            if (cmdBody.includes("|")) {
              const parts = cmdBody.split("|").map((s) => s.trim()).filter(Boolean);
              q = cleanStr(parts[0] || "¿Qué opinan?", 80);
              optLabels = parts.length >= 2 ? parts.slice(1, 7) : ["Sí", "No"];
              style = optLabels.length === 2 ? "versus" : "bars";
            } else {
              const actions = await getStreamActions(env);
              const aiPlan = (await parseVoiceWithWorkersAi(`encuesta: ${cmdBody}`, env, actions)) || fallbackParseVoiceCommand(`encuesta: ${cmdBody}`, actions);
              q = cleanStr(aiPlan.question || cmdBody, 80);
              const rawOpts = Array.isArray(aiPlan.options) ? aiPlan.options.map((x) => cleanStr(String(x || ""), 36)).filter(Boolean).slice(0, 6) : [];
              optLabels = rawOpts.length >= 2 ? rawOpts : ["Sí", "No"];
              style = ALLOWED_POLL_STYLES.has(aiPlan.style) ? aiPlan.style : (optLabels.length === 2 ? "versus" : "bars");
            }
            if (q && !q.endsWith("?")) q = `${q}?`;
            if (q && !q.startsWith("¿")) q = `¿${q}`;
            const pollObj = {
              active: true,
              question: q,
              style,
              sound_url: curState.live_poll?.sound_url || "preset:chime",
              launch_id: Date.now(),
              options: optLabels.map((lbl, i) => ({ cmd: `!${i + 1}`, label: cleanStr(lbl.charAt(0).toUpperCase() + lbl.slice(1), 40), votes: 0 })),
            };
            await env.DB.prepare("UPDATE stream_state SET live_poll_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'")
              .bind(JSON.stringify(pollObj))
              .run();
            return json({ ok: true, created_poll: true, by: rawUser, live_poll: pollObj });
          }
        }
      }
    }

    const state = await getStreamStateRow(env);
    const poll = state.live_poll;
    let matched = "";
    if (poll && poll.active && text) {
      for (let i = 0; i < poll.options.length; i++) {
        const opt = poll.options[i];
        const cmd = String(opt.cmd || `!${i + 1}`).toLowerCase();
        const num = String(i + 1);
        const lbl = String(opt.label || "").toLowerCase();
        if (text === cmd || text === num || text.startsWith(`${cmd} `) || (lbl && text === lbl)) {
          opt.votes = Number(opt.votes || 0) + 1;
          matched = opt.label;
          break;
        }
      }
      if (matched) {
        await env.DB.prepare("UPDATE stream_state SET live_poll_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(JSON.stringify(poll)).run();
      }
    }
    return json({ ok: true, matched, live_poll: poll });
  }

  if (path === "/api/stream/layout" && req.method === "POST") {
    const p = await readSafeJson(req, 16384); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const actions = await getStreamActions(env);
    const cleanLayout = normalizeUnifiedLayout(p.data?.layout || {}, actions);
    const lj = JSON.stringify(cleanLayout).slice(0, 12288);
    await env.DB.prepare("UPDATE stream_state SET layout_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(lj).run();
    return json({ ok: true, state: await getStreamStateRow(env, actions) });
  }

  if (path === "/api/stream/goal" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    await env.DB.prepare("UPDATE stream_state SET goal_title = ?, goal_current = ?, goal_target = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(
      cleanStr(p.data?.title || "Meta", 60),
      Math.max(0, Math.round(Number(p.data?.current || 0))),
      Math.max(1, Math.round(Number(p.data?.target || 100)))
    ).run();
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  if (path === "/api/stream/counter" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    await env.DB.prepare("UPDATE stream_state SET counter_title = ?, counter_value = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(
      cleanStr(p.data?.title || "Contador", 40),
      Math.round(Number(p.data?.value || 0))
    ).run();
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  if (path === "/api/stream/alert" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const title = cleanStr(p.data?.title || "¡Alerta!", 60);
    const message = cleanStr(p.data?.message || "", 140);
    const anim = ALLOWED_ANIMS.has(p.data?.anim) ? p.data.anim : "pop";
    const style = ALLOWED_STYLES.has(p.data?.style) ? p.data.style : "neon";
    const duration = Math.max(1, Math.min(60, Number(p.data?.duration || 6)));
    const soundUrl = await resolveSoundUrl(p.data?.sound_url || "");
    const payload = { title, message, anim, style, duration, sound_url: soundUrl, screen: "Screen 1" };
    await env.DB.prepare("INSERT INTO stream_alerts (type, title, message, shown, payload_json) VALUES ('manual', ?, ?, 0, ?)").bind(title, message, JSON.stringify(payload)).run();
    return json({ ok: true });
  }

  if (path === "/api/stream/wheel" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const cur = await getStreamStateRow(env);
    const prizes = Array.isArray(p.data?.prizes) && p.data.prizes.length
      ? p.data.prizes.map((x) => cleanStr(x, 40)).filter(Boolean).slice(0, 12)
      : cur.wheel_prizes;
    if (p.data?.action === "spin" && prizes.length) {
      const w = securePickRandom(prizes);
      await env.DB.prepare("UPDATE stream_state SET wheel_prizes_json = ?, wheel_spin_id = wheel_spin_id + 1, wheel_last_prize = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(JSON.stringify(prizes), w).run();
    } else {
      await env.DB.prepare("UPDATE stream_state SET wheel_prizes_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(JSON.stringify(prizes)).run();
    }
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  if (path === "/api/stream/actions/save" && req.method === "POST") {
    const p = await readSafeJson(req, 8192); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const d = p.data || {};
    const id = cleanStr(d.id, 64) || `act_${Date.now().toString(36)}`;
    const name = cleanStr(d.name, 60) || "nueva_accion";
    const screen = cleanStr(d.screen, 24) || "Screen 1";
    const duration = Math.max(1, Math.min(60, Math.round(Number(d.duration || 6))));
    const pointsDelta = Math.round(Number(d.points_delta || 0));
    const counterDelta = Math.round(Number(d.counter_delta || 0));
    const anim = ALLOWED_ANIMS.has(d.anim) ? d.anim : "pop";
    const style = ALLOWED_STYLES.has(d.style) ? d.style : "neon";
    const imageUrl = safeMediaUrl(d.image_url);
    const soundUrl = await resolveSoundUrl(d.sound_url);
    const videoUrl = safeMediaUrl(d.video_url);
    const webhookUrl = safeMediaUrl(d.webhook_url);
    const alertTitle = cleanStr(d.alert_title, 80);
    const alertMsg = cleanStr(d.alert_msg, 160);
    const spinWheel = d.spin_wheel ? 1 : 0;
    const enabled = d.enabled === false || d.enabled === 0 ? 0 : 1;

    await env.DB.prepare(
      `INSERT OR REPLACE INTO stream_actions (id, name, screen, duration, points_delta, counter_delta, anim, style, image_url, sound_url, video_url, webhook_url, alert_title, alert_msg, spin_wheel, enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, name, screen, duration, pointsDelta, counterDelta, anim, style, imageUrl, soundUrl, videoUrl, webhookUrl, alertTitle, alertMsg, spinWheel, enabled).run();

    const actions = await getStreamActions(env);
    const curState = await getStreamStateRow(env, actions);
    await env.DB.prepare("UPDATE stream_state SET layout_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(JSON.stringify(curState.layout)).run();

    return json({ ok: true, id, resolved_sound_url: soundUrl, actions, state: curState });
  }

  if (path === "/api/stream/actions/delete" && req.method === "POST") {
    const p = await readSafeJson(req, 1024); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const id = cleanStr(p.data?.id, 64);
    if (!id) return json({ ok: false, error: "id required" }, 400);
    await env.DB.prepare("DELETE FROM stream_actions WHERE id = ?").bind(id).run();
    const actions = await getStreamActions(env);
    const curState = await getStreamStateRow(env, actions);
    await env.DB.prepare("UPDATE stream_state SET layout_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(JSON.stringify(curState.layout)).run();
    return json({ ok: true, actions, state: curState });
  }

  if (path === "/api/stream/actions/test" && req.method === "POST") {
    const p = await readSafeJson(req, 2048); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const id = cleanStr(p.data?.id, 64);
    if (!id) return json({ ok: false, error: "id required" }, 400);
    const actions = await getStreamActions(env);
    const action = actions.find((a) => a.id === id);
    if (!action) return json({ ok: false, error: "Action not found" }, 404);
    const forced = { ...action, enabled: 1 };
    const result = await executeAction(forced, env, { user: p.data?.user || "KoorzhaTest", gift: p.data?.gift || "" });
    return json({ ok: true, result, state: await getStreamStateRow(env, actions) });
  }

  if (path === "/api/stream/events/save" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const d = p.data || {};
    const id = cleanStr(d.id, 64) || `evt_${Date.now().toString(36)}`;
    const active = d.active === false || d.active === 0 ? 0 : 1;
    const targetUser = cleanStr(d.target_user, 40) || "Any";
    const triggerType = cleanStr(d.trigger_type, 48) || "gift_rose";
    const triggerLabel = cleanStr(d.trigger_label, 60) || triggerType;
    const actionIds = Array.isArray(d.action_ids) ? d.action_ids.map((x) => cleanStr(x, 64)).filter(Boolean).slice(0, 10) : [];

    await env.DB.prepare(
      `INSERT OR REPLACE INTO stream_events (id, active, target_user, trigger_type, trigger_label, action_ids_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(id, active, targetUser, triggerType, triggerLabel, JSON.stringify(actionIds)).run();

    return json({ ok: true, id, events: await getStreamEvents(env) });
  }

  if (path === "/api/stream/events/delete" && req.method === "POST") {
    const p = await readSafeJson(req, 1024); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const id = cleanStr(p.data?.id, 64);
    if (!id) return json({ ok: false, error: "id required" }, 400);
    await env.DB.prepare("DELETE FROM stream_events WHERE id = ?").bind(id).run();
    return json({ ok: true, events: await getStreamEvents(env) });
  }

  if (path === "/api/stream/trigger" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    await env.DB.prepare("UPDATE stream_state SET last_webhook_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").run();
    const triggerType = cleanStr(p.data?.trigger_type, 48);
    const user = cleanStr(p.data?.user || "Alguien", 40) || "Alguien";
    const gift = cleanStr(p.data?.gift || triggerType, 40);
    if (!triggerType) return json({ ok: false, error: "trigger_type required" }, 400);

    const [events, actions] = await Promise.all([getStreamEvents(env), getStreamActions(env)]);
    const matching = events.filter(
      (e) =>
        e.active === 1 &&
        e.trigger_type === triggerType &&
        (e.target_user.toLowerCase() === "any" || e.target_user.toLowerCase() === user.toLowerCase())
    );

    const executed = [];
    for (const evt of matching) {
      for (const aid of evt.action_ids) {
        const act = actions.find((a) => a.id === aid);
        if (act && act.enabled) {
          await executeAction(act, env, { user, gift });
          executed.push(act.name);
        }
      }
    }
    return json({ ok: true, matched_events: matching.length, executed_actions: executed, state: await getStreamStateRow(env, actions) });
  }

  if (path === "/api/stream/event" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    await env.DB.prepare("UPDATE stream_state SET last_webhook_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").run();
    const title = cleanStr(p.data?.title || "", 60), msg = cleanStr(p.data?.message || "", 140);
    const gd = Math.round(Number(p.data?.goal_delta || 0)), cd = Math.round(Number(p.data?.counter_delta || 0));
    const stmts = [];
    if (title) stmts.push(env.DB.prepare("INSERT INTO stream_alerts (type, title, message, shown, payload_json) VALUES ('webhook', ?, ?, 0, ?)").bind(title, msg, JSON.stringify({ title, message: msg, anim: "pop", style: "neon", duration: 6 })));
    if (gd !== 0 || cd !== 0) stmts.push(env.DB.prepare("UPDATE stream_state SET goal_current = MAX(0, goal_current + ?), counter_value = counter_value + ? WHERE id = 'main'").bind(gd, cd));
    if (stmts.length) await env.DB.batch(stmts);
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  return json({ ok: false, error: "Not found" }, 404);
}

async function handleGetBio(env) {
  const [pr, br] = await env.DB.batch([
    env.DB.prepare("SELECT id, slug, title, sort_order, is_visible FROM bio_pages ORDER BY sort_order ASC"),
    env.DB.prepare("SELECT id, page_id, type, label, is_visible, sort_order, data_json FROM bio_blocks ORDER BY sort_order ASC"),
  ]);
  const pages = (pr.results || []).map((p) => ({ id: p.id, slug: p.slug, title: p.title, sort_order: Number(p.sort_order || 0), is_visible: Number(p.is_visible) ? 1 : 0 }));
  const blocks = (br.results || []).map((b) => { let data = {}; try { data = JSON.parse(b.data_json || "{}"); } catch {} return { id: b.id, page_id: b.page_id, type: b.type, label: b.label, is_visible: Number(b.is_visible) ? 1 : 0, sort_order: Number(b.sort_order || 0), data }; });
  return json({ ok: true, pages, blocks });
}

async function handleSaveBio(req, env) {
  const parsed = await readSafeJson(req, 131072); if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const pages = Array.isArray(parsed.data?.pages) ? parsed.data.pages.slice(0, 20) : [], blocks = Array.isArray(parsed.data?.blocks) ? parsed.data.blocks.slice(0, 120) : [];
  if (!pages.length) return json({ ok: false, error: "At least one page is required" }, 400);
  const stmts = [env.DB.prepare("DELETE FROM bio_blocks"), env.DB.prepare("DELETE FROM bio_pages")], valid = new Set();
  pages.forEach((p, idx) => { const id = cleanStr(p.id, 64); if (!id) return; valid.add(id); stmts.push(env.DB.prepare("INSERT INTO bio_pages (id, slug, title, sort_order, is_visible) VALUES (?, ?, ?, ?, ?)").bind(id, cleanStr(p.slug || id, 64).toLowerCase().replace(/[^a-z0-9-_]/g, "") || `page-${idx}`, cleanStr(p.title, 60) || "Página", idx, p.is_visible ? 1 : 0)); });
  blocks.forEach((b, idx) => { const id = cleanStr(b.id, 64), pageId = cleanStr(b.page_id, 64), type = cleanStr(b.type, 24); if (!id || !valid.has(pageId) || !ALLOWED_BLOCK_TYPES.has(type)) return; stmts.push(env.DB.prepare("INSERT INTO bio_blocks (id, page_id, type, label, is_visible, sort_order, data_json) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, pageId, type, cleanStr(b.label, 60) || type, b.is_visible ? 1 : 0, Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : idx, JSON.stringify(b.data && typeof b.data === "object" ? b.data : {}).slice(0, 8192))); });
  await env.DB.batch(stmts);
  return json({ ok: true, saved_pages: valid.size, saved_blocks: blocks.length });
}

async function handleTrack(req, env) {
  const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
  const b = p.data || {}, et = cleanStr(b.event_type, 32), gt = cleanStr(b.grid_type, 24);
  if (!ALLOWED_EVENTS.has(et) || !ALLOWED_GRIDS.has(gt)) return json({ ok: false, error: "Invalid event" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(et, cleanStr(b.link_id, 64) || null, cleanStr(b.link_label, 80) || null, gt || null, normalizeReferrer(b.referrer, b.utm_source), device, country, cleanStr(b.meta, 120) || null).run();
  return json({ ok: true });
}

async function handleWidgetState(req, env) {
  const wid = cleanStr(new URL(req.url).searchParams.get("widget_id") || "", 64); if (!wid) return json({ ok: false, error: "widget_id required" }, 400);
  const [vr, lr, sr] = await env.DB.batch([
    env.DB.prepare("SELECT option_id, COUNT(*) AS votes FROM widget_votes WHERE widget_id = ? GROUP BY option_id").bind(wid),
    env.DB.prepare("SELECT COUNT(*) AS likes FROM events WHERE event_type = 'reaction' AND link_id = ?").bind(wid),
    env.DB.prepare("SELECT COUNT(*) AS spins FROM wheel_spins WHERE widget_id = ?").bind(wid),
  ]);
  const counts = {}; let total = 0; for (const r of vr.results || []) { const c = Number(r.votes || 0); counts[r.option_id] = c; total += c; }
  return json({ ok: true, widget_id: wid, poll: { counts, total }, likes: Number(lr.results?.[0]?.likes || 0), spins: Number(sr.results?.[0]?.spins || 0) });
}

async function handleWidgetVote(req, env) {
  const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
  const wid = cleanStr(p.data?.widget_id || "poll", 64), opt = cleanStr(p.data?.option_id, 80); if (!wid || !opt) return json({ ok: false, error: "Invalid vote" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([env.DB.prepare("INSERT INTO widget_votes (widget_id, option_id, country, device) VALUES (?, ?, ?, ?)").bind(wid, opt, country, device), env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, ?, 'widget', 'Directo', ?, ?, 'poll_vote')").bind(wid, `Encuesta: ${opt}`, device, country)]);
  const vr = await env.DB.prepare("SELECT option_id, COUNT(*) AS votes FROM widget_votes WHERE widget_id = ? GROUP BY option_id").bind(wid).all();
  const counts = {}; let total = 0; for (const r of vr.results || []) { const c = Number(r.votes || 0); counts[r.option_id] = c; total += c; }
  return json({ ok: true, poll: { counts, total } });
}

async function handleWidgetSpin(req, env) {
  const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
  const wid = cleanStr(p.data?.widget_id || "wheel", 64), prize = cleanStr(p.data?.prize, 80); if (!wid || !prize) return json({ ok: false, error: "Invalid spin" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([env.DB.prepare("INSERT INTO wheel_spins (widget_id, prize, country, device) VALUES (?, ?, ?, ?)").bind(wid, prize, country, device), env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, ?, 'widget', 'Directo', ?, ?, 'wheel_spin')").bind(wid, `Ruleta: ${prize}`, device, country)]);
  return json({ ok: true, prize });
}

async function handleWidgetQa(req, env) {
  const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
  const wid = cleanStr(p.data?.widget_id || "qa", 64), msg = cleanStr(p.data?.message, 240); if (!msg || msg.length < 2) return json({ ok: false, error: "Mensaje muy corto" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO qa_messages (widget_id, message, country, device) VALUES (?, ?, ?, ?)").bind(wid, msg, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, 'Pregunta anónima', 'widget', 'Directo', ?, ?, 'qa_message')").bind(wid, device, country),
  ]);
  let autoShown = false;
  if (await getAutoQaEnabled(env)) {
    const safe = await moderateAnonymousMessage(msg, env);
    if (safe) {
      const payload = {
        title: "💬 Pregunta Anónima",
        message: msg.slice(0, 140),
        anim: "pop",
        style: "glass",
        duration: 7,
        sound_url: "preset:pop",
        screen: "Screen 1",
      };
      await env.DB.prepare("INSERT INTO stream_alerts (type, title, message, shown, payload_json) VALUES ('qa', ?, ?, 0, ?)")
        .bind(payload.title, payload.message, JSON.stringify(payload))
        .run();
      autoShown = true;
    }
  }
  return json({ ok: true, auto_shown: autoShown });
}

async function handleWidgetSubscribe(req, env) {
  const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
  const wid = cleanStr(p.data?.widget_id || "newsletter", 64), contact = cleanStr(p.data?.contact, 120); if (!contact || contact.length < 4) return json({ ok: false, error: "Contacto inválido" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([env.DB.prepare("INSERT INTO subscribers (widget_id, contact, country, device) VALUES (?, ?, ?, ?)").bind(wid, contact, country, device), env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, 'Suscripción', 'widget', 'Directo', ?, ?, 'subscribe')").bind(wid, device, country)]);
  return json({ ok: true });
}

async function handleAnalytics(req, env) {
  const range = cleanStr(new URL(req.url).searchParams.get("range") || "all", 8), since = getSinceIso(range);
  const wc = since ? "WHERE created_at >= ?" : "", wa = since ? "AND created_at >= ?" : "", args = since ? [since] : [];
  const todayIso = new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString();
  const [sr, tr, dr, lr, gr, rr, devr, cr, rec, qar, subr, spinr, pollr] = await env.DB.batch([
    env.DB.prepare(`SELECT SUM(CASE WHEN event_type='page_view' THEN 1 ELSE 0 END) AS views, SUM(CASE WHEN event_type='link_click' THEN 1 ELSE 0 END) AS clicks, SUM(CASE WHEN event_type='reaction' THEN 1 ELSE 0 END) AS reactions FROM events ${wc}`).bind(...args),
    env.DB.prepare("SELECT SUM(CASE WHEN event_type='page_view' THEN 1 ELSE 0 END) AS views_today, SUM(CASE WHEN event_type='link_click' THEN 1 ELSE 0 END) AS clicks_today FROM events WHERE created_at >= ?").bind(todayIso),
    env.DB.prepare(`SELECT substr(created_at,1,10) AS day, SUM(CASE WHEN event_type='page_view' THEN 1 ELSE 0 END) AS views, SUM(CASE WHEN event_type='link_click' THEN 1 ELSE 0 END) AS clicks FROM events ${wc} GROUP BY day ORDER BY day DESC LIMIT 14`).bind(...args),
    env.DB.prepare(`SELECT link_id, COALESCE(link_label, link_id) AS label, COALESCE(grid_type,'list') AS grid_type, COUNT(*) AS clicks FROM events WHERE event_type='link_click' AND link_id IS NOT NULL ${wa} GROUP BY link_id, label, grid_type ORDER BY clicks DESC LIMIT 20`).bind(...args),
    env.DB.prepare(`SELECT COALESCE(grid_type,'list') AS grid_type, COUNT(*) AS clicks FROM events WHERE event_type='link_click' ${wa} GROUP BY grid_type ORDER BY clicks DESC`).bind(...args),
    env.DB.prepare(`SELECT COALESCE(referrer,'Directo') AS source, COUNT(*) AS views FROM events WHERE event_type='page_view' ${wa} GROUP BY source ORDER BY views DESC LIMIT 10`).bind(...args),
    env.DB.prepare(`SELECT COALESCE(device,'Desktop') AS device, COUNT(*) AS count FROM events WHERE event_type='page_view' ${wa} GROUP BY device ORDER BY count DESC`).bind(...args),
    env.DB.prepare(`SELECT COALESCE(country,'XX') AS country, COUNT(*) AS count FROM events WHERE event_type='page_view' ${wa} GROUP BY country ORDER BY count DESC LIMIT 10`).bind(...args),
    env.DB.prepare(`SELECT event_type, link_label, grid_type, referrer, device, country, created_at FROM events ${wc} ORDER BY id DESC LIMIT 20`).bind(...args),
    env.DB.prepare("SELECT message, country, device, created_at FROM qa_messages ORDER BY id DESC LIMIT 25"),
    env.DB.prepare("SELECT contact, country, device, created_at FROM subscribers ORDER BY id DESC LIMIT 25"),
    env.DB.prepare("SELECT prize, COUNT(*) AS count FROM wheel_spins GROUP BY prize ORDER BY count DESC LIMIT 15"),
    env.DB.prepare("SELECT option_id, COUNT(*) AS votes FROM widget_votes GROUP BY option_id ORDER BY votes DESC LIMIT 15"),
  ]);
  const s = sr.results?.[0] || {}, t = tr.results?.[0] || {}, v = Number(s.views || 0), c = Number(s.clicks || 0);
  return json({ ok: true, range, generated_at: new Date().toISOString(), summary: { views: v, clicks: c, ctr: v > 0 ? Number(((c / v) * 100).toFixed(1)) : 0, reactions: Number(s.reactions || 0), views_today: Number(t.views_today || 0), clicks_today: Number(t.clicks_today || 0) }, daily: (dr.results || []).reverse(), links: lr.results || [], grids: gr.results || [], referrers: rr.results || [], devices: devr.results || [], countries: cr.results || [], recent: rec.results || [], qa: qar.results || [], subscribers: subr.results || [], spins: spinr.results || [], poll: pollr.results || [] });
}

async function getQaInboxPayload(env) {
  const [listRes, countRes] = await env.DB.batch([
    env.DB.prepare(
      "SELECT id, widget_id, message, COALESCE(country,'XX') AS country, COALESCE(device,'Mobile') AS device, created_at, COALESCE(is_read,0) AS is_read, COALESCE(is_pinned,0) AS is_pinned FROM qa_messages ORDER BY is_pinned DESC, id DESC LIMIT 300"
    ),
    env.DB.prepare(
      "SELECT COUNT(*) AS total, SUM(CASE WHEN COALESCE(is_read,0) = 0 THEN 1 ELSE 0 END) AS unread FROM qa_messages"
    ),
  ]);
  const c = countRes.results?.[0] || {};
  const items = (listRes.results || []).map((r) => ({
    id: Number(r.id),
    widget_id: r.widget_id || "qa",
    message: r.message || "",
    country: r.country || "XX",
    device: r.device || "Mobile",
    created_at: r.created_at || "",
    is_read: Number(r.is_read) ? 1 : 0,
    is_pinned: Number(r.is_pinned) ? 1 : 0,
  }));
  return {
    ok: true,
    items,
    total_count: Number(c.total || 0),
    unread_count: Number(c.unread || 0),
  };
}

async function handleQaApi(path, req, env) {
  if (path === "/api/qa" && req.method === "GET") {
    return json(await getQaInboxPayload(env));
  }
  if (path === "/api/qa/read-all" && req.method === "POST") {
    await env.DB.prepare("UPDATE qa_messages SET is_read = 1 WHERE COALESCE(is_read,0) = 0").run();
    return json(await getQaInboxPayload(env));
  }
  if (path === "/api/qa/update" && req.method === "POST") {
    const p = await readSafeJson(req, 1024);
    if (p.error) return json({ ok: false, error: p.error }, p.status);
    const id = Math.round(Number(p.data?.id || 0));
    if (!id) return json({ ok: false, error: "id required" }, 400);
    if (typeof p.data?.is_read !== "undefined") {
      await env.DB.prepare("UPDATE qa_messages SET is_read = ? WHERE id = ?")
        .bind(p.data.is_read ? 1 : 0, id)
        .run();
    }
    if (typeof p.data?.is_pinned !== "undefined") {
      await env.DB.prepare("UPDATE qa_messages SET is_pinned = ? WHERE id = ?")
        .bind(p.data.is_pinned ? 1 : 0, id)
        .run();
    }
    return json(await getQaInboxPayload(env));
  }
  if (path === "/api/qa/delete" && req.method === "POST") {
    const p = await readSafeJson(req, 1024);
    if (p.error) return json({ ok: false, error: p.error }, p.status);
    const id = Math.round(Number(p.data?.id || 0));
    if (!id) return json({ ok: false, error: "id required" }, 400);
    await env.DB.prepare("DELETE FROM qa_messages WHERE id = ?").bind(id).run();
    return json(await getQaInboxPayload(env));
  }
  return json({ ok: false, error: "Not found" }, 404);
}

async function serveAsset(path) {
  const entry = ASSET_ROUTES[path];
  if (!entry) return new Response("Not found", { status: 404 });
  const up = await fetch(`${RAW_BASE}/${entry.file}?v=18`, { cf: { cacheTtl: 10, cacheEverything: true } });
  if (!up.ok) return new Response("Asset unavailable", { status: 502 });
  return new Response(up.body, { headers: { "content-type": entry.type, "cache-control": "no-store" } });
}

function detectSoundKeyword(text) {
  const t = text.toLowerCase();
  if (/\b(sin sonido|silencio|mudo|mute)\b/.test(t)) return "preset:none";
  if (/\b(bocina|horn|corneta)\b/.test(t)) return "preset:horn";
  if (/\b(victoria|fanfarria|ganador|triunfo)\b/.test(t)) return "preset:victory";
  if (/\b(l[aá]ser|sci-?fi)\b/.test(t)) return "preset:laser";
  if (/\b(moneda|coin|retro)\b/.test(t)) return "preset:coin";
  if (/\b(pop|burbuja)\b/.test(t)) return "preset:pop";
  if (/\b(campanilla|campana|chime|timbre)\b/.test(t)) return "preset:chime";
  return "";
}

function fallbackParseVoiceCommand(rawText, actions) {
  const t = rawText.trim();
  const low = t.toLowerCase();
  const explicitSound = detectSoundKeyword(low);

  if (/\b(oculta|ocultar|cierra|cerrar|quita|quitar|apaga|det[eé]n)\b.*\b(encuesta|votaci[oó]n|poll)\b/.test(low)) {
    return { intent: "poll_stop" };
  }
  if (/\b(gira|girar|lanza|rueda)\b.*\b(ruleta)\b/.test(low) || low === "ruleta") {
    return { intent: "wheel_spin" };
  }
  if (/\b(reinicia|resetea)\b.*\b(contador)\b/.test(low)) {
    return { intent: "counter_set", value: 0 };
  }
  const ctrMatch = low.match(/\b(suma|sube|agrega|resta|baja)\s+(\d+|uno|una)\b.*\bcontador\b/);
  if (ctrMatch) {
    const n = ctrMatch[2] === "uno" || ctrMatch[2] === "una" ? 1 : Number(ctrMatch[2] || 1);
    const sign = /resta|baja/.test(ctrMatch[1]) ? -1 : 1;
    return { intent: "counter_delta", delta: sign * n };
  }
  for (const act of actions || []) {
    if (act.name && low.includes(act.name.toLowerCase()) && /\b(acci[oó]n|dispara|lanza|activa)\b/.test(low)) {
      return { intent: "action_trigger", action_id: act.id };
    }
  }
  if (/\b(alerta|aviso)\b/.test(low)) {
    const body = t.replace(/^.*?\b(alerta|aviso)\b\s*[:,-]?\s*/i, "").trim() || "¡Atención chat!";
    return { intent: "alert", title: "⚡ Aviso en vivo", message: body.slice(0, 90), sound: explicitSound || "keep" };
  }
  if (/\b(encuesta|votaci[oó]n|poll|pregunta)\b/.test(low) || t.includes("?")) {
    const style = /\bversus|1v1|uno contra uno\b/.test(low) ? "versus" : /\bp[ií]ldoras\b/.test(low) ? "pills" : "bars";
    let cleaned = t.replace(/^.*?\b(crea|crear|haz|hacer|lanza|lanzar|pon|poner|nueva)?\s*(una\s+)?(encuesta|votaci[oó]n|poll)\s*(estilo\s+)?(versus|barras|p[ií]ldoras|minimal)?\s*(con\s+sonido\s+de\s+\w+|sin\s+sonido)?\s*[:,-]?\s*/i, "").trim();
    cleaned = cleaned.replace(/\b(con\s+sonido\s+(de\s+)?\w+|sin\s+sonido)\s*$/i, "").trim();
    let question = cleaned;
    let options = ["Sí", "No"];
    if (cleaned.includes("?")) {
      const qIdx = cleaned.indexOf("?");
      question = cleaned.slice(0, qIdx + 1).trim();
      if (!question.startsWith("¿")) question = `¿${question}`;
      const tail = cleaned.slice(qIdx + 1).replace(/^[\s,.:;-]+/, "").trim();
      if (tail) {
        const splitOpts = tail
          .replace(/\b(opci[oó]n\s*\d+|uno|dos|tres|cuatro|\d+)\s*[:.)-]?\s*/gi, "|")
          .split(/\s*(?:\||,|\/|\bo\b)\s*/i)
          .map((x) => x.trim())
          .filter(Boolean);
        if (splitOpts.length >= 2) options = splitOpts.slice(0, 6);
      } else if (/\bo\b/i.test(question)) {
        const inner = question.replace(/[¿?]/g, "").split(/\bo\b/i).map((s) => s.trim()).filter(Boolean);
        if (inner.length === 2 && inner[1].split(" ").length <= 4) {
          options = [inner[0].split(" ").slice(-2).join(" "), inner[1]];
        }
      }
    } else if (cleaned) {
      question = cleaned.startsWith("¿") ? cleaned : `¿${cleaned}?`;
    } else {
      question = "¿Sí o No?";
    }
    return { intent: "poll_start", question, options, style, sound: explicitSound || "keep" };
  }
  return { intent: "unknown" };
}

async function parseVoiceWithWorkersAi(text, env, actions) {
  if (!env.AI || typeof env.AI.run !== "function") return null;
  const actionNames = (actions || []).map((a) => `${a.id}:${a.name}`).slice(0, 20).join(", ");
  const systemPrompt = [
    "Eres el intérprete inteligente de un streamer de Roblox en TikTok. El usuario te hablará de forma CASUAL, coloquial o desordenada (por voz o por chat).",
    "Tu trabajo es entender su intención real, limpiar muletillas ('oye', 'hazme', 'ponle', 'estoy probando', 'por favor') y devolver UN SOLO JSON válido sin markdown ni explicaciones.",
    "Esquema permitido:",
    '{"intent":"poll_start"|"poll_stop"|"alert"|"wheel_spin"|"counter_delta"|"counter_set"|"goal_update"|"action_trigger"|"unknown",',
    '"question":"pregunta corta y limpia con ¿? (máx 65 chars)",',
    '"options":["Opción 1","Opción 2"],',
    '"style":"bars"|"versus"|"pills"|"minimal",',
    '"sound":"keep"|"preset:chime"|"preset:pop"|"preset:coin"|"preset:victory"|"preset:laser"|"preset:horn"|"preset:none",',
    '"title":"título corto (máx 45 chars)",',
    '"message":"mensaje corto (máx 90 chars)",',
    '"delta":1,"value":0,"target":100,"action_id":""}',
    "Ejemplos de lenguaje casual -> JSON:",
    '- "oye pon a votar al chat si como pizza o hamburguesa" -> {"intent":"poll_start","question":"¿Qué ceno hoy?","options":["Pizza","Hamburguesa"],"style":"versus","sound":"keep"}',
    '- "encuesta de si me tiro del puente o no" -> {"intent":"poll_start","question":"¿Me tiro del puente?","options":["Me tiro","No me tiro"],"style":"versus","sound":"keep"}',
    '- "pregúntales qué jugamos roblox minecraft o fortnite" -> {"intent":"poll_start","question":"¿Qué jugamos?","options":["Roblox","Minecraft","Fortnite"],"style":"bars","sound":"keep"}',
    '- "crea una encuesta de dos cosas estoy probando" -> {"intent":"poll_start","question":"¿Qué prefieren?","options":["Opción A","Opción B"],"style":"versus","sound":"keep"}',
    '- "quita esa encuesta ya" -> {"intent":"poll_stop"}',
    '- "avísales en pantalla que ya casi empezamos con sonido de bocina" -> {"intent":"alert","title":"⚡ ¡Atención!","message":"Ya casi empezamos","sound":"preset:horn"}',
    '- "dale vuelta a la ruleta" -> {"intent":"wheel_spin"}',
    "Reglas clave:",
    "- Nunca copies frases de relleno como 'estoy probando' o 'hazme una encuesta' dentro de 'question' ni de 'options'. Redacta una pregunta natural y opciones de 1 a 3 palabras.",
    "- Si hay 2 opciones usa style='versus'; si hay 3 o más usa 'bars'.",
    "- Si menciona sonido (bocina->preset:horn, victoria->preset:victory, moneda->preset:coin, láser->preset:laser, pop->preset:pop, campana->preset:chime, silencio/sin sonido->preset:none), ponlo en 'sound'; si no, 'keep'.",
    `- Acciones guardadas (id:nombre): [${actionNames || "ninguna"}].`,
    "- Responde SOLO JSON puro."
  ].join("\n");

  const models = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/qwen/qwen2.5-coder-32b-instruct"];
  for (const model of models) {
    try {
      const out = await env.AI.run(model, {
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: text },
        ],
        temperature: 0.1,
        max_tokens: 260,
      });
      const raw = typeof out === "string" ? out : (out?.response ? String(out.response) : JSON.stringify(out?.response || ""));
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed && typeof parsed.intent === "string") return parsed;
      }
    } catch (err) {
      console.error(JSON.stringify({ msg: "workers_ai_fallback", model, error: String(err) }));
    }
  }
  return null;
}

async function transcribeAudioWithWorkersAi(base64Audio, env) {
  if (!env.AI || typeof env.AI.run !== "function") {
    throw new Error("Workers AI no está vinculado");
  }
  const cleanB64 = String(base64Audio || "").replace(/^data:[^;]+;base64,/, "").replace(/\s+/g, "");
  if (!cleanB64 || cleanB64.length < 100) return "";

  try {
    const res = await env.AI.run("@cf/openai/whisper-large-v3-turbo", {
      audio: cleanB64,
      task: "transcribe",
      language: "es",
      initial_prompt: "Comandos en español para stream de Roblox: crea una encuesta, versus, barras, alerta, gira la ruleta, oculta la encuesta, contador, bocina, victoria, campanilla.",
    });
    const txt = cleanStr(String(res?.text || ""), 300);
    if (txt) return txt;
  } catch (err) {
    console.error(JSON.stringify({ msg: "whisper_v3_turbo_fallback", error: String(err) }));
  }

  // Fallback to @cf/openai/whisper (Uint8Array array format)
  const bin = atob(cleanB64);
  const bytes = new Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const res2 = await env.AI.run("@cf/openai/whisper", { audio: bytes });
  return cleanStr(String(res2?.text || ""), 300);
}

async function handleVoiceAudioAiCommand(req, env) {
  const p = await readSafeJson(req, 1572864); // max 1.5 MB base64 audio (~45s opus)
  if (p.error) return json({ ok: false, error: p.error }, p.status);
  const b64 = typeof p.data?.audio_base64 === "string" ? p.data.audio_base64 : "";
  if (!b64 || b64.length < 120) {
    return json({ ok: false, error: "Audio vacío o demasiado corto" }, 400);
  }
  let transcript = "";
  try {
    transcript = await transcribeAudioWithWorkersAi(b64, env);
  } catch (err) {
    console.error(JSON.stringify({ msg: "whisper_failed", error: String(err) }));
    return json({ ok: false, error: "No se pudo transcribir el audio con Whisper IA" }, 502);
  }
  const lowT = transcript.toLowerCase();
  if (!transcript || /amara\.org|subt[ií]tulos realizados/i.test(lowT)) {
    return json({ ok: false, error: "No se escuchó ninguna frase clara. Habla más cerca del micrófono." }, 422);
  }
  return await executeParsedVoiceCommand(transcript, p.data?.default_sound, env, transcript);
}

async function handleVoiceAiCommand(req, env) {
  const p = await readSafeJson(req, 4096);
  if (p.error) return json({ ok: false, error: p.error }, p.status);
  const text = cleanStr(p.data?.text || "", 300);
  if (!text) return json({ ok: false, error: "Dicta una orden primero" }, 400);
  return await executeParsedVoiceCommand(text, p.data?.default_sound, env, "");
}

async function executeParsedVoiceCommand(text, defaultSoundInput, env, transcript) {
  const withTr = (obj, status = 200) => json(transcript ? { ...obj, transcript } : obj, status);
  const actions = await getStreamActions(env);
  const curState = await getStreamStateRow(env, actions);
  const defaultSoundRaw = defaultSoundInput || curState.live_poll?.sound_url || "preset:chime";
  const resolvedDefaultSound = (await resolveSoundUrl(defaultSoundRaw)) || "preset:chime";

  const aiPlan = (await parseVoiceWithWorkersAi(text, env, actions)) || fallbackParseVoiceCommand(text, actions);
  const intent = aiPlan.intent === "unknown" ? fallbackParseVoiceCommand(text, actions).intent : aiPlan.intent;
  const plan = aiPlan.intent === "unknown" && intent !== "unknown" ? fallbackParseVoiceCommand(text, actions) : aiPlan;

  const pickSound = () => {
    if (plan.sound && plan.sound !== "keep" && ALLOWED_PRESET_SOUNDS.has(plan.sound)) return plan.sound;
    const kw = detectSoundKeyword(text);
    if (kw && ALLOWED_PRESET_SOUNDS.has(kw)) return kw;
    return resolvedDefaultSound;
  };

  if (plan.intent === "poll_start") {
    const rawOpts = Array.isArray(plan.options) ? plan.options.map((x) => cleanStr(String(x || ""), 36)).filter(Boolean).slice(0, 6) : [];
    const labels = rawOpts.length >= 2 ? rawOpts : ["Sí", "No"];
    const options = labels.map((lbl, i) => ({
      cmd: `!${i + 1}`,
      label: lbl.charAt(0).toUpperCase() + lbl.slice(1),
      votes: 0,
    }));
    let q = cleanStr(plan.question || "¿Qué opinan?", 80);
    if (q && !q.endsWith("?")) q = `${q}?`;
    if (q && !q.startsWith("¿")) q = `¿${q}`;
    const style = ALLOWED_POLL_STYLES.has(plan.style) ? plan.style : (options.length === 2 ? "versus" : "bars");
    const soundUrl = pickSound();
    const poll = {
      active: true,
      question: q,
      style,
      sound_url: soundUrl,
      launch_id: Date.now(),
      options,
    };
    await env.DB.prepare("UPDATE stream_state SET live_poll_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'")
      .bind(JSON.stringify(poll))
      .run();
    return withTr({
      ok: true,
      intent: "poll_start",
      summary: `📊 Encuesta en vivo: ${q} (${options.map((o) => o.label).join(" vs ")})`,
      state: await getStreamStateRow(env, actions),
    });
  }

  if (plan.intent === "poll_stop") {
    const poll = { ...(curState.live_poll || {}), active: false, launch_id: 0 };
    await env.DB.prepare("UPDATE stream_state SET live_poll_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'")
      .bind(JSON.stringify(poll))
      .run();
    return withTr({
      ok: true,
      intent: "poll_stop",
      summary: "👁️ Encuesta ocultada del stream",
      state: await getStreamStateRow(env, actions),
    });
  }

  if (plan.intent === "wheel_spin") {
    const prizes = curState.wheel_prizes?.length ? curState.wheel_prizes : ["Saludo", "VIP", "Reto"];
    const winner = securePickRandom(prizes);
    await env.DB.prepare("UPDATE stream_state SET wheel_spin_id = wheel_spin_id + 1, wheel_last_prize = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'")
      .bind(winner)
      .run();
    return withTr({
      ok: true,
      intent: "wheel_spin",
      summary: `🎡 Ruleta girando → ${winner}`,
      state: await getStreamStateRow(env, actions),
    });
  }

  if (plan.intent === "alert") {
    const title = cleanStr(plan.title || "⚡ Aviso en vivo", 50);
    const message = cleanStr(plan.message || "", 100);
    const soundUrl = pickSound();
    const payload = { title, message, anim: "pop", style: "neon", duration: 6, sound_url: soundUrl, screen: "Screen 1" };
    await env.DB.prepare("INSERT INTO stream_alerts (type, title, message, shown, payload_json) VALUES ('manual', ?, ?, 0, ?)")
      .bind(title, message, JSON.stringify(payload))
      .run();
    return withTr({
      ok: true,
      intent: "alert",
      alert: payload,
      summary: `📢 Alerta enviada: ${title}`,
      state: curState,
    });
  }

  if (plan.intent === "counter_delta" || plan.intent === "counter_set") {
    const nextVal = plan.intent === "counter_set"
      ? Math.round(Number(plan.value || 0))
      : Number(curState.counter_value || 0) + Math.round(Number(plan.delta || 1));
    await env.DB.prepare("UPDATE stream_state SET counter_value = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'")
      .bind(nextVal)
      .run();
    return withTr({
      ok: true,
      intent: "counter",
      summary: `🔢 ${curState.counter_title}: ${nextVal}`,
      state: await getStreamStateRow(env, actions),
    });
  }

  if (plan.intent === "goal_update") {
    const nextCur = typeof plan.value === "number" ? Math.max(0, Math.round(plan.value)) : Math.max(0, Number(curState.goal_current || 0) + Math.round(Number(plan.delta || 0)));
    const nextTarget = typeof plan.target === "number" && plan.target > 0 ? Math.round(plan.target) : curState.goal_target;
    await env.DB.prepare("UPDATE stream_state SET goal_current = ?, goal_target = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'")
      .bind(nextCur, nextTarget)
      .run();
    return withTr({
      ok: true,
      intent: "goal",
      summary: `🎯 Meta: ${nextCur}/${nextTarget}`,
      state: await getStreamStateRow(env, actions),
    });
  }

  if (plan.intent === "action_trigger") {
    const wanted = cleanStr(plan.action_id || "", 64).toLowerCase();
    const act = actions.find((a) => a.id.toLowerCase() === wanted || a.name.toLowerCase() === wanted) ||
      actions.find((a) => text.toLowerCase().includes(a.name.toLowerCase()));
    if (act) {
      await executeAction({ ...act, enabled: 1 }, env, { user: "Koorzha", gift: act.name });
      return withTr({
        ok: true,
        intent: "action_trigger",
        summary: `⚡ Acción disparada: ${act.name}`,
        state: await getStreamStateRow(env, actions),
      });
    }
  }

  return withTr({
    ok: false,
    error: "No entendí esa orden. Di por ejemplo: «Encuesta ¿sobrevivo o caigo? sí o no»",
  }, 422);
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    try {
      // 1. Strictly whitelisted PUBLIC routes (/koorzha + public bio widgets)
      if (path === "/koorzha" || path === "/koorzha/") return await serveAsset("/koorzha");
      if (path === "/bio.css" || path === "/renderer.js") return await serveAsset(path);
      if (path === "/api/bio" && req.method === "GET") return await handleGetBio(env);
      if (path === "/api/track" && req.method === "POST") return await handleTrack(req, env);
      if (path === "/api/widget/state" && req.method === "GET") return await handleWidgetState(req, env);
      if (path === "/api/widget/vote" && req.method === "POST") return await handleWidgetVote(req, env);
      if (path === "/api/widget/spin" && req.method === "POST") return await handleWidgetSpin(req, env);
      if (path === "/api/widget/qa" && req.method === "POST") return await handleWidgetQa(req, env);
      if (path === "/api/widget/subscribe" && req.method === "POST") return await handleWidgetSubscribe(req, env);
      if (path === "/api/auth/login" || path === "/api/auth/logout") return await handleAuthApi(path, req, env);

      // 2. OBS / TikTok LIVE Studio Overlay & Stream APIs (require Admin PIN session OR STREAM_KEY)
      if (path.startsWith("/overlay/")) {
        const allowed = await verifyStreamOrAdmin(req, env);
        return await serveAsset(allowed && ASSET_ROUTES[path] ? path : "/pin-login");
      }
      if (path.startsWith("/api/stream/")) return await handleStreamApi(path, req, env);

      // 3. Everything else on the entire domain requires the 6-digit Admin PIN
      const isAdmin = await verifyAdminAccess(req, env);
      if (!isAdmin) {
        if (path.startsWith("/api/") || /\.(js|css|json|map|png|jpg|svg|ico)$/i.test(path)) {
          return json({ ok: false, error: "Unauthorized" }, 401);
        }
        return await serveAsset("/pin-login");
      }

      // 4. Authenticated Admin routes
      if (path === "/bio.html") {
        return Response.redirect(new URL("/koorzha", req.url).toString(), 302);
      }
      if (path === "/api/qa" || path.startsWith("/api/qa/")) return await handleQaApi(path, req, env);
      if (path === "/api/bio/save" && req.method === "POST") return await handleSaveBio(req, env);
      if (path === "/api/analytics" && req.method === "GET") return await handleAnalytics(req, env);
      return await serveAsset(path);
    } catch (err) {
      console.error(JSON.stringify({ msg: "worker_error", path, error: String(err) }));
      return json({ ok: false, error: "Internal server error" }, 500);
    }
  },
};
