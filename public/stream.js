(function () {
  const STORAGE_KEY = "minibio_stream_key";
  let key = localStorage.getItem(STORAGE_KEY) || "";

  const lockEl = document.getElementById("st-lock");
  const appEl = document.getElementById("st-app");
  const errEl = document.getElementById("st-lock-err");
  const toastEl = document.getElementById("st-toast");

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
  }

  function renderLinks() {
    const origin = location.origin;
    const enc = encodeURIComponent(key);
    const list = [
      { name: "Alertas", url: `${origin}/overlay/alerts?key=${enc}` },
      { name: "Meta", url: `${origin}/overlay/goal?key=${enc}` },
      { name: "Contador", url: `${origin}/overlay/counter?key=${enc}` },
      { name: "Ruleta", url: `${origin}/overlay/wheel?key=${enc}` },
    ];
    const wrap = document.getElementById("overlay-links");
    wrap.innerHTML = list.map((it) => `
      <div class="st-copy-row">
        <strong>${it.name}</strong>
        <code>${it.url}</code>
        <button type="button" class="st-btn st-btn-ghost" data-copy="${it.url}">Copiar</button>
        <a class="st-btn st-btn-ghost" href="${it.url}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Abrir</a>
      </div>`).join("");
    wrap.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => {
      navigator.clipboard?.writeText(b.dataset.copy).catch(() => {});
      toast("URL de overlay copiada");
    }));

    const wh = `${origin}/api/stream/event?key=${enc}`;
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

  document.getElementById("st-logout-btn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    key = "";
    lockEl.hidden = false;
    appEl.hidden = true;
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
    if (data.ok) { toast("¡Alerta enviada al overlay!"); }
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
