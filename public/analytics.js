(function () {
  const GRID_NAMES = {
    bento: "Bento Grid",
    list: "Lista clásica",
    grid2: "Grid 2×2",
    grid3: "Grid 3×1",
    widget: "Widget",
  };

  const EVENT_NAMES = {
    page_view: "Visita",
    link_click: "Clic",
    reaction: "Interacción",
  };

  let currentRange = "all";

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderBarList(el, items, labelKey, valueKey, extraFn) {
    if (!el) return;
    if (!items || !items.length) {
      el.innerHTML = `<p class="empty-msg">Sin datos en este rango.</p>`;
      return;
    }
    const max = Math.max(...items.map((i) => Number(i[valueKey] || 0)), 1);
    const total = items.reduce((acc, i) => acc + Number(i[valueKey] || 0), 0) || 1;
    el.innerHTML = items
      .map((item) => {
        const val = Number(item[valueKey] || 0);
        const pctWidth = Math.round((val / max) * 100);
        const share = Math.round((val / total) * 100);
        const label = esc(extraFn ? extraFn(item) : item[labelKey]);
        return `
          <div class="bar-item">
            <div class="bar-row">
              <span>${label}</span>
              <span>${val} (${share}%)</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pctWidth}%"></div>
            </div>
          </div>`;
      })
      .join("");
  }

  function renderDaily(daily) {
    const el = document.getElementById("daily-chart");
    if (!el) return;
    if (!daily || !daily.length) {
      el.innerHTML = `<p class="empty-msg">Todavía no hay actividad registrada.</p>`;
      return;
    }
    const max = Math.max(
      ...daily.map((d) => Math.max(Number(d.views || 0), Number(d.clicks || 0))),
      1
    );
    el.innerHTML = daily
      .map((d) => {
        const v = Number(d.views || 0);
        const c = Number(d.clicks || 0);
        const vh = Math.max(Math.round((v / max) * 124), v > 0 ? 6 : 2);
        const ch = Math.max(Math.round((c / max) * 124), c > 0 ? 6 : 2);
        const shortDay = esc(String(d.day || "").slice(5));
        return `
          <div class="day-col" title="${esc(d.day)} — ${v} visitas, ${c} clics">
            <div class="day-bars">
              <div class="bar-v" style="height:${vh}px"></div>
              <div class="bar-c" style="height:${ch}px"></div>
            </div>
            <span class="day-label">${shortDay}</span>
          </div>`;
      })
      .join("");
  }

  function renderRecent(recent) {
    const body = document.getElementById("recent-body");
    if (!body) return;
    if (!recent || !recent.length) {
      body.innerHTML = `<tr><td colspan="7" class="empty-msg">Sin interacciones todavía.</td></tr>`;
      return;
    }
    body.innerHTML = recent
      .map((row) => {
        const t = String(row.created_at || "").replace("T", " ").slice(5, 16);
        return `
          <tr>
            <td>${esc(EVENT_NAMES[row.event_type] || row.event_type)}</td>
            <td>${esc(row.link_label || "—")}</td>
            <td>${esc(GRID_NAMES[row.grid_type] || "—")}</td>
            <td>${esc(row.referrer || "Directo")}</td>
            <td>${esc(row.device || "Desktop")}</td>
            <td>${esc(row.country || "XX")}</td>
            <td>${esc(t)}</td>
          </tr>`;
      })
      .join("");
  }

  async function loadAnalytics(range) {
    try {
      const res = await fetch(`/api/analytics?range=${encodeURIComponent(range)}`);
      const data = await res.json();
      if (!data.ok) return;

      document.getElementById("kpi-views").textContent = data.summary.views;
      document.getElementById("kpi-views-today").textContent = `Hoy: ${data.summary.views_today}`;
      document.getElementById("kpi-clicks").textContent = data.summary.clicks;
      document.getElementById("kpi-clicks-today").textContent = `Hoy: ${data.summary.clicks_today}`;
      document.getElementById("kpi-ctr").textContent = `${data.summary.ctr}%`;
      document.getElementById("kpi-reactions").textContent = data.summary.reactions;

      const updated = document.getElementById("updated-at");
      if (updated) {
        updated.textContent = `Act: ${String(data.generated_at).slice(11, 19)} UTC`;
      }

      renderDaily(data.daily);
      renderBarList(document.getElementById("top-links"), data.links, "label", "clicks", (i) => {
        const g = GRID_NAMES[i.grid_type] || i.grid_type;
        return `${i.label} · ${g}`;
      });
      renderBarList(document.getElementById("grid-stats"), data.grids, "grid_type", "clicks", (i) => {
        return GRID_NAMES[i.grid_type] || i.grid_type;
      });
      renderBarList(document.getElementById("referrers-list"), data.referrers, "source", "views");
      renderBarList(document.getElementById("devices-list"), data.devices, "device", "count");
      renderBarList(document.getElementById("poll-stats"), data.poll, "option_id", "votes");

      const countriesEl = document.getElementById("countries-list");
      if (countriesEl) {
        countriesEl.innerHTML = (data.countries || []).length
          ? data.countries
              .map((c) => `<span class="stat-chip">${esc(c.country)}: ${Number(c.count)}</span>`)
              .join("")
          : `<span class="empty-msg">Sin países aún.</span>`;
      }

      renderRecent(data.recent);
    } catch {
      const body = document.getElementById("recent-body");
      if (body) {
        body.innerHTML = `<tr><td colspan="7" class="empty-msg">Error al cargar métricas.</td></tr>`;
      }
    }
  }

  document.querySelectorAll(".range-btn[data-range]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentRange = btn.dataset.range || "all";
      document
        .querySelectorAll(".range-btn[data-range]")
        .forEach((b) => b.classList.toggle("active", b === btn));
      loadAnalytics(currentRange);
    });
  });

  const refreshBtn = document.getElementById("refresh-btn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => loadAnalytics(currentRange));
  }

  loadAnalytics(currentRange);
})();
