(function () {
  const STORAGE_KEY = "minibio_stream_key";
  const DEFAULT_LAYOUT = {
    res: "1080x1920",
    elements: {
      alerts: { x: 50, y: 20, scale: 1, visible: true, label: "🚨 Alertas" },
      goal: { x: 50, y: 84, scale: 1, visible: true, label: "🎯 Meta" },
      counter: { x: 82, y: 12, scale: 1, visible: true, label: "🔢 Contador" },
      wheel: { x: 50, y: 50, scale: 1, visible: true, label: "🎡 Ruleta" },
      poll: { x: 50, y: 68, scale: 1, visible: true, label: "📊 Encuesta" },
    },
  };

  let key = localStorage.getItem(STORAGE_KEY) || "";
  let layout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  let actions = [];
  let events = [];
  let livePoll = { active: false, question: "¿Qué jugamos hoy?", style: "bars", options: [{ cmd: "!1", label: "Minecraft", votes: 0 }, { cmd: "!2", label: "Roblox", votes: 0 }] };
  let draggingEl = null;
  let selectedLayerId = null;
  let layoutSaveTimer = null;
  let miniAngle = 0;

  const toastEl = document.getElementById("st-toast");
  const savePill = document.getElementById("st-save-pill");
  const stageEl = document.getElementById("st-stage");
  const resSel = document.getElementById("cv-res");

  const esc = (s) => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const toast = (m) => { toastEl.textContent = m; toastEl.hidden = false; setTimeout(() => (toastEl.hidden = true), 1800); };

  async function api(path, method = "GET", body) {
    const headers = { "content-type": "application/json" };
    if (key) headers["x-stream-key"] = key;
    const res = await fetch(path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) {
      location.reload();
      throw new Error("unauthorized");
    }
    return res.json();
  }

  function mergeLayout(incoming) {
    const base = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
    if (incoming && typeof incoming === "object") {
      if (typeof incoming.res === "string") base.res = incoming.res;
      if (incoming.elements && typeof incoming.elements === "object") {
        for (const [k, src] of Object.entries(incoming.elements)) {
          if (!src || typeof src !== "object") continue;
          const prev = base.elements[k] || { x: 50, y: 30, scale: 1, visible: true, label: src.label || `⚡ ${k}` };
          base.elements[k] = {
            x: Math.max(5, Math.min(95, Number(src.x ?? prev.x))),
            y: Math.max(5, Math.min(95, Number(src.y ?? prev.y))),
            scale: Math.max(0.4, Math.min(2.0, Number(src.scale ?? prev.scale))),
            visible: src.visible !== false,
            label: DEFAULT_LAYOUT.elements[k] ? DEFAULT_LAYOUT.elements[k].label : (src.label && !src.label.includes("??") ? src.label : prev.label),
          };
        }
      }
    }
    syncActionLayers(base);
    return base;
  }

  function syncActionLayers(targetLayout) {
    const l = targetLayout || layout;
    if (!l.elements) l.elements = {};
    const validActionIds = new Set(actions.map((a) => a.id));
    for (const k of Object.keys(l.elements)) {
      if (!DEFAULT_LAYOUT.elements[k] && !validActionIds.has(k)) {
        delete l.elements[k];
      }
    }
    actions.forEach((a, idx) => {
      if (!l.elements[a.id]) {
        l.elements[a.id] = {
          x: 50,
          y: Math.min(82, 28 + idx * 12),
          scale: 1,
          visible: true,
          label: `⚡ ${a.name}`,
        };
      } else {
        l.elements[a.id].label = `⚡ ${a.name}`;
      }
    });
  }

  function debouncedSaveLayout() {
    savePill.textContent = "Guardando…";
    clearTimeout(layoutSaveTimer);
    layoutSaveTimer = setTimeout(async () => {
      try {
        const d = await api("/api/stream/layout", "POST", { layout });
        if (d.ok) savePill.textContent = "Guardado ✓";
      } catch {}
    }, 380);
  }

  function applyNodeStyle(id) {
    const cfg = layout.elements[id];
    const node = stageEl.querySelector(`[data-el="${id}"]`);
    if (!node || !cfg) return;
    node.style.left = `${cfg.x}%`;
    node.style.top = `${cfg.y}%`;
    node.style.transform = `translate(-50%, -50%) scale(${cfg.scale})`;
    node.classList.toggle("is-off", !cfg.visible);
    node.classList.toggle("is-selected", selectedLayerId === id);
  }

  function bindStageDrag() {
    stageEl.querySelectorAll(".st-draggable").forEach((node) => {
      node.addEventListener("pointerdown", (e) => {
        draggingEl = node.dataset.el;
        selectedLayerId = draggingEl;
        stageEl.querySelectorAll(".st-draggable").forEach((n) => n.classList.toggle("is-selected", n.dataset.el === selectedLayerId));
        node.setPointerCapture(e.pointerId);
      });
      node.addEventListener("pointermove", (e) => {
        if (draggingEl !== node.dataset.el) return;
        const r = stageEl.getBoundingClientRect();
        const x = Math.max(5, Math.min(95, ((e.clientX - r.left) / r.width) * 100));
        const y = Math.max(5, Math.min(95, ((e.clientY - r.top) / r.height) * 100));
        layout.elements[draggingEl].x = Number(x.toFixed(1));
        layout.elements[draggingEl].y = Number(y.toFixed(1));
        applyNodeStyle(draggingEl);
        const coord = document.querySelector(`[data-coord="${draggingEl}"]`);
        if (coord) coord.textContent = `${Math.round(x)}%, ${Math.round(y)}%`;
      });
      node.addEventListener("pointerup", () => {
        if (!draggingEl) return;
        draggingEl = null;
        renderActions();
        debouncedSaveLayout();
      });
    });
  }

  function renderCanvas() {
    syncActionLayers(layout);
    stageEl.dataset.res = layout.res || "1080x1920";
    resSel.value = layout.res || "1080x1920";

    stageEl.innerHTML = Object.entries(layout.elements).map(([id, cfg]) => {
      const isAction = !DEFAULT_LAYOUT.elements[id];
      return `<div class="st-draggable${isAction ? " is-action" : ""}${selectedLayerId === id ? " is-selected" : ""}" data-el="${esc(id)}"><span class="dg-tag">${esc(cfg.label)}</span></div>`;
    }).join("");
    for (const id of Object.keys(layout.elements)) applyNodeStyle(id);
    bindStageDrag();

    const layers = document.getElementById("st-layers");
    layers.innerHTML = Object.entries(layout.elements).map(([id, cfg]) => {
      const isAction = !DEFAULT_LAYOUT.elements[id];
      const delBtn = isAction ? `<button type="button" class="st-ic-btn st-ic-del" style="width:22px;height:22px;font-size:.7rem" data-layer-del="${esc(id)}" title="Eliminar acción">🗑</button>` : "";
      return `
      <div class="st-layer-row" data-layer-row="${esc(id)}">
        <div class="st-layer-top">
          <label><input type="checkbox" data-vis="${esc(id)}" ${cfg.visible ? "checked" : ""}/> ${esc(cfg.label)}</label>
          <div style="display:flex;align-items:center;gap:.35rem">
            <span class="st-layer-coords" data-coord="${esc(id)}">${Math.round(cfg.x)}%, ${Math.round(cfg.y)}%</span>
            ${delBtn}
          </div>
        </div>
        <label class="st-hint">Tamaño: <strong data-scl-lbl="${esc(id)}">${Math.round(cfg.scale * 100)}%</strong></label>
        <input type="range" min="0.4" max="2.0" step="0.05" value="${cfg.scale}" data-scl="${esc(id)}" />
      </div>`;
    }).join("");

    layers.querySelectorAll("[data-layer-del]").forEach((btn) => btn.addEventListener("click", async () => {
      const delId = btn.dataset.layerDel;
      const d = await api("/api/stream/actions/delete", "POST", { id: delId });
      if (d.ok) {
        actions = d.actions;
        delete layout.elements[delId];
        renderCanvas(); renderActions(); renderEvents(); debouncedSaveLayout();
        toast("Capa eliminada");
      }
    }));

    layers.querySelectorAll("[data-vis]").forEach((cb) => cb.addEventListener("change", () => {
      layout.elements[cb.dataset.vis].visible = cb.checked;
      applyNodeStyle(cb.dataset.vis);
      debouncedSaveLayout();
    }));

    layers.querySelectorAll("[data-scl]").forEach((rng) => rng.addEventListener("input", () => {
      const id = rng.dataset.scl;
      const val = Number(rng.value);
      layout.elements[id].scale = val;
      const lbl = layers.querySelector(`[data-scl-lbl="${id}"]`);
      if (lbl) lbl.textContent = `${Math.round(val * 100)}%`;
      applyNodeStyle(id);
      debouncedSaveLayout();
    }));
  }

  function focusLayerOnCanvas(id) {
    selectedLayerId = id;
    stageEl.querySelectorAll(".st-draggable").forEach((n) => n.classList.toggle("is-selected", n.dataset.el === id));
    stageEl.scrollIntoView({ behavior: "smooth", block: "center" });
    toast("Capa seleccionada en el lienzo 📍");
  }

  resSel.addEventListener("change", () => {
    layout.res = resSel.value;
    renderCanvas();
    debouncedSaveLayout();
  });

  document.getElementById("cv-save-btn").addEventListener("click", async () => {
    savePill.textContent = "Guardando…";
    const d = await api("/api/stream/layout", "POST", { layout });
    if (d.ok) {
      layout = mergeLayout(d.state.layout);
      renderCanvas();
      savePill.textContent = "Posiciones guardadas ✓";
      toast("Layout guardado en vivo ✓");
    }
  });

  // Mini wheel preview SVG
  function renderMiniWheel(prizes) {
    const colors = ["#9333ea","#06b6d4","#ec4899","#f59e0b","#10b981","#6366f1","#f43f5e","#0ea5e9"];
    const arr = prizes.length >= 2 ? prizes : ["Saludo", "VIP"];
    const n = arr.length, step = 360 / n;
    let p = "";
    for (let i = 0; i < n; i++) {
      const a1 = ((i * step - 90) * Math.PI) / 180, a2 = (((i + 1) * step - 90) * Math.PI) / 180;
      const x1 = 100 + 95 * Math.cos(a1), y1 = 100 + 95 * Math.sin(a1), x2 = 100 + 95 * Math.cos(a2), y2 = 100 + 95 * Math.sin(a2);
      p += `<path d="M100,100 L${x1.toFixed(1)},${y1.toFixed(1)} A95,95 0 ${step>180?1:0},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${colors[i%colors.length]}" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>`;
    }
    document.getElementById("st-mini-rotor").innerHTML = `<svg viewBox="0 0 200 200" style="width:100%;height:100%">${p}<circle cx="100" cy="100" r="14" fill="#0d0718" stroke="#fff" stroke-width="2"/></svg>`;
  }

  function spinMiniWheel(prizes, winner) {
    const rotor = document.getElementById("st-mini-rotor");
    const idx = Math.max(0, prizes.indexOf(winner));
    const step = 360 / Math.max(prizes.length, 1);
    const targetMod = (360 - (idx + 0.5) * step + 360) % 360;
    const base = miniAngle % 360;
    miniAngle += 1440 + ((targetMod - base + 360) % 360);
    rotor.style.transform = `rotate(${miniAngle}deg)`;
  }

  // Render TikFinity Actions Table
  function renderActions() {
    const q = (document.getElementById("act-search").value || "").toLowerCase();
    const body = document.getElementById("act-tbody");
    const filtered = actions.filter((a) => !q || a.name.toLowerCase().includes(q) || (a.alert_title || "").toLowerCase().includes(q));
    if (!filtered.length) {
      body.innerHTML = `<tr><td colspan="11" style="text-align:center;color:#9aa0b4;padding:1rem">Sin acciones todavía.</td></tr>`;
      return;
    }
    body.innerHTML = filtered.map((a) => {
      const pos = layout.elements[a.id];
      const effects = [];
      if (Number(a.points_delta || 0) !== 0) effects.push(`🎯 ${a.points_delta > 0 ? "+" : ""}${a.points_delta}`);
      if (Number(a.counter_delta || 0) !== 0) effects.push(`🔢 ${a.counter_delta > 0 ? "+" : ""}${a.counter_delta}`);
      if (a.spin_wheel) effects.push("🎡 Ruleta");
      if (a.video_url) effects.push(`Video: ${a.video_url.split("/").pop()}`);
      else if (a.alert_title) effects.push(a.alert_title);
      if (pos) effects.push(`(${Math.round(pos.x)}%, ${Math.round(pos.y)}%)`);
      const desc = effects.join(" · ") || "Alerta";
      return `
        <tr>
          <td>
            <button class="st-ic-btn st-ic-play" title="Probar" data-act-test="${esc(a.id)}">▶</button>
            <button class="st-ic-btn" title="Ubicar en pantalla" data-act-loc="${esc(a.id)}">📍</button>
            <button class="st-ic-btn" title="Editar" data-act-edit="${esc(a.id)}">✎</button>
            <button class="st-ic-btn" title="Duplicar" data-act-dup="${esc(a.id)}">⧉</button>
            <button class="st-ic-btn st-ic-del" title="Eliminar" data-act-del="${esc(a.id)}">🗑</button>
          </td>
          <td><strong>${esc(a.name)}</strong></td>
          <td>${esc(a.screen)}</td>
          <td>${Number(a.duration)}</td>
          <td>${Number(a.points_delta || 0)}</td>
          <td>${esc(a.anim)}</td>
          <td class="${a.image_url ? "st-badge-on" : "st-badge-off"}">${a.image_url ? "✓" : "—"}</td>
          <td class="${a.sound_url ? "st-badge-on" : "st-badge-off"}">${a.sound_url ? "✓" : "—"}</td>
          <td class="${a.video_url ? "st-badge-on" : "st-badge-off"}">${a.video_url ? "✓" : "—"}</td>
          <td class="${a.spin_wheel ? "st-badge-on" : "st-badge-off"}">${a.spin_wheel ? "✓" : "—"}</td>
          <td style="color:#cbd5e1">${esc(desc)}</td>
        </tr>`;
    }).join("");

    body.querySelectorAll("[data-act-test]").forEach((b) => b.addEventListener("click", async () => {
      const d = await api("/api/stream/actions/test", "POST", { id: b.dataset.actTest, user: "KoorzhaTest" });
      if (d.ok) { renderState(d.state); toast("Acción disparada en pantalla ▶"); }
    }));
    body.querySelectorAll("[data-act-loc]").forEach((b) => b.addEventListener("click", () => focusLayerOnCanvas(b.dataset.actLoc)));
    body.querySelectorAll("[data-act-edit]").forEach((b) => b.addEventListener("click", () => {
      const a = actions.find((x) => x.id === b.dataset.actEdit);
      if (a) openActionModal(a);
    }));
    body.querySelectorAll("[data-act-dup]").forEach((b) => b.addEventListener("click", async () => {
      const a = actions.find((x) => x.id === b.dataset.actDup);
      if (!a) return;
      const copy = { ...a, id: `act_${Date.now().toString(36)}`, name: `${a.name}_copia` };
      const d = await api("/api/stream/actions/save", "POST", copy);
      if (d.ok) { actions = d.actions; renderCanvas(); renderActions(); renderEvents(); debouncedSaveLayout(); toast("Acción duplicada"); }
    }));
    body.querySelectorAll("[data-act-del]").forEach((b) => b.addEventListener("click", async () => {
      const delId = b.dataset.actDel;
      const d = await api("/api/stream/actions/delete", "POST", { id: delId });
      if (d.ok) {
        actions = d.actions;
        delete layout.elements[delId];
        if (selectedLayerId === delId) selectedLayerId = null;
        renderCanvas(); renderActions(); renderEvents(); debouncedSaveLayout();
        toast("Acción eliminada");
      }
    }));
  }

  // Render TikFinity Events Table
  function renderEvents() {
    const q = (document.getElementById("evt-search").value || "").toLowerCase();
    const body = document.getElementById("evt-tbody");
    const filtered = events.filter((e) => !q || e.trigger_label.toLowerCase().includes(q) || e.target_user.toLowerCase().includes(q));
    if (!filtered.length) {
      body.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#9aa0b4;padding:1rem">Sin eventos todavía.</td></tr>`;
      return;
    }
    body.innerHTML = filtered.map((e) => {
      const names = (e.action_ids || []).map((id) => actions.find((a) => a.id === id)?.name || id).join(", ") || "—";
      return `
        <tr>
          <td>
            <button class="st-ic-btn st-ic-play" title="Simular evento" data-evt-sim="${esc(e.trigger_type)}">⚡</button>
            <button class="st-ic-btn" title="Editar" data-evt-edit="${esc(e.id)}">✎</button>
            <button class="st-ic-btn st-ic-del" title="Eliminar" data-evt-del="${esc(e.id)}">🗑</button>
          </td>
          <td><input type="checkbox" ${e.active ? "checked" : ""} data-evt-tog="${esc(e.id)}" /></td>
          <td>${esc(e.target_user)}</td>
          <td><strong>${esc(e.trigger_label)}</strong></td>
          <td style="color:#67e8f9">${esc(names)}</td>
        </tr>`;
    }).join("");

    body.querySelectorAll("[data-evt-sim]").forEach((b) => b.addEventListener("click", async () => {
      const d = await api("/api/stream/trigger", "POST", { trigger_type: b.dataset.evtSim, user: "ViewerDemo" });
      if (d.ok) { renderState(d.state); toast(`Ejecutadas: ${d.executed_actions.join(", ") || "ninguna"}`); }
    }));
    body.querySelectorAll("[data-evt-edit]").forEach((b) => b.addEventListener("click", () => {
      const e = events.find((x) => x.id === b.dataset.evtEdit);
      if (e) openEventModal(e);
    }));
    body.querySelectorAll("[data-evt-del]").forEach((b) => b.addEventListener("click", async () => {
      const d = await api("/api/stream/events/delete", "POST", { id: b.dataset.evtDel });
      if (d.ok) { events = d.events; renderEvents(); toast("Evento eliminado"); }
    }));
    body.querySelectorAll("[data-evt-tog]").forEach((cb) => cb.addEventListener("change", async () => {
      const e = events.find((x) => x.id === cb.dataset.evtTog);
      if (!e) return;
      e.active = cb.checked ? 1 : 0;
      await api("/api/stream/events/save", "POST", e);
      toast(e.active ? "Evento activado" : "Evento pausado");
    }));
  }

  // Modals
  const openM = (id) => (document.getElementById(id).hidden = false);
  const closeM = (id) => (document.getElementById(id).hidden = true);
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeM(b.dataset.close)));

  function openActionModal(a) {
    document.getElementById("act-modal-title").textContent = a ? `Editar Acción · ${a.name}` : "Nueva Acción";
    document.getElementById("af-id").value = a?.id || "";
    document.getElementById("af-name").value = a?.name || "";
    document.getElementById("af-screen").value = a?.screen || "Screen 1";
    document.getElementById("af-dur").value = a?.duration || 8;
    document.getElementById("af-pts").value = a?.points_delta || 0;
    document.getElementById("af-ctr").value = a?.counter_delta || 0;
    document.getElementById("af-anim").value = a?.anim || "pop";
    document.getElementById("af-style").value = a?.style || "neon";
    document.getElementById("af-wheel").checked = Boolean(a?.spin_wheel);
    document.getElementById("af-enabled").checked = a ? Boolean(a.enabled) : true;
    document.getElementById("af-title").value = a?.alert_title || "";
    document.getElementById("af-msg").value = a?.alert_msg || "";
    document.getElementById("af-video").value = a?.video_url || "";
    document.getElementById("af-img").value = a?.image_url || "";
    document.getElementById("af-sound").value = a?.sound_url || "";
    openM("act-modal");
  }

  function openEventModal(e) {
    document.getElementById("evt-modal-title").textContent = e ? "Editar Evento" : "Nuevo Evento";
    document.getElementById("ef-id").value = e?.id || "";
    document.getElementById("ef-user").value = e?.target_user || "Any";
    document.getElementById("ef-active").checked = e ? Boolean(e.active) : true;
    document.getElementById("ef-trigger").value = e?.trigger_type || "gift_rose";
    const selected = new Set(e?.action_ids || []);
    document.getElementById("ef-actions-box").innerHTML = actions.length
      ? actions.map((a) => `<label><input type="checkbox" value="${esc(a.id)}" ${selected.has(a.id) ? "checked" : ""}/> ${esc(a.name)}</label>`).join("")
      : `<span class="st-hint">Crea primero una Acción arriba.</span>`;
    openM("evt-modal");
  }

  document.getElementById("act-new-btn").addEventListener("click", () => openActionModal(null));
  document.getElementById("layers-add-btn").addEventListener("click", () => openActionModal(null));
  document.getElementById("evt-new-btn").addEventListener("click", () => openEventModal(null));
  document.getElementById("act-search").addEventListener("input", renderActions);
  document.getElementById("evt-search").addEventListener("input", renderEvents);

  document.getElementById("act-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      id: document.getElementById("af-id").value || undefined,
      name: document.getElementById("af-name").value.trim(),
      screen: document.getElementById("af-screen").value,
      duration: Number(document.getElementById("af-dur").value || 8),
      points_delta: Number(document.getElementById("af-pts").value || 0),
      counter_delta: Number(document.getElementById("af-ctr").value || 0),
      anim: document.getElementById("af-anim").value,
      style: document.getElementById("af-style").value,
      spin_wheel: document.getElementById("af-wheel").checked,
      enabled: document.getElementById("af-enabled").checked,
      alert_title: document.getElementById("af-title").value.trim(),
      alert_msg: document.getElementById("af-msg").value.trim(),
      video_url: document.getElementById("af-video").value.trim(),
      image_url: document.getElementById("af-img").value.trim(),
      sound_url: document.getElementById("af-sound").value.trim(),
    };
    const d = await api("/api/stream/actions/save", "POST", payload);
    if (d.ok) { actions = d.actions; renderCanvas(); renderActions(); renderEvents(); closeM("act-modal"); debouncedSaveLayout(); toast("Acción guardada y añadida al lienzo ✓"); }
  });

  document.getElementById("evt-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const sel = document.getElementById("ef-trigger");
    const actionIds = Array.from(document.querySelectorAll("#ef-actions-box input:checked")).map((c) => c.value);
    const payload = {
      id: document.getElementById("ef-id").value || undefined,
      target_user: document.getElementById("ef-user").value.trim() || "Any",
      active: document.getElementById("ef-active").checked,
      trigger_type: sel.value,
      trigger_label: sel.options[sel.selectedIndex].textContent,
      action_ids: actionIds,
    };
    const d = await api("/api/stream/events/save", "POST", payload);
    if (d.ok) { events = d.events; renderEvents(); closeM("evt-modal"); toast("Evento guardado ✓"); }
  });

  function updateConnectionBadges(s) {
    const nowMs = s.server_now ? new Date(s.server_now).getTime() : Date.now();
    const ovBadge = document.getElementById("badge-overlay");
    const lvBadge = document.getElementById("badge-live");
    const ovDiff = s.last_overlay_at ? (nowMs - new Date(s.last_overlay_at).getTime()) / 1000 : Infinity;
    const lvDiff = s.last_webhook_at ? (nowMs - new Date(s.last_webhook_at).getTime()) / 1000 : Infinity;

    if (ovDiff < 15) {
      ovBadge.className = "st-conn ok";
      ovBadge.textContent = "🟢 Overlay activo";
    } else {
      ovBadge.className = "st-conn off";
      ovBadge.textContent = "⚪ Overlay inactivo";
    }
    if (lvDiff < 60) {
      lvBadge.className = "st-conn ok";
      lvBadge.textContent = "🟢 Live conectado";
    } else {
      lvBadge.className = "st-conn err";
      lvBadge.textContent = "🔴 Sin señal del Live";
    }
  }

  function renderLivePollPanel() {
    document.getElementById("lp-question").value = livePoll.question || "";
    document.getElementById("lp-style").value = livePoll.style || "bars";
    document.getElementById("lp-options").value = (livePoll.options || []).map((o) => o.label).join("\n");
    const pill = document.getElementById("lp-status-pill");
    const tog = document.getElementById("lp-toggle-btn");
    pill.textContent = livePoll.active ? "Activa en vivo" : "Oculta";
    tog.textContent = livePoll.active ? "Ocultar de pantalla" : "Activar en pantalla";

    const preview = document.getElementById("lp-votes-preview");
    preview.innerHTML = (livePoll.options || []).map((o) => `
      <button type="button" class="st-btn st-btn-ghost" data-lp-vote="${esc(o.cmd)}">${esc(o.cmd)} ${esc(o.label)}: <strong>${Number(o.votes || 0)}</strong> (+1)</button>
    `).join("");
    preview.querySelectorAll("[data-lp-vote]").forEach((b) => b.addEventListener("click", async () => {
      const d = await api("/api/stream/chat", "POST", { user: "TestViewer", text: b.dataset.lpVote });
      if (d.ok) { livePoll = d.live_poll; renderLivePollPanel(); toast(`Voto sumado: ${d.matched || b.dataset.lpVote}`); }
    }));
  }

  async function saveLivePoll(overrideActive, resetVotes) {
    const lines = document.getElementById("lp-options").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 6);
    const prevMap = new Map((livePoll.options || []).map((o) => [o.label.toLowerCase(), o.votes || 0]));
    const options = (lines.length ? lines : ["Minecraft", "Roblox"]).map((lbl, i) => ({
      cmd: `!${i + 1}`,
      label: lbl,
      votes: resetVotes ? 0 : (prevMap.get(lbl.toLowerCase()) || 0),
    }));
    const payload = {
      active: typeof overrideActive === "boolean" ? overrideActive : livePoll.active,
      question: document.getElementById("lp-question").value.trim() || "¿Qué jugamos hoy?",
      style: document.getElementById("lp-style").value,
      options,
    };
    const d = await api("/api/stream/poll-config", "POST", payload);
    if (d.ok) { livePoll = d.state.live_poll; renderLivePollPanel(); toast(resetVotes ? "Votos reiniciados" : "Encuesta guardada ✓"); }
  }

  document.getElementById("lp-save-btn").addEventListener("click", () => saveLivePoll(undefined, false));
  document.getElementById("lp-toggle-btn").addEventListener("click", () => saveLivePoll(!livePoll.active, false));
  document.getElementById("lp-reset-btn").addEventListener("click", () => saveLivePoll(undefined, true));

  function renderState(s) {
    if (!s) return;
    updateConnectionBadges(s);
    if (s.live_poll) { livePoll = s.live_poll; renderLivePollPanel(); }
    document.getElementById("goal-title").value = s.goal_title || "";
    document.getElementById("goal-current").value = Number(s.goal_current || 0);
    document.getElementById("goal-target").value = Number(s.goal_target || 100);
    const pct = Math.min(100, Math.round((Number(s.goal_current || 0) / Math.max(1, Number(s.goal_target || 1))) * 100));
    document.getElementById("goal-pct").textContent = `${pct}%`;
    document.getElementById("goal-bar").style.width = `${pct}%`;

    document.getElementById("ctr-title").value = s.counter_title || "";
    document.getElementById("ctr-value").value = Number(s.counter_value || 0);
    document.getElementById("ctr-big").textContent = String(s.counter_value || 0);

    const prizes = s.wheel_prizes || [];
    document.getElementById("wh-prizes").value = prizes.join("\n");
    document.getElementById("wh-last-pill").textContent = s.wheel_last_prize || "—";
    renderMiniWheel(prizes);

    if (s.layout) {
      layout = mergeLayout(s.layout);
      renderCanvas();
    }
  }

  function renderLinks() {
    const enc = encodeURIComponent(key);
    const master = `${location.origin}/overlay/all${enc ? `?key=${enc}` : ""}`;
    document.getElementById("master-overlay-url").textContent = master;
    document.getElementById("open-master-link").href = master;
    document.getElementById("copy-master-btn").onclick = () => { navigator.clipboard?.writeText(master).catch(() => {}); toast("Link único copiado ✓"); };
    const wh = `${location.origin}/api/stream/trigger${enc ? `?key=${enc}` : ""}`;
    document.getElementById("webhook-url").textContent = wh;
    document.getElementById("copy-webhook-btn").onclick = () => { navigator.clipboard?.writeText(wh).catch(() => {}); toast("Webhook copiado"); };
    const chatWh = `${location.origin}/api/stream/chat${enc ? `?key=${enc}` : ""}`;
    document.getElementById("chat-webhook-url").textContent = chatWh;
    document.getElementById("copy-chat-webhook-btn").onclick = () => { navigator.clipboard?.writeText(chatWh).catch(() => {}); toast("Webhook de chat copiado"); };
  }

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
    const d = await api("/api/stream/goal", "POST", { title, current: Math.max(0, cur), target });
    if (d.ok) { renderState(d.state); toast("Meta actualizada ✓"); }
  }
  document.getElementById("goal-save-btn").addEventListener("click", () => saveGoal(0));
  document.querySelectorAll("[data-gdelta]").forEach((b) => b.addEventListener("click", () => saveGoal(Number(b.dataset.gdelta))));

  async function saveCounter(val, isDelta) {
    const title = document.getElementById("ctr-title").value.trim();
    const next = isDelta ? Number(document.getElementById("ctr-value").value || 0) + val : val;
    const d = await api("/api/stream/counter", "POST", { title, value: next });
    if (d.ok) { renderState(d.state); toast("Contador actualizado ✓"); }
  }
  document.getElementById("ctr-save-btn").addEventListener("click", () => saveCounter(Number(document.getElementById("ctr-value").value || 0), false));
  document.getElementById("ctr-reset-btn").addEventListener("click", () => saveCounter(0, false));
  document.querySelectorAll("[data-cdelta]").forEach((b) => b.addEventListener("click", () => saveCounter(Number(b.dataset.cdelta), true)));

  document.getElementById("alert-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = await api("/api/stream/alert", "POST", {
      title: document.getElementById("al-title").value.trim(),
      message: document.getElementById("al-msg").value.trim(),
      style: document.getElementById("al-style").value,
      anim: document.getElementById("al-anim").value,
      duration: Number(document.getElementById("al-dur").value || 6),
    });
    if (d.ok) toast("¡Alerta enviada al overlay!");
  });

  const getPrizes = () => document.getElementById("wh-prizes").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
  document.getElementById("wh-save-btn").addEventListener("click", async () => {
    const d = await api("/api/stream/wheel", "POST", { action: "save", prizes: getPrizes() });
    if (d.ok) { renderState(d.state); toast("Premios guardados ✓"); }
  });
  document.getElementById("wh-spin-btn").addEventListener("click", async () => {
    const prizes = getPrizes();
    const d = await api("/api/stream/wheel", "POST", { action: "spin", prizes });
    if (d.ok) {
      document.getElementById("wh-last-pill").textContent = d.state.wheel_last_prize || "—";
      renderMiniWheel(d.state.wheel_prizes);
      spinMiniWheel(d.state.wheel_prizes, d.state.wheel_last_prize);
      toast(`Girando → ${d.state.wheel_last_prize}`);
    }
  });

  // Boot + live heartbeat check every 5s
  api("/api/stream/state")
    .then((d) => {
      if (!d.ok) return;
      actions = d.actions || [];
      events = d.events || [];
      renderState(d.state);
      renderActions();
      renderEvents();
      renderLinks();
    })
    .catch(() => {});

  setInterval(() => {
    api("/api/stream/state")
      .then((d) => {
        if (!d.ok) return;
        updateConnectionBadges(d.state);
        if (d.state.live_poll) { livePoll = d.state.live_poll; renderLivePollPanel(); }
      })
      .catch(() => {});
  }, 5000);
})();
