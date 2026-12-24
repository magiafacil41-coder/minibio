(function () {
  const STORAGE_KEY = "minibio_stream_key";
  const DEFAULT_LAYOUT = {
    res: "1080x1920",
    elements: {
      alerts: { x: 50, y: 20, scale: 1, visible: true, label: "🚨 Alertas" },
      goal: { x: 50, y: 84, scale: 1, visible: true, label: "🎯 Meta" },
      counter: { x: 82, y: 12, scale: 1, visible: true, label: "🔢 Contador" },
      wheel: { x: 50, y: 50, scale: 1, visible: true, label: "🎡 Ruleta" },
    },
  };

  let key = localStorage.getItem(STORAGE_KEY) || "";
  let layout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  let draggingEl = null;

  const lockEl = document.getElementById("st-lock");
  const appEl = document.getElementById("st-app");
  const errEl = document.getElementById("st-lock-err");
  const toastEl = document.getElementById("st-toast");
  const savePill = document.getElementById("st-save-pill");
  const stageEl = document.getElementById("st-stage");
  const resSel = document.getElementById("cv-res");

  const toast = (m) => { toastEl.textContent = m; toastEl.hidden = false; setTimeout(() => (toastEl.hidden = true), 1600); };

  async function api(path, method = "GET", body) {
    const res = await fetch(path, {
      method,
      headers: { "content-type": "application/json", "x-stream-key": key },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) throw new Error("unauthorized");
    return res.json();
  }

  function mergeLayout(incoming) {
    const base = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
    if (!incoming || typeof incoming !== "object") return base;
    if (typeof incoming.res === "string") base.res = incoming.res;
    if (incoming.elements && typeof incoming.elements === "object") {
      for (const k of Object.keys(base.elements)) {
        const src = incoming.elements[k];
        if (!src) continue;
        base.elements[k].x = Math.max(5, Math.min(95, Number(src.x ?? base.elements[k].x)));
        base.elements[k].y = Math.max(5, Math.min(95, Number(src.y ?? base.elements[k].y)));
        base.elements[k].scale = Math.max(0.5, Math.min(1.8, Number(src.scale ?? 1)));
        base.elements[k].visible = src.visible !== false;
      }
    }
    return base;
  }

  function renderCanvas() {
    stageEl.dataset.res = layout.res || "1080x1920";
    resSel.value = layout.res || "1080x1920";
    for (const [id, cfg] of Object.entries(layout.elements)) {
      const node = stageEl.querySelector(`[data-el="${id}"]`);
      if (!node) continue;
      node.style.left = `${cfg.x}%`;
      node.style.top = `${cfg.y}%`;
      node.style.transform = `translate(-50%, -50%) scale(${cfg.scale})`;
      node.classList.toggle("is-off", !cfg.visible);
    }
    const layers = document.getElementById("st-layers");
    layers.innerHTML = Object.entries(layout.elements).map(([id, cfg]) => `
      <div class="st-layer-row">
        <div class="st-layer-top">
          <label><input type="checkbox" data-vis="${id}" ${cfg.visible ? "checked" : ""}/> ${cfg.label}</label>
          <span class="st-layer-coords">${Math.round(cfg.x)}% , ${Math.round(cfg.y)}%</span>
        </div>
        <label class="st-hint">Tamaño: ${Math.round(cfg.scale * 100)}%</label>
        <input type="range" min="0.5" max="1.6" step="0.05" value="${cfg.scale}" data-scl="${id}" />
      </div>`).join("");

    layers.querySelectorAll("[data-vis]").forEach((cb) => cb.addEventListener("change", () => {
      layout.elements[cb.dataset.vis].visible = cb.checked;
      renderCanvas();
    }));
    layers.querySelectorAll("[data-scl]").forEach((rng) => rng.addEventListener("input", () => {
      layout.elements[rng.dataset.scl].scale = Number(rng.value);
      const node = stageEl.querySelector(`[data-el="${rng.dataset.scl}"]`);
      if (node) node.style.transform = `translate(-50%, -50%) scale(${rng.value})`;
    }));
  }

  // Pointer drag inside stage (works on mouse & touch)
  stageEl.querySelectorAll(".st-draggable").forEach((node) => {
    node.addEventListener("pointerdown", (e) => {
      draggingEl = node.dataset.el;
      node.setPointerCapture(e.pointerId);
    });
    node.addEventListener("pointermove", (e) => {
      if (draggingEl !== node.dataset.el) return;
      const r = stageEl.getBoundingClientRect();
      const x = Math.max(5, Math.min(95, ((e.clientX - r.left) / r.width) * 100));
      const y = Math.max(5, Math.min(95, ((e.clientY - r.top) / r.height) * 100));
      layout.elements[draggingEl].x = Number(x.toFixed(1));
      layout.elements[draggingEl].y = Number(y.toFixed(1));
      node.style.left = `${x}%`;
      node.style.top = `${y}%`;
    });
    node.addEventListener("pointerup", () => {
      if (!draggingEl) return;
      draggingEl = null;
      renderCanvas();
    });
  });

  resSel.addEventListener("change", () => {
    layout.res = resSel.value;
    renderCanvas();
  });

  document.getElementById("cv-save-btn").addEventListener("click", async () => {
    savePill.textContent = "Guardando…";
    const data = await api("/api/stream/layout", "POST", { layout });
    if (data.ok) {
      layout = mergeLayout(data.state.layout);
      renderCanvas();
      savePill.textContent = "Posiciones guardadas ✓";
      toast("Layout guardado en vivo ✓");
    }
  });

  function renderState(s) {
    if (!s) return;
    document.getElementById("goal-title").value = s.goal_title || "";
    document.getElementById("goal-current").value = Number(s.goal_current || 0);
    document.getElementById("goal-target").value = Number(s.goal_target || 100);
    const pct = Math.min(100, Math.round((Number(s.goal_current || 0) / Math.max(1, Number(s.goal_target || 1))) * 100));
    document.getElementById("goal-pct").textContent = `${pct}%`;
    document.getElementById("goal-bar").style.width = `${pct}%`;

    document.getElementById("ctr-title").value = s.counter_title || "";
    document.getElementById("ctr-value").value = Number(s.counter_value || 0);
    document.getElementById("ctr-big").textContent = String(s.counter_value || 0);

    document.getElementById("wh-prizes").value = (s.wheel_prizes || []).join("\n");
    document.getElementById("wh-last").textContent = `Último premio: ${s.wheel_last_prize || "—"}`;

    if (s.layout) {
      layout = mergeLayout(s.layout);
      renderCanvas();
    }
  }

  function renderLinks() {
    const enc = encodeURIComponent(key);
    const master = `${location.origin}/overlay/all?key=${enc}`;
    document.getElementById("master-overlay-url").textContent = master;
    document.getElementById("open-master-link").href = master;
    document.getElementById("copy-master-btn").onclick = () => {
      navigator.clipboard?.writeText(master).catch(() => {});
      toast("Link único copiado ✓");
    };
    const wh = `${location.origin}/api/stream/event?key=${enc}`;
    document.getElementById("webhook-url").textContent = wh;
    document.getElementById("copy-webhook-btn").onclick = () => {
      navigator.clipboard?.writeText(wh).catch(() => {});
      toast("Webhook copiado");
    };
  }

  async function enter() {
    try {
      const data = await api("/api/stream/state");
      if (!data.ok) throw new Error("unauthorized");
      localStorage.setItem(STORAGE_KEY, key);
      lockEl.hidden = true;
      appEl.hidden = false;
      errEl.hidden = true;
      renderState(data.state);
      renderLinks();
    } catch {
      lockEl.hidden = false;
      appEl.hidden = true;
      if (key) { errEl.textContent = "Clave incorrecta."; errEl.hidden = false; }
    }
  }

  document.getElementById("st-login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    key = document.getElementById("st-key-input").value.trim();
    enter();
  });

  document.getElementById("st-logout-btn").addEventListener("click", async () => {
    localStorage.removeItem(STORAGE_KEY);
    key = "";
    try { await fetch("/api/stream/logout", { method: "POST" }); } catch {}
    location.reload();
  });

  async function saveGoal(delta) {
    const title = document.getElementById("goal-title").value.trim();
    const cur = Number(document.getElementById("goal-current").value || 0) + (delta || 0);
    const target = Math.max(1, Number(document.getElementById("goal-target").value || 100));
    const data = await api("/api/stream/goal", "POST", { title, current: Math.max(0, cur), target });
    if (data.ok) { renderState(data.state); toast("Meta actualizada ✓"); }
  }
  document.getElementById("goal-save-btn").addEventListener("click", () => saveGoal(0));
  document.querySelectorAll("[data-gdelta]").forEach((b) => b.addEventListener("click", () => saveGoal(Number(b.dataset.gdelta))));

  async function saveCounter(val, isDelta) {
    const title = document.getElementById("ctr-title").value.trim();
    const next = isDelta ? Number(document.getElementById("ctr-value").value || 0) + val : val;
    const data = await api("/api/stream/counter", "POST", { title, value: next });
    if (data.ok) { renderState(data.state); toast("Contador actualizado ✓"); }
  }
  document.getElementById("ctr-save-btn").addEventListener("click", () => saveCounter(Number(document.getElementById("ctr-value").value || 0), false));
  document.getElementById("ctr-reset-btn").addEventListener("click", () => saveCounter(0, false));
  document.querySelectorAll("[data-cdelta]").forEach((b) => b.addEventListener("click", () => saveCounter(Number(b.dataset.cdelta), true)));

  document.getElementById("alert-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("al-title").value.trim();
    const message = document.getElementById("al-msg").value.trim();
    const data = await api("/api/stream/alert", "POST", { title, message });
    if (data.ok) toast("¡Alerta enviada!");
  });

  const getPrizes = () => document.getElementById("wh-prizes").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
  document.getElementById("wh-save-btn").addEventListener("click", async () => {
    const data = await api("/api/stream/wheel", "POST", { action: "save", prizes: getPrizes() });
    if (data.ok) { renderState(data.state); toast("Premios guardados ✓"); }
  });
  document.getElementById("wh-spin-btn").addEventListener("click", async () => {
    const data = await api("/api/stream/wheel", "POST", { action: "spin", prizes: getPrizes() });
    if (data.ok) { renderState(data.state); toast(`Girando → ${data.state.wheel_last_prize}`); }
  });

  if (key) enter();
})();
