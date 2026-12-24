const ALLOWED_EVENTS = new Set(["page_view", "link_click", "reaction"]);
const ALLOWED_GRIDS = new Set(["bento", "list", "grid2", "grid3", "widget", ""]);
const ALLOWED_BLOCK_TYPES = new Set([
  "header",
  "links",
  "images",
  "followers",
  "divider",
  "text",
  "poll",
  "wheel",
  "qa",
  "newsletter",
  "countdown",
  "reaction",
]);

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });

const cleanStr = (v, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");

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
  return (
    {
      ig: "Instagram",
      instagram: "Instagram",
      tt: "TikTok",
      tiktok: "TikTok",
      yt: "YouTube",
      youtube: "YouTube",
      x: "X / Twitter",
      twitter: "X / Twitter",
      twitch: "Twitch",
      fb: "Facebook",
      discord: "Discord",
      telegram: "Telegram",
    }[ref] || ref.slice(0, 40)
  );
}

async function readSafeJson(req, max = 65536) {
  const len = Number(req.headers.get("content-length") || "0");
  if (len > max) return { error: "Payload too large", status: 413 };
  const text = await req.text();
  if (text.length > max) return { error: "Payload too large", status: 413 };
  try {
    return { data: text ? JSON.parse(text) : {} };
  } catch {
    return { error: "Invalid JSON", status: 400 };
  }
}

function getSinceIso(r) {
  const n = Date.now();
  if (r === "1d") return new Date(n - 86400000).toISOString();
  if (r === "7d") return new Date(n - 7 * 86400000).toISOString();
  if (r === "30d") return new Date(n - 30 * 86400000).toISOString();
  return null;
}

function metaFrom(req) {
  return {
    device: detectDevice(req.headers.get("user-agent") || ""),
    country: cleanStr(req.cf?.country || "XX", 8).toUpperCase() || "XX",
  };
}

async function handleGetBio(env) {
  const [pr, br] = await env.DB.batch([
    env.DB.prepare("SELECT id, slug, title, sort_order, is_visible FROM bio_pages ORDER BY sort_order ASC"),
    env.DB.prepare("SELECT id, page_id, type, label, is_visible, sort_order, data_json FROM bio_blocks ORDER BY sort_order ASC"),
  ]);
  const pages = (pr.results || []).map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    sort_order: Number(p.sort_order || 0),
    is_visible: Number(p.is_visible) ? 1 : 0,
  }));
  const blocks = (br.results || []).map((b) => {
    let data = {};
    try { data = JSON.parse(b.data_json || "{}"); } catch {}
    return {
      id: b.id,
      page_id: b.page_id,
      type: b.type,
      label: b.label,
      is_visible: Number(b.is_visible) ? 1 : 0,
      sort_order: Number(b.sort_order || 0),
      data,
    };
  });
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
    const id = cleanStr(p.id, 64);
    if (!id) return;
    const title = cleanStr(p.title, 60) || "Página";
    const slug = cleanStr(p.slug || id, 64).toLowerCase().replace(/[^a-z0-9-_]/g, "") || `page-${idx}`;
    valid.add(id);
    stmts.push(
      env.DB.prepare("INSERT INTO bio_pages (id, slug, title, sort_order, is_visible) VALUES (?, ?, ?, ?, ?)").bind(
        id,
        slug,
        title,
        idx,
        p.is_visible ? 1 : 0
      )
    );
  });

  blocks.forEach((b, idx) => {
    const id = cleanStr(b.id, 64);
    const pageId = cleanStr(b.page_id, 64);
    const type = cleanStr(b.type, 24);
    if (!id || !valid.has(pageId) || !ALLOWED_BLOCK_TYPES.has(type)) return;
    const label = cleanStr(b.label, 60) || type;
    const so = Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : idx;
    const dj = JSON.stringify(b.data && typeof b.data === "object" ? b.data : {}).slice(0, 8192);
    stmts.push(
      env.DB.prepare(
        "INSERT INTO bio_blocks (id, page_id, type, label, is_visible, sort_order, data_json) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).bind(id, pageId, type, label, b.is_visible ? 1 : 0, so, dj)
    );
  });

  await env.DB.batch(stmts);
  return json({ ok: true, saved_pages: valid.size, saved_blocks: blocks.length });
}

async function handleTrack(req, env) {
  const parsed = await readSafeJson(req, 4096);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const b = parsed.data || {};
  const et = cleanStr(b.event_type, 32);
  const gt = cleanStr(b.grid_type, 24);
  if (!ALLOWED_EVENTS.has(et)) return json({ ok: false, error: "Invalid event_type" }, 400);
  if (!ALLOWED_GRIDS.has(gt)) return json({ ok: false, error: "Invalid grid_type" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.prepare(
    "INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(
    et,
    cleanStr(b.link_id, 64) || null,
    cleanStr(b.link_label, 80) || null,
    gt || null,
    normalizeReferrer(b.referrer, b.utm_source),
    device,
    country,
    cleanStr(b.meta, 120) || null
  ).run();
  return json({ ok: true });
}

async function handleWidgetState(req, env) {
  const wid = cleanStr(new URL(req.url).searchParams.get("widget_id") || "", 64);
  if (!wid) return json({ ok: false, error: "widget_id required" }, 400);
  const [votesRes, likesRes, spinsRes] = await env.DB.batch([
    env.DB.prepare("SELECT option_id, COUNT(*) AS votes FROM widget_votes WHERE widget_id = ? GROUP BY option_id").bind(wid),
    env.DB.prepare("SELECT COUNT(*) AS likes FROM events WHERE event_type = 'reaction' AND link_id = ?").bind(wid),
    env.DB.prepare("SELECT COUNT(*) AS spins FROM wheel_spins WHERE widget_id = ?").bind(wid),
  ]);
  const counts = {};
  let total = 0;
  for (const r of votesRes.results || []) {
    const c = Number(r.votes || 0);
    counts[r.option_id] = c;
    total += c;
  }
  return json({
    ok: true,
    widget_id: wid,
    poll: { counts, total },
    likes: Number(likesRes.results?.[0]?.likes || 0),
    spins: Number(spinsRes.results?.[0]?.spins || 0),
  });
}

async function handleWidgetVote(req, env) {
  const parsed = await readSafeJson(req, 4096);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const wid = cleanStr(parsed.data?.widget_id || "poll", 64);
  const opt = cleanStr(parsed.data?.option_id, 80);
  if (!wid || !opt) return json({ ok: false, error: "widget_id and option_id required" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO widget_votes (widget_id, option_id, country, device) VALUES (?, ?, ?, ?)").bind(wid, opt, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, ?, 'widget', 'Directo', ?, ?, 'poll_vote')").bind(wid, `Encuesta: ${opt}`, device, country),
  ]);
  const votesRes = await env.DB.prepare("SELECT option_id, COUNT(*) AS votes FROM widget_votes WHERE widget_id = ? GROUP BY option_id").bind(wid).all();
  const counts = {};
  let total = 0;
  for (const r of votesRes.results || []) {
    const c = Number(r.votes || 0);
    counts[r.option_id] = c;
    total += c;
  }
  return json({ ok: true, poll: { counts, total } });
}

async function handleWidgetSpin(req, env) {
  const parsed = await readSafeJson(req, 4096);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const wid = cleanStr(parsed.data?.widget_id || "wheel", 64);
  const prize = cleanStr(parsed.data?.prize, 80);
  if (!wid || !prize) return json({ ok: false, error: "widget_id and prize required" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO wheel_spins (widget_id, prize, country, device) VALUES (?, ?, ?, ?)").bind(wid, prize, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, ?, 'widget', 'Directo', ?, ?, 'wheel_spin')").bind(wid, `Ruleta: ${prize}`, device, country),
  ]);
  return json({ ok: true, prize });
}

async function handleWidgetQa(req, env) {
  const parsed = await readSafeJson(req, 4096);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const wid = cleanStr(parsed.data?.widget_id || "qa", 64);
  const message = cleanStr(parsed.data?.message, 240);
  if (!message || message.length < 2) return json({ ok: false, error: "Mensaje muy corto" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO qa_messages (widget_id, message, country, device) VALUES (?, ?, ?, ?)").bind(wid, message, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, 'Pregunta anónima', 'widget', 'Directo', ?, ?, 'qa_message')").bind(wid, device, country),
  ]);
  return json({ ok: true });
}

async function handleWidgetSubscribe(req, env) {
  const parsed = await readSafeJson(req, 4096);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const wid = cleanStr(parsed.data?.widget_id || "newsletter", 64);
  const contact = cleanStr(parsed.data?.contact, 120);
  if (!contact || contact.length < 4) return json({ ok: false, error: "Contacto inválido" }, 400);
  const { device, country } = metaFrom(req);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO subscribers (widget_id, contact, country, device) VALUES (?, ?, ?, ?)").bind(wid, contact, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, 'Suscripción', 'widget', 'Directo', ?, ?, 'subscribe')").bind(wid, device, country),
  ]);
  return json({ ok: true });
}

async function handleAnalytics(req, env) {
  const range = cleanStr(new URL(req.url).searchParams.get("range") || "all", 8);
  const since = getSinceIso(range);
  const wc = since ? "WHERE created_at >= ?" : "";
  const wa = since ? "AND created_at >= ?" : "";
  const args = since ? [since] : [];
  const todayIso = new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString();

  const [sr, tr, dr, lr, gr, rr, devr, cr, rec, qaRes, subRes, spinRes, pollRes] = await env.DB.batch([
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

  const s = sr.results?.[0] || {};
  const t = tr.results?.[0] || {};
  const v = Number(s.views || 0);
  const c = Number(s.clicks || 0);

  return json({
    ok: true,
    range,
    generated_at: new Date().toISOString(),
    summary: {
      views: v,
      clicks: c,
      ctr: v > 0 ? Number(((c / v) * 100).toFixed(1)) : 0,
      reactions: Number(s.reactions || 0),
      views_today: Number(t.views_today || 0),
      clicks_today: Number(t.clicks_today || 0),
    },
    daily: (dr.results || []).reverse(),
    links: lr.results || [],
    grids: gr.results || [],
    referrers: rr.results || [],
    devices: devr.results || [],
    countries: cr.results || [],
    recent: rec.results || [],
    qa: qaRes.results || [],
    subscribers: subRes.results || [],
    spins: spinRes.results || [],
    poll: pollRes.results || [],
  });
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    try {
      if (path === "/api/bio" && req.method === "GET") return await handleGetBio(env);
      if (path === "/api/bio/save" && req.method === "POST") return await handleSaveBio(req, env);
      if (path === "/api/track" && req.method === "POST") return await handleTrack(req, env);
      if (path === "/api/widget/state" && req.method === "GET") return await handleWidgetState(req, env);
      if (path === "/api/widget/vote" && req.method === "POST") return await handleWidgetVote(req, env);
      if (path === "/api/widget/spin" && req.method === "POST") return await handleWidgetSpin(req, env);
      if (path === "/api/widget/qa" && req.method === "POST") return await handleWidgetQa(req, env);
      if (path === "/api/widget/subscribe" && req.method === "POST") return await handleWidgetSubscribe(req, env);
      if (path === "/api/analytics" && req.method === "GET") return await handleAnalytics(req, env);

      if (path === "/koorzha" || path === "/koorzha/") {
        return env.ASSETS.fetch(new Request(new URL("/bio.html", req.url), req));
      }
      if (path === "/analytics" || path === "/analytics/") {
        return env.ASSETS.fetch(new Request(new URL("/analytics.html", req.url), req));
      }
      return env.ASSETS.fetch(req);
    } catch (err) {
      console.error(JSON.stringify({ msg: "worker_error", path, error: String(err) }));
      return json({ ok: false, error: "Internal server error" }, 500);
    }
  },
};
