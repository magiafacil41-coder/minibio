const RAW_BASE = "https://raw.githubusercontent.com/magiafacil41-coder/minibio/main/public";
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
  "/stream-login": { file: "stream-login.html", type: "text/html; charset=utf-8" },
  "/stream.css": { file: "stream.css", type: "text/css; charset=utf-8" },
  "/stream.js": { file: "stream.js", type: "application/javascript; charset=utf-8" },
  "/overlay/all": { file: "overlay.html", type: "text/html; charset=utf-8" },
  "/overlay/alerts": { file: "overlay.html", type: "text/html; charset=utf-8" },
  "/overlay/goal": { file: "overlay.html", type: "text/html; charset=utf-8" },
  "/overlay/counter": { file: "overlay.html", type: "text/html; charset=utf-8" },
  "/overlay/wheel": { file: "overlay.html", type: "text/html; charset=utf-8" },
};

const ALLOWED_EVENTS = new Set(["page_view", "link_click", "reaction"]);
const ALLOWED_GRIDS = new Set(["bento", "list", "grid2", "grid3", "widget", ""]);
const ALLOWED_BLOCK_TYPES = new Set([
  "header", "links", "images", "followers", "divider", "text",
  "poll", "wheel", "qa", "newsletter", "countdown", "reaction",
]);
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: JSON_HEADERS });
const cleanStr = (v, m = 120) => (typeof v === "string" ? v.trim().slice(0, m) : "");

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
  const enc = new TextEncoder();
  const a = enc.encode(provided);
  const b = enc.encode(expected);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// Comparación constante en tiempo para proteger STREAM_KEY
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

async function getStreamStateRow(env) {
  await env.DB.prepare("INSERT OR IGNORE INTO stream_state (id) VALUES ('main')").run();
  const row = await env.DB.prepare("SELECT * FROM stream_state WHERE id = 'main'").first();
  let prizes = ["Saludo", "VIP", "Reto", "Cofre", "Gira otra vez"];
  try { prizes = JSON.parse(row?.wheel_prizes_json || "[]"); } catch {}
  if (!Array.isArray(prizes) || !prizes.length) prizes = ["Saludo", "VIP", "Reto"];
  let layout = {};
  try { layout = JSON.parse(row?.layout_json || "{}"); } catch {}
  return {
    goal_title: row?.goal_title || "Meta de seguidores",
    goal_current: Number(row?.goal_current || 0),
    goal_target: Math.max(1, Number(row?.goal_target || 100)),
    counter_title: row?.counter_title || "Victorias",
    counter_value: Number(row?.counter_value || 0),
    wheel_prizes: prizes,
    wheel_spin_id: Number(row?.wheel_spin_id || 0),
    wheel_last_prize: row?.wheel_last_prize || "",
    layout,
  };
}

async function handleStreamApi(path, req, env) {
  if (path === "/api/stream/login" && req.method === "POST") {
    const p = await readSafeJson(req, 1024); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const provided = cleanStr(p.data?.key || "", 128);
    if (!timingSafeEq(provided, String(env.STREAM_KEY || ""))) {
      return json({ ok: false, error: "Invalid key" }, 401);
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        ...JSON_HEADERS,
        "set-cookie": `mb_stream_key=${encodeURIComponent(provided)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`,
      },
    });
  }
  if (path === "/api/stream/logout" && req.method === "POST") {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        ...JSON_HEADERS,
        "set-cookie": "mb_stream_key=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
      },
    });
  }

  const ok = await verifyStreamKey(req, env);
  if (!ok) return json({ ok: false, error: "Unauthorized" }, 401);

  if (path === "/api/stream/state" && req.method === "GET") {
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  if (path === "/api/stream/poll" && req.method === "GET") {
    const mode = new URL(req.url).searchParams.get("mode") || "alerts";
    const state = await getStreamStateRow(env);
    let alert = null;
    if (mode === "alerts" || mode === "all") {
      const next = await env.DB.prepare("SELECT id, title, message FROM stream_alerts WHERE shown = 0 ORDER BY id ASC LIMIT 1").first();
      if (next) {
        alert = next;
        await env.DB.prepare("UPDATE stream_alerts SET shown = 1 WHERE id = ?").bind(next.id).run();
      }
    }
    return json({ ok: true, state, alert });
  }

  if (path === "/api/stream/layout" && req.method === "POST") {
    const p = await readSafeJson(req, 8192); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const lj = JSON.stringify(p.data?.layout && typeof p.data.layout === "object" ? p.data.layout : {}).slice(0, 4096);
    await env.DB.prepare("UPDATE stream_state SET layout_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(lj).run();
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  if (path === "/api/stream/goal" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const title = cleanStr(p.data?.title || "Meta", 60);
    const cur = Math.max(0, Math.round(Number(p.data?.current || 0)));
    const target = Math.max(1, Math.round(Number(p.data?.target || 100)));
    await env.DB.prepare("UPDATE stream_state SET goal_title = ?, goal_current = ?, goal_target = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(title, cur, target).run();
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  if (path === "/api/stream/counter" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const title = cleanStr(p.data?.title || "Contador", 40);
    const value = Math.round(Number(p.data?.value || 0));
    await env.DB.prepare("UPDATE stream_state SET counter_title = ?, counter_value = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(title, value).run();
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  if (path === "/api/stream/alert" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const title = cleanStr(p.data?.title || "¡Alerta!", 60);
    const message = cleanStr(p.data?.message || "", 140);
    await env.DB.prepare("INSERT INTO stream_alerts (type, title, message, shown) VALUES ('manual', ?, ?, 0)").bind(title, message).run();
    return json({ ok: true });
  }

  if (path === "/api/stream/wheel" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const cur = await getStreamStateRow(env);
    const prizes = Array.isArray(p.data?.prizes) && p.data.prizes.length ? p.data.prizes.map((x) => cleanStr(x, 40)).filter(Boolean).slice(0, 12) : cur.wheel_prizes;
    if (p.data?.action === "spin" && prizes.length) {
      const winner = prizes[Math.floor(Math.random() * prizes.length)];
      await env.DB.prepare("UPDATE stream_state SET wheel_prizes_json = ?, wheel_spin_id = wheel_spin_id + 1, wheel_last_prize = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(JSON.stringify(prizes), winner).run();
    } else {
      await env.DB.prepare("UPDATE stream_state SET wheel_prizes_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = 'main'").bind(JSON.stringify(prizes)).run();
    }
    return json({ ok: true, state: await getStreamStateRow(env) });
  }

  if (path === "/api/stream/event" && req.method === "POST") {
    const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
    const title = cleanStr(p.data?.title || "", 60);
    const message = cleanStr(p.data?.message || "", 140);
    const gd = Math.round(Number(p.data?.goal_delta || 0));
    const cd = Math.round(Number(p.data?.counter_delta || 0));
    const stmts = [];
    if (title) stmts.push(env.DB.prepare("INSERT INTO stream_alerts (type, title, message, shown) VALUES ('webhook', ?, ?, 0)").bind(title, message));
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
  const parsed = await readSafeJson(req, 131072);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const pages = Array.isArray(parsed.data?.pages) ? parsed.data.pages.slice(0, 20) : [];
  const blocks = Array.isArray(parsed.data?.blocks) ? parsed.data.blocks.slice(0, 120) : [];
  if (!pages.length) return json({ ok: false, error: "At least one page is required" }, 400);
  const stmts = [env.DB.prepare("DELETE FROM bio_blocks"), env.DB.prepare("DELETE FROM bio_pages")];
  const valid = new Set();
  pages.forEach((p, idx) => {
    const id = cleanStr(p.id, 64); if (!id) return;
    const title = cleanStr(p.title, 60) || "Página";
    const slug = cleanStr(p.slug || id, 64).toLowerCase().replace(/[^a-z0-9-_]/g, "") || `page-${idx}`;
    valid.add(id);
    stmts.push(env.DB.prepare("INSERT INTO bio_pages (id, slug, title, sort_order, is_visible) VALUES (?, ?, ?, ?, ?)").bind(id, slug, title, idx, p.is_visible ? 1 : 0));
  });
  blocks.forEach((b, idx) => {
    const id = cleanStr(b.id, 64), pageId = cleanStr(b.page_id, 64), type = cleanStr(b.type, 24);
    if (!id || !valid.has(pageId) || !ALLOWED_BLOCK_TYPES.has(type)) return;
    stmts.push(env.DB.prepare("INSERT INTO bio_blocks (id, page_id, type, label, is_visible, sort_order, data_json) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, pageId, type, cleanStr(b.label, 60) || type, b.is_visible ? 1 : 0, Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : idx, JSON.stringify(b.data && typeof b.data === "object" ? b.data : {}).slice(0, 8192)));
  });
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
  const wid = cleanStr(new URL(req.url).searchParams.get("widget_id") || "", 64);
  if (!wid) return json({ ok: false, error: "widget_id required" }, 400);
  const [vr, lr, sr] = await env.DB.batch([
    env.DB.prepare("SELECT option_id, COUNT(*) AS votes FROM widget_votes WHERE widget_id = ? GROUP BY option_id").bind(wid),
    env.DB.prepare("SELECT COUNT(*) AS likes FROM events WHERE event_type = 'reaction' AND link_id = ?").bind(wid),
    env.DB.prepare("SELECT COUNT(*) AS spins FROM wheel_spins WHERE widget_id = ?").bind(wid),
  ]);
  const counts = {}; let total = 0;
  for (const r of vr.results || []) { const c = Number(r.votes || 0); counts[r.option_id] = c; total += c; }
  return json({ ok: true, widget_id: wid, poll: { counts, total }, likes: Number(lr.results?.[0]?.likes || 0), spins: Number(sr.results?.[0]?.spins || 0) });
}

async function handleWidgetVote(req, env) {
  const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
  const wid = cleanStr(p.data?.widget_id || "poll", 64), opt = cleanStr(p.data?.option_id, 80);
  if (!wid || !opt) return json({ ok: false, error: "Invalid vote" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO widget_votes (widget_id, option_id, country, device) VALUES (?, ?, ?, ?)").bind(wid, opt, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, ?, 'widget', 'Directo', ?, ?, 'poll_vote')").bind(wid, `Encuesta: ${opt}`, device, country),
  ]);
  const vr = await env.DB.prepare("SELECT option_id, COUNT(*) AS votes FROM widget_votes WHERE widget_id = ? GROUP BY option_id").bind(wid).all();
  const counts = {}; let total = 0;
  for (const r of vr.results || []) { const c = Number(r.votes || 0); counts[r.option_id] = c; total += c; }
  return json({ ok: true, poll: { counts, total } });
}

async function handleWidgetSpin(req, env) {
  const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
  const wid = cleanStr(p.data?.widget_id || "wheel", 64), prize = cleanStr(p.data?.prize, 80);
  if (!wid || !prize) return json({ ok: false, error: "Invalid spin" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO wheel_spins (widget_id, prize, country, device) VALUES (?, ?, ?, ?)").bind(wid, prize, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, ?, 'widget', 'Directo', ?, ?, 'wheel_spin')").bind(wid, `Ruleta: ${prize}`, device, country),
  ]);
  return json({ ok: true, prize });
}

async function handleWidgetQa(req, env) {
  const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
  const wid = cleanStr(p.data?.widget_id || "qa", 64), message = cleanStr(p.data?.message, 240);
  if (!message || message.length < 2) return json({ ok: false, error: "Mensaje muy corto" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO qa_messages (widget_id, message, country, device) VALUES (?, ?, ?, ?)").bind(wid, message, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, 'Pregunta anónima', 'widget', 'Directo', ?, ?, 'qa_message')").bind(wid, device, country),
  ]);
  return json({ ok: true });
}

async function handleWidgetSubscribe(req, env) {
  const p = await readSafeJson(req, 4096); if (p.error) return json({ ok: false, error: p.error }, p.status);
  const wid = cleanStr(p.data?.widget_id || "newsletter", 64), contact = cleanStr(p.data?.contact, 120);
  if (!contact || contact.length < 4) return json({ ok: false, error: "Contacto inválido" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO subscribers (widget_id, contact, country, device) VALUES (?, ?, ?, ?)").bind(wid, contact, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, 'Suscripción', 'widget', 'Directo', ?, ?, 'subscribe')").bind(wid, device, country),
  ]);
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

async function serveAsset(path) {
  const entry = ASSET_ROUTES[path];
  if (!entry) return new Response("Not found", { status: 404 });
  const upstream = await fetch(`${RAW_BASE}/${entry.file}?v=7`, { cf: { cacheTtl: 15, cacheEverything: true } });
  if (!upstream.ok) return new Response("Asset unavailable", { status: 502 });
  return new Response(upstream.body, { headers: { "content-type": entry.type, "cache-control": "no-store" } });
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    try {
      if (path === "/stream" || path === "/stream/") {
        const authed = await verifyStreamKey(req, env);
        return await serveAsset(authed ? "/stream" : "/stream-login");
      }
      if (path.startsWith("/api/stream/")) return await handleStreamApi(path, req, env);
      if (path === "/api/bio" && req.method === "GET") return await handleGetBio(env);
      if (path === "/api/bio/save" && req.method === "POST") return await handleSaveBio(req, env);
      if (path === "/api/track" && req.method === "POST") return await handleTrack(req, env);
      if (path === "/api/widget/state" && req.method === "GET") return await handleWidgetState(req, env);
      if (path === "/api/widget/vote" && req.method === "POST") return await handleWidgetVote(req, env);
      if (path === "/api/widget/spin" && req.method === "POST") return await handleWidgetSpin(req, env);
      if (path === "/api/widget/qa" && req.method === "POST") return await handleWidgetQa(req, env);
      if (path === "/api/widget/subscribe" && req.method === "POST") return await handleWidgetSubscribe(req, env);
      if (path === "/api/analytics" && req.method === "GET") return await handleAnalytics(req, env);
      return await serveAsset(path);
    } catch (err) {
      console.error(JSON.stringify({ msg: "worker_error", path, error: String(err) }));
      return json({ ok: false, error: "Internal server error" }, 500);
    }
  },
};
