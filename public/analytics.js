(function () {
  const G = { bento: "Bento / Destacado", list: "Lista clásica", grid2: "Grid 2×2", grid3: "Grid 3×1", widget: "Widget" };
  const E = { page_view: "Visita", link_click: "Clic", reaction: "Interacción" };
  let rng = "all";
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function bars(el, items, lk, vk, fn) {
    if (!el) return;
    if (!items || !items.length) { el.innerHTML = `<p class="empty-msg">Sin datos aún.</p>`; return; }
    const max = Math.max(...items.map((i) => Number(i[vk] || 0)), 1);
    const tot = items.reduce((a, i) => a + Number(i[vk] || 0), 0) || 1;
    el.innerHTML = items.map((i) => {
      const v = Number(i[vk] || 0), w = Math.round((v / max) * 100), sh = Math.round((v / tot) * 100);
      return `<div class="bar-item"><div class="bar-row"><span>${esc(fn ? fn(i) : i[lk])}</span><span>${v} (${sh}%)</span></div><div class="bar-track"><div class="bar-fill" style="width:${w}%"></div></div></div>`;
    }).join("");
  }

  function daily(d) {
    const el = document.getElementById("daily-chart");
    if (!el) return;
    if (!d || !d.length) { el.innerHTML = `<p class="empty-msg">Todavía no hay actividad registrada.</p>`; return; }
    const max = Math.max(...d.map((x) => Math.max(Number(x.views || 0), Number(x.clicks || 0))), 1);
    el.innerHTML = d.map((x) => {
      const v = Number(x.views || 0), c = Number(x.clicks || 0);
      return `<div class="day-col"><div class="day-bars"><div class="bar-v" style="height:${Math.max(Math.round((v / max) * 124), v > 0 ? 6 : 2)}px"></div><div class="bar-c" style="height:${Math.max(Math.round((c / max) * 124), c > 0 ? 6 : 2)}px"></div></div><span class="day-label">${esc(String(x.day || "").slice(5))}</span></div>`;
    }).join("");
  }

  function simpleList(el, rows, textFn) {
    if (!el) return;
    if (!rows || !rows.length) { el.innerHTML = `<p class="empty-msg">Sin registros aún.</p>`; return; }
    el.innerHTML = rows.map((r) => `<div class="bar-item" style="padding:.5rem .65rem;border:1px solid rgba(255,255,255,.08);border-radius:10px"><div class="bar-row"><span>${esc(textFn(r))}</span><span>${esc(r.country || "XX")} · ${esc(String(r.created_at || "").replace("T", " ").slice(5, 16))}</span></div></div>`).join("");
  }

  function recent(r) {
    const b = document.getElementById("recent-body");
    if (!b) return;
    if (!r || !r.length) { b.innerHTML = `<tr><td colspan="7" class="empty-msg">Sin interacciones todavía.</td></tr>`; return; }
    b.innerHTML = r.map((x) => `<tr><td>${esc(E[x.event_type] || x.event_type)}</td><td>${esc(x.link_label || "—")}</td><td>${esc(G[x.grid_type] || "—")}</td><td>${esc(x.referrer || "Directo")}</td><td>${esc(x.device || "Desktop")}</td><td>${esc(x.country || "XX")}</td><td>${esc(String(x.created_at || "").replace("T", " ").slice(5, 16))}</td></tr>`).join("");
  }

  async function load(r) {
    try {
      const d = await (await fetch(`/api/analytics?range=${encodeURIComponent(r)}`)).json();
      if (!d.ok) return;
      document.getElementById("kpi-views").textContent = d.summary.views;
      document.getElementById("kpi-views-today").textContent = `Hoy: ${d.summary.views_today}`;
      document.getElementById("kpi-clicks").textContent = d.summary.clicks;
      document.getElementById("kpi-clicks-today").textContent = `Hoy: ${d.summary.clicks_today}`;
      document.getElementById("kpi-ctr").textContent = `${d.summary.ctr}%`;
      document.getElementById("kpi-reactions").textContent = d.summary.reactions;
      const u = document.getElementById("updated-at");
      if (u) u.textContent = `Act: ${String(d.generated_at).slice(11, 19)} UTC`;
      daily(d.daily);
      bars(document.getElementById("top-links"), d.links, "label", "clicks", (i) => `${i.label} · ${G[i.grid_type] || i.grid_type}`);
      bars(document.getElementById("grid-stats"), d.grids, "grid_type", "clicks", (i) => G[i.grid_type] || i.grid_type);
      bars(document.getElementById("referrers-list"), d.referrers, "source", "views");
      bars(document.getElementById("devices-list"), d.devices, "device", "count");
      bars(document.getElementById("poll-stats"), d.poll, "option_id", "votes");
      bars(document.getElementById("spin-stats"), d.spins, "prize", "count");
      simpleList(document.getElementById("qa-list"), d.qa, (x) => x.message);
      simpleList(document.getElementById("sub-list"), d.subscribers, (x) => x.contact);
      const ce = document.getElementById("countries-list");
      if (ce) ce.innerHTML = (d.countries || []).length ? d.countries.map((c) => `<span class="stat-chip">${esc(c.country)}: ${Number(c.count)}</span>`).join("") : `<span class="empty-msg">Sin países aún.</span>`;
      recent(d.recent);
    } catch {}
  }

  document.querySelectorAll(".range-btn[data-range]").forEach((btn) => btn.addEventListener("click", () => {
    rng = btn.dataset.range || "all";
    document.querySelectorAll(".range-btn[data-range]").forEach((x) => x.classList.toggle("active", x === btn));
    load(rng);
  }));
  const rb = document.getElementById("refresh-btn");
  if (rb) rb.addEventListener("click", () => load(rng));
  const lb = document.getElementById("an-lock-btn");
  if (lb) lb.addEventListener("click", async () => {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
    location.reload();
  });
  load(rng);
})();
