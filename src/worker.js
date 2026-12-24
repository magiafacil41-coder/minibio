const ALLOWED_EVENTS = new Set(["page_view", "link_click", "reaction"]);
const ALLOWED_GRIDS = new Set(["bento", "list", "grid2", "grid3", "widget", ""]);
const ALLOWED_POLL_OPTIONS = new Set(["videos", "streams", "tutoriales", "recursos"]);
const ALLOWED_BLOCK_TYPES = new Set(["header", "links", "images", "followers", "divider", "text"]);

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function cleanStr(value, max = 120) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function detectDevice(userAgent = "") {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return "Tablet";
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/.test(ua)) return "Mobile";
  return "Desktop";
}

function normalizeReferrer(rawRef, utmRef) {
  const ref = cleanStr(utmRef || rawRef || "", 120).toLowerCase();
  if (!ref) return "Directo";
  try {
    if (ref.startsWith("http://") || ref.startsWith("https://")) {
      const host = new URL(ref).hostname.replace(/^www\./, "");
      if (host.includes("instagram") || host === "l.instagram.com") return "Instagram";
      if (host.includes("tiktok")) return "TikTok";
      if (host.includes("youtube") || host === "youtu.be") return "YouTube";
      if (host.includes("twitter") || host === "x.com" || host === "t.co") return "X / Twitter";
      if (host.includes("twitch")) return "Twitch";
      if (host.includes("facebook") || host.includes("fb.")) return "Facebook";
      if (host.includes("google")) return "Google";
      if (host.includes("koorzha.workers.dev")) return "Directo";
      return host.slice(0, 40);
    }
  } catch {}
  const map = {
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
    bio: "Directo",
  };
  return map[ref] || ref.slice(0, 40);
}

async function readSafeJson(request, maxBytes = 65536) {
  const len = Number(request.headers.get("content-length") || "0");
  if (len > maxBytes) return { error: "Payload too large", status: 413 };
  const text = await request.text();
  if (text.length > maxBytes) return { error: "Payload too large", status: 413 };
  try {
    return { data: text ? JSON.parse(text) : {} };
  } catch {
    return { error: "Invalid JSON", status: 400 };
  }
}

function getSinceIso(range) {
  const now = Date.now();
  if (range === "1d") return new Date(now - 86400000).toISOString();
  if (range === "7d") return new Date(now - 7 * 86400000).toISOString();
  if (range === "30d") return new Date(now - 30 * 86400000).toISOString();
  return null;
}

async function handleGetBio(env) {
  const [pagesRes, blocksRes] = await env.DB.batch([
    env.DB.prepare("SELECT id, slug, title, sort_order, is_visible FROM bio_pages ORDER BY sort_order ASC"),
    env.DB.prepare("SELECT id, page_id, type, label, is_visible, sort_order, data_json FROM bio_blocks ORDER BY sort_order ASC"),
  ]);

  const pages = (pagesRes.results || []).map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    sort_order: Number(p.sort_order || 0),
    is_visible: Number(p.is_visible) ? 1 : 0,
  }));

  const blocks = (blocksRes.results || []).map((b) => {
    let data = {};
    try {
      data = JSON.parse(b.data_json || "{}");
    } catch {}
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

async function handleSaveBio(request, env) {
  const parsed = await readSafeJson(request, 131072);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);

  const pages = Array.isArray(parsed.data?.pages) ? parsed.data.pages.slice(0, 20) : [];
  const blocks = Array.isArray(parsed.data?.blocks) ? parsed.data.blocks.slice(0, 100) : [];

  if (!pages.length) {
    return json({ ok: false, error: "At least one page is required" }, 400);
  }

  const stmts = [
    env.DB.prepare("DELETE FROM bio_blocks"),
    env.DB.prepare("DELETE FROM bio_pages"),
  ];

  const validPageIds = new Set();
  pages.forEach((p, idx) => {
    const id = cleanStr(p.id, 64);
    const title = cleanStr(p.title, 60) || "Página";
    const slug = cleanStr(p.slug || id, 64).toLowerCase().replace(/[^a-z0-9-_]/g, "") || `page-${idx}`;
    if (!id) return;
    validPageIds.add(id);
    stmts.push(
      env.DB.prepare(
        "INSERT INTO bio_pages (id, slug, title, sort_order, is_visible) VALUES (?, ?, ?, ?, ?)"
      ).bind(id, `${slug}`, title, idx, p.is_visible ? 1 : 0)
    );
  });

  blocks.forEach((b, idx) => {
    const id = cleanStr(b.id, 64);
    const pageId = cleanStr(b.page_id, 64);
    const type = cleanStr(b.type, 24);
    if (!id || !validPageIds.has(pageId) || !ALLOWED_BLOCK_TYPES.has(type)) return;
    const label = cleanStr(b.label, 60) || type;
    const sortOrder = Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : idx;
    const dataJson = JSON.stringify(b.data && typeof b.data === "object" ? b.data : {}).slice(0, 8192);
    stmts.push(
      env.DB.prepare(
        "INSERT INTO bio_blocks (id, page_id, type, label, is_visible, sort_order, data_json) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).bind(id, pageId, type, label, b.is_visible ? 1 : 0, sortOrder, dataJson)
    );
  });

  await env.DB.batch(stmts);
  return json({ ok: true, saved_pages: validPageIds.size, saved_blocks: blocks.length });
}

async function handleTrack(request, env) {
  const parsed = await readSafeJson(request, 4096);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);

  const body = parsed.data || {};
  const eventType = cleanStr(body.event_type, 32);
  if (!ALLOWED_EVENTS.has(eventType)) return json({ ok: false, error: "Invalid event_type" }, 400);
  const gridType = cleanStr(body.grid_type, 24);
  if (!ALLOWED_GRIDS.has(gridType)) return json({ ok: false, error: "Invalid grid_type" }, 400);

  const linkId = cleanStr(body.link_id, 64) || null;
  const linkLabel = cleanStr(body.link_label, 80) || null;
  const meta = cleanStr(body.meta, 120) || null;
  const referrer = normalizeReferrer(body.referrer, body.utm_source);
  const device = detectDevice(request.headers.get("user-agent") || "");
  const country = cleanStr(request.cf?.country || "XX", 8).toUpperCase() || "XX";

  await env.DB.prepare(
    "INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(eventType, linkId, linkLabel, gridType || null, referrer, device, country, meta).run();

  return json({ ok: true });
}

async function handleGetWidgets(env) {
  const [likesRes, pollRes] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS total FROM events WHERE event_type = 'reaction'"),
    env.DB.prepare("SELECT option_id, COUNT(*) AS votes FROM widget_votes WHERE widget_id = 'content_poll' GROUP BY option_id"),
  ]);
  const likes = Number(likesRes.results?.[0]?.total || 0);
  const pollCounts = { videos: 0, streams: 0, tutoriales: 0, recursos: 0 };
  let totalVotes = 0;
  for (const row of pollRes.results || []) {
    if (ALLOWED_POLL_OPTIONS.has(row.option_id)) {
      const c = Number(row.votes || 0);
      pollCounts[row.option_id] = c;
      totalVotes += c;
    }
  }
  return json({ ok: true, likes, poll: { counts: pollCounts, total: totalVotes } });
}

async function handleVote(request, env) {
  const parsed = await readSafeJson(request, 4096);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const optionId = cleanStr(parsed.data?.option_id, 32);
  if (!ALLOWED_POLL_OPTIONS.has(optionId)) return json({ ok: false, error: "Invalid option_id" }, 400);
  const device = detectDevice(request.headers.get("user-agent") || "");
  const country = cleanStr(request.cf?.country || "XX", 8).toUpperCase() || "XX";
  await env.DB.batch([
    env.DB.prepare("INSERT INTO widget_votes (widget_id, option_id, country, device) VALUES ('content_poll', ?, ?, ?)").bind(optionId, country, device),
    env.DB.prepare("INSERT INTO events (event_type, link_id, link_label, grid_type, referrer, device, country, meta) VALUES ('reaction', ?, ?, 'widget', 'Directo', ?, ?, 'poll_vote')").bind(`poll_${optionId}`, `Encuesta: ${optionId}`, device, country),
  ]);
  return handleGetWidgets(env);
}

async function handleAnalytics(request, env) {
  const url = new URL(request.url);
  const range = cleanStr(url.searchParams.get("range") || "all", 8);
  const sinceIso = getSinceIso(range);
  const wc = sinceIso ? "WHERE created_at >= ?" : "";
  const wa = sinceIso ? "AND created_at >= ?" : "";
  const args = sinceIso ? [sinceIso] : [];
  const todayIso = new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString();

  const [summaryRes, todayRes, dailyRes, linksRes, gridsRes, referrersRes, devicesRes, countriesRes, pollRes, recentRes] = await env.DB.batch([
    env.DB.prepare(`SELECT SUM(CASE WHEN event_type='page_view' THEN 1 ELSE 0 END) AS views, SUM(CASE WHEN event_type='link_click' THEN 1 ELSE 0 END) AS clicks, SUM(CASE WHEN event_type='reaction' THEN 1 ELSE 0 END) AS reactions FROM events ${wc}`).bind(...args),
    env.DB.prepare("SELECT SUM(CASE WHEN event_type='page_view' THEN 1 ELSE 0 END) AS views_today, SUM(CASE WHEN event_type='link_click' THEN 1 ELSE 0 END) AS clicks_today FROM events WHERE created_at >= ?").bind(todayIso),
    env.DB.prepare(`SELECT substr(created_at,1,10) AS day, SUM(CASE WHEN event_type='page_view' THEN 1 ELSE 0 END) AS views, SUM(CASE WHEN event_type='link_click' THEN 1 ELSE 0 END) AS clicks FROM events ${wc} GROUP BY day ORDER BY day DESC LIMIT 14`).bind(...args),
    env.DB.prepare(`SELECT link_id, COALESCE(link_label, link_id) AS label, COALESCE(grid_type,'list') AS grid_type, COUNT(*) AS clicks FROM events WHERE event_type='link_click' AND link_id IS NOT NULL ${wa} GROUP BY link_id, label, grid_type ORDER BY clicks DESC LIMIT 20`).bind(...args),
    env.DB.prepare(`SELECT COALESCE(grid_type,'list') AS grid_type, COUNT(*) AS clicks FROM events WHERE event_type='link_click' ${wa} GROUP BY grid_type ORDER BY clicks DESC`).bind(...args),
    env.DB.prepare(`SELECT COALESCE(referrer,'Directo') AS source, COUNT(*) AS views FROM events WHERE event_type='page_view' ${wa} GROUP BY source ORDER BY views DESC LIMIT 10`).bind(...args),
    env.DB.prepare(`SELECT COALESCE(device,'Desktop') AS device, COUNT(*) AS count FROM events WHERE event_type='page_view' ${wa} GROUP BY device ORDER BY count DESC`).bind(...args),
    env.DB.prepare(`SELECT COALESCE(country,'XX') AS country, COUNT(*) AS count FROM events WHERE event_type='page_view' ${wa} GROUP BY country ORDER BY count DESC LIMIT 10`).bind(...args),
    env.DB.prepare(`SELECT option_id, COUNT(*) AS votes FROM widget_votes WHERE widget_id='content_poll' ${wa} GROUP BY option_id ORDER BY votes DESC`).bind(...args),
    env.DB.prepare(`SELECT event_type, link_label, grid_type, referrer, device, country, created_at FROM events ${wc} ORDER BY id DESC LIMIT 20`).bind(...args),
  ]);

  const s = summaryRes.results?.[0] || {};
  const t = todayRes.results?.[0] || {};
  const views = Number(s.views || 0);
  const clicks = Number(s.clicks || 0);
  const reactions = Number(s.reactions || 0);
  const ctr = views > 0 ? Number(((clicks / views) * 100).toFixed(1)) : 0;

  return json({
    ok: true,
    range,
    generated_at: new Date().toISOString(),
    summary: { views, clicks, ctr, reactions, views_today: Number(t.views_today || 0), clicks_today: Number(t.clicks_today || 0) },
    daily: (dailyRes.results || []).reverse(),
    links: linksRes.results || [],
    grids: gridsRes.results || [],
    referrers: referrersRes.results || [],
    devices: devicesRes.results || [],
    countries: countriesRes.results || [],
    poll: pollRes.results || [],
    recent: recentRes.results || [],
  });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    try {
      if (path === "/api/bio" && request.method === "GET") return await handleGetBio(env);
      if (path === "/api/bio/save" && request.method === "POST") return await handleSaveBio(request, env);
      if (path === "/api/track" && request.method === "POST") return await handleTrack(request, env);
      if (path === "/api/widgets" && request.method === "GET") return await handleGetWidgets(env);
      if (path === "/api/vote" && request.method === "POST") return await handleVote(request, env);
      if (path === "/api/analytics" && request.method === "GET") return await handleAnalytics(request, env);

      if (path === "/koorzha" || path === "/koorzha/") {
        return env.ASSETS.fetch(new Request(new URL("/bio.html", request.url), request));
      }
      if (path === "/analytics" || path === "/analytics/") {
        return env.ASSETS.fetch(new Request(new URL("/analytics.html", request.url), request));
      }
      return env.ASSETS.fetch(request);
    } catch (err) {
      console.error(JSON.stringify({ msg: "worker_error", path, error: String(err) }));
      return json({ ok: false, error: "Internal server error" }, 500);
    }
  },
};
