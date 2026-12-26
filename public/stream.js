(function () {
  const STORAGE_KEY = "minibio_stream_key";
  const FIXED_WIDGETS = {
    alerts: { x: 50, y: 18, scale: 1, visible: true, label: "📢 Alerta Rápida" },
    goal: { x: 50, y: 86, scale: 1, visible: true, label: "🎯 Meta" },
    counter: { x: 80, y: 12, scale: 1, visible: true, label: "🔢 Contador" },
    wheel: { x: 50, y: 50, scale: 1, visible: true, label: "🎡 Ruleta" },
    poll: { x: 50, y: 68, scale: 1, visible: true, label: "📊 Encuesta" },
  };
  const PRESET_SOUNDS = new Set([
    "preset:chime", "preset:coin", "preset:victory", "preset:laser", "preset:pop", "preset:horn", "preset:none",
  ]);
  const STYLE_LABELS = {
    neon: "✨ Neon",
    glass: "🧊 Glass",
    cyber: "⚡ Cyber",
    minimal: "🖤 Minimal",
    gaming: "🎮 Gaming",
    gold: "👑 Gold",
  };

  let key = localStorage.getItem(STORAGE_KEY) || "";
  let layout = { res: "1080x1920", elements: JSON.parse(JSON.stringify(FIXED_WIDGETS)) };
  let actions = [];
  let events = [];
  let livePoll = {
    active: false,
    question: "¿Qué jugamos hoy?",
    style: "minimal",
    sound_url: "preset:chime",
    launch_id: 0,
    options: [
      { cmd: "!1", label: "Minecraft", votes: 0 },
      { cmd: "!2", label: "Roblox", votes: 0 },
    ],
  };
  let autoQaEnabled = false;
  let chatUsers = [];

  let draggingEl = null;
  let selectedLayerId = null;
  let layoutDirty = false;
  let layoutSaveTimer = null;
  let layoutSavePromise = null;
  let miniAngle = 0;
  let sharedAudioCtx = null;
  let activeModalId = null;
  let toastTimer = null;

  const toastEl = document.getElementById("st-toast");
  const savePill = document.getElementById("st-save-pill");
  const stageEl = document.getElementById("st-stage");
  const stageNodesEl = document.getElementById("st-stage-nodes");
  const stagePreviewEl = document.getElementById("st-stage-preview");
  const resSel = document.getElementById("cv-res");

  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2100);
  }

  // Web Audio feedback & preset player
  function getAudioCtx() {
    if (!sharedAudioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx && sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  }

  function playSynthPreset(preset) {
    if (preset === "preset:none") return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const tone = (type, f1, f2, start, dur, vol) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f1, now + start);
        if (f2) osc.frequency.exponentialRampToValueAtTime(f2, now + start + dur * 0.75);
        g.gain.setValueAtTime(vol, now + start);
        g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur);
      };
      if (preset === "preset:coin") {
        tone("square", 987.77, 987.77, 0, 0.09, 0.1);
        tone("square", 1318.51, 1318.51, 0.09, 0.3, 0.1);
      } else if (preset === "preset:victory") {
        tone("triangle", 523.25, 523.25, 0, 0.11, 0.13);
        tone("triangle", 659.25, 659.25, 0.11, 0.11, 0.13);
        tone("triangle", 783.99, 783.99, 0.22, 0.11, 0.13);
        tone("triangle", 1046.5, 1046.5, 0.33, 0.35, 0.15);
      } else if (preset === "preset:laser") {
        tone("sawtooth", 1200, 140, 0, 0.28, 0.11);
      } else if (preset === "preset:pop") {
        tone("sine", 260, 680, 0, 0.12, 0.16);
      } else if (preset === "preset:horn") {
        tone("sawtooth", 349.23, 360, 0, 0.16, 0.12);
        tone("sawtooth", 440, 452, 0.17, 0.36, 0.14);
      } else {
        tone("triangle", 523.25, 783.99, 0, 0.4, 0.13);
      }
    } catch {}
  }

  function playPreviewSound(soundUrl) {
    if (!soundUrl) {
      playSynthPreset("preset:chime");
      return;
    }
    if (soundUrl.startsWith("preset:")) {
      playSynthPreset(soundUrl);
      return;
    }
    try {
      const a = new Audio(soundUrl);
      a.volume = 0.9;
      a.play().catch(() => toast("No se pudo reproducir ese link de audio"));
    } catch {}
  }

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

  // Tab Manager (Single Active Panel rule)
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("is-active", b === btn));
      ["automation", "widgets", "polls", "connect"].forEach((id) => {
        const panel = document.getElementById(`tab-${id}`);
        if (panel) panel.hidden = id !== target;
      });
    });
  });

  // Modal Manager (Single Open Modal rule + Escape key)
  function openModal(id) {
    ["act-modal", "evt-modal"].forEach((m) => {
      document.getElementById(m).hidden = m !== id;
    });
    activeModalId = id;
  }
  function closeModal(id) {
    const el = document.getElementById(id || activeModalId);
    if (el) el.hidden = true;
    activeModalId = null;
  }
  document.querySelectorAll("[data-close]").forEach((b) =>
    b.addEventListener("click", () => closeModal(b.dataset.close))
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeModalId) closeModal(activeModalId);
  });

  // Unified Layout Normalization
  function mergeLayout(incoming) {
    const res = typeof incoming?.res === "string" ? incoming.res : layout.res || "1080x1920";
    const srcEls = (incoming && typeof incoming.elements === "object" && incoming.elements) || {};
    const elements = {};

    for (const [k, def] of Object.entries(FIXED_WIDGETS)) {
      const s = srcEls[k] || layout.elements[k] || {};
      elements[k] = {
        x: Math.max(5, Math.min(95, Number(s.x ?? def.x))),
        y: Math.max(5, Math.min(95, Number(s.y ?? def.y))),
        scale: Math.max(0.4, Math.min(2.0, Number(s.scale ?? def.scale))),
        visible: s.visible !== false,
        label: def.label,
      };
    }

    actions.forEach((a, idx) => {
      const s = srcEls[a.id] || layout.elements[a.id] || {};
      const defY = Math.min(82, 30 + (idx % 5) * 11);
      const defX = idx >= 5 ? 72 : 50;
      elements[a.id] = {
        x: Math.max(5, Math.min(95, Number(s.x ?? defX))),
        y: Math.max(5, Math.min(95, Number(s.y ?? defY))),
        scale: Math.max(0.4, Math.min(2.0, Number(s.scale ?? 1))),
        visible: s.visible !== false,
        label: `⚡ ${a.name}`,
      };
    });

    return { res, elements };
  }

  async function saveLayoutNow() {
    clearTimeout(layoutSaveTimer);
    layoutSaveTimer = null;
    savePill.textContent = "Guardando…";
    layoutSavePromise = (async () => {
      try {
        const d = await api("/api/stream/layout", "POST", { layout });
        if (d.ok) {
          layoutDirty = false;
          savePill.textContent = "✓ Guardado";
        }
      } catch {
        savePill.textContent = "Reintentando…";
      } finally {
        layoutSavePromise = null;
      }
    })();
    return layoutSavePromise;
  }

  function debouncedSaveLayout() {
    layoutDirty = true;
    savePill.textContent = "Guardando…";
    clearTimeout(layoutSaveTimer);
    layoutSaveTimer = setTimeout(() => {
      saveLayoutNow();
    }, 320);
  }

  async function flushLayoutSave() {
    if (layoutSaveTimer || layoutDirty) {
      await saveLayoutNow();
    } else if (layoutSavePromise) {
      await layoutSavePromise;
    }
  }

  // Live Mini-Preview directly on #st-stage at the exact layer (x%, y%)
  function showCanvasLivePreview(layerId, opts) {
    const cfg = layout.elements[layerId] || FIXED_WIDGETS.alerts;
    if (!cfg) return;
    const old = stagePreviewEl.querySelector(`[data-pv-for="${CSS.escape(layerId)}"]`);
    if (old) old.remove();

    const node = document.createElement("div");
    node.className = "st-live-pv-node";
    node.dataset.pvFor = layerId;
    node.style.left = `${cfg.x}%`;
    node.style.top = `${cfg.y}%`;

    const style = opts.style || "neon";
    const scaleFactor = Math.max(0.55, Math.min(1.4, Number(cfg.scale || 1) * 0.85));
    let media = "";
    if (opts.video_url) {
      media = `<video src="${esc(opts.video_url)}" autoplay muted playsinline></video>`;
    } else if (opts.image_url) {
      media = `<img src="${esc(opts.image_url)}" alt="" />`;
    }
    const titleHtml = opts.title ? `<strong>${esc(opts.title)}</strong>` : "";
    const msgHtml = opts.message ? `<span>${esc(opts.message)}</span>` : "";

    node.innerHTML = `<div class="pv-alert style-${esc(style)}" style="transform:scale(${scaleFactor.toFixed(2)})">${media}${titleHtml}${msgHtml}</div>`;
    stagePreviewEl.appendChild(node);

    const durMs = Math.min(5500, Math.max(2200, Number(opts.duration || 4) * 750));
    setTimeout(() => {
      node.remove();
    }, durMs);
  }

  function applyNodeStyle(id) {
    const cfg = layout.elements[id];
    const node = stageNodesEl.querySelector(`[data-el="${CSS.escape(id)}"]`);
    if (!node || !cfg) return;
    node.style.left = `${cfg.x}%`;
    node.style.top = `${cfg.y}%`;
    node.style.transform = `translate(-50%, -50%) scale(${cfg.scale})`;
    node.classList.toggle("is-off", !cfg.visible);
    node.classList.toggle("is-selected", selectedLayerId === id);
  }

  function updateSelectedBar() {
    const titleEl = document.getElementById("st-sel-name");
    const actBox = document.getElementById("st-sel-actions");
    const cfg = selectedLayerId ? layout.elements[selectedLayerId] : null;
    if (!cfg) {
      titleEl.textContent = "Haz clic o arrastra una capa para ajustarla";
      actBox.innerHTML = "";
      return;
    }
    const isAction = !FIXED_WIDGETS[selectedLayerId];
    titleEl.textContent = `${cfg.label} · ${Math.round(cfg.x)}%, ${Math.round(cfg.y)}% (${Math.round(cfg.scale * 100)}%)`;
    actBox.innerHTML = `
      ${isAction ? `<button type="button" class="st-btn-mini" id="sel-play-btn" title="Probar en esta posición">▶ Probar</button>` : ""}
      ${isAction ? `<button type="button" class="st-btn-mini" id="sel-edit-btn" title="Editar acción">✎</button>` : ""}
      <button type="button" class="st-btn-mini" id="sel-center-btn" title="Centrar en pantalla">⌖ Centrar</button>
    `;
    const centerBtn = document.getElementById("sel-center-btn");
    if (centerBtn) {
      centerBtn.onclick = () => {
        cfg.x = 50;
        cfg.y = 50;
        renderCanvas();
        renderActions();
        debouncedSaveLayout();
      };
    }
    const playBtn = document.getElementById("sel-play-btn");
    if (playBtn) playBtn.onclick = () => triggerActionTest(selectedLayerId);
    const editBtn = document.getElementById("sel-edit-btn");
    if (editBtn) {
      editBtn.onclick = () => {
        const a = actions.find((x) => x.id === selectedLayerId);
        if (a) openActionModal(a);
      };
    }
  }

  function selectLayer(id, scrollStage) {
    selectedLayerId = id;
    stageNodesEl.querySelectorAll(".st-draggable").forEach((n) =>
      n.classList.toggle("is-selected", n.dataset.el === id)
    );
    document.querySelectorAll("[data-layer-row]").forEach((r) =>
      r.classList.toggle("is-active", r.dataset.layerRow === id)
    );
    updateSelectedBar();
    if (scrollStage) {
      stageEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function bindStageDrag() {
    stageNodesEl.querySelectorAll(".st-draggable").forEach((node) => {
      node.addEventListener("pointerdown", (e) => {
        draggingEl = node.dataset.el;
        selectLayer(draggingEl, false);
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
        const coord = document.querySelector(`[data-coord="${CSS.escape(draggingEl)}"]`);
        if (coord) coord.textContent = `📍 ${Math.round(x)}%, ${Math.round(y)}%`;
        updateSelectedBar();
      });
      node.addEventListener("pointerup", () => {
        if (!draggingEl) return;
        draggingEl = null;
        renderActions();
        debouncedSaveLayout();
      });
      node.addEventListener("dblclick", () => {
        const id = node.dataset.el;
        const a = actions.find((x) => x.id === id);
        if (a) openActionModal(a);
      });
    });
  }

  function buildLayerRowHtml(id, cfg, isAction) {
    const isPollWidget = id === "poll";
    if (isPollWidget) cfg.visible = true;
    const cls = [
      "st-layer-card",
      isAction ? "is-action-card" : "is-widget-card",
      selectedLayerId === id ? "is-active" : "",
      !isPollWidget && !cfg.visible ? "is-muted" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const leftControl = isPollWidget
      ? `<span class="st-layer-name" title="La visibilidad se controla automáticamente al lanzar o cerrar una encuesta">
           <span>${esc(cfg.label)}</span>
         </span>`
      : `<label class="st-layer-name" title="${esc(cfg.label)}">
           <input type="checkbox" data-vis="${esc(id)}" ${cfg.visible ? "checked" : ""} title="Mostrar u ocultar en el stream" />
           <span>${esc(cfg.label)}</span>
         </label>`;

    return `
      <div class="${cls}" data-layer-row="${esc(id)}">
        <div class="st-layer-top">
          ${leftControl}
          ${
            isAction
              ? `<button type="button" class="st-btn-mini" data-layer-test="${esc(id)}" title="Probar acción">▶</button>`
              : `<button type="button" class="st-btn-mini" data-layer-center="${esc(id)}" title="Centrar widget">⌖</button>`
          }
        </div>
        <div class="st-layer-badges">
          <span class="st-layer-chip st-layer-coords" data-coord="${esc(id)}">📍 ${Math.round(cfg.x)}%, ${Math.round(cfg.y)}%</span>
          <span class="st-layer-chip st-layer-scl-pill" data-scl-lbl="${esc(id)}">${Math.round(cfg.scale * 100)}%</span>
        </div>
        <input class="st-layer-slider" type="range" min="0.4" max="2.0" step="0.05" value="${cfg.scale}" data-scl="${esc(id)}" aria-label="Escala de ${esc(cfg.label)}" />
      </div>`;
  }

  function renderCanvas() {
    layout = mergeLayout(layout);
    stageEl.dataset.res = layout.res || "1080x1920";
    resSel.value = layout.res || "1080x1920";

    stageNodesEl.innerHTML = Object.entries(layout.elements)
      .map(([id, cfg]) => {
        const isAction = !FIXED_WIDGETS[id];
        return `<div class="st-draggable${isAction ? " is-action" : ""}${selectedLayerId === id ? " is-selected" : ""}" data-el="${esc(id)}">${esc(cfg.label)}</div>`;
      })
      .join("");

    for (const id of Object.keys(layout.elements)) applyNodeStyle(id);
    bindStageDrag();

    const actContainer = document.getElementById("st-layers-actions");
    const widContainer = document.getElementById("st-layers-widgets");

    const actionEntries = actions
      .map((a) => [a.id, layout.elements[a.id]])
      .filter(([, cfg]) => Boolean(cfg));
    const widgetEntries = Object.keys(FIXED_WIDGETS)
      .map((k) => [k, layout.elements[k]])
      .filter(([, cfg]) => Boolean(cfg));

    actContainer.innerHTML = actionEntries.length
      ? actionEntries.map(([id, cfg]) => buildLayerRowHtml(id, cfg, true)).join("")
      : `<div class="st-hint" style="padding:.35rem 0">Sin acciones aún. Crea una con "+ Acción".</div>`;

    widContainer.innerHTML = widgetEntries.map(([id, cfg]) => buildLayerRowHtml(id, cfg, false)).join("");

    [actContainer, widContainer].forEach((box) => {
      box.querySelectorAll("[data-layer-row]").forEach((row) => {
        row.addEventListener("click", (e) => {
          if (e.target.closest("input, button")) return;
          selectLayer(row.dataset.layerRow, false);
        });
      });
      box.querySelectorAll("[data-vis]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const id = cb.dataset.vis;
          layout.elements[id].visible = cb.checked;
          const card = cb.closest("[data-layer-row]");
          if (card) card.classList.toggle("is-muted", !cb.checked);
          applyNodeStyle(id);
          debouncedSaveLayout();
        });
      });
      box.querySelectorAll("[data-scl]").forEach((rng) => {
        rng.addEventListener("input", () => {
          const id = rng.dataset.scl;
          const val = Number(rng.value);
          layout.elements[id].scale = val;
          const lbl = box.querySelector(`[data-scl-lbl="${CSS.escape(id)}"]`);
          if (lbl) lbl.textContent = `${Math.round(val * 100)}%`;
          applyNodeStyle(id);
          updateSelectedBar();
          renderActions();
          debouncedSaveLayout();
        });
      });
      box.querySelectorAll("[data-layer-test]").forEach((btn) => {
        btn.addEventListener("click", () => triggerActionTest(btn.dataset.layerTest));
      });
      box.querySelectorAll("[data-layer-center]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.layerCenter;
          if (!layout.elements[id]) return;
          layout.elements[id].x = 50;
          layout.elements[id].y = 50;
          selectLayer(id, false);
          renderCanvas();
          debouncedSaveLayout();
          toast("Widget centrado ⌖");
        });
      });
    });

    updateSelectedBar();
  }

  resSel.addEventListener("change", () => {
    layout.res = resSel.value;
    renderCanvas();
    debouncedSaveLayout();
  });

  document.getElementById("cv-save-btn").addEventListener("click", async () => {
    await saveLayoutNow();
    toast("Posiciones guardadas ✓");
  });

  // Flush layout FIRST, then fire Action test on server AND render live mini-preview at its exact (x%, y%)
  async function triggerActionTest(actionId) {
    const act = actions.find((a) => a.id === actionId);
    if (!act) return;
    selectLayer(actionId, false);
    await flushLayoutSave();
    const d = await api("/api/stream/actions/test", "POST", { id: actionId, user: "Koorzha" });
    if (d.ok) {
      const pl = d.result?.payload || {};
      showCanvasLivePreview(actionId, {
        title: pl.title ?? act.alert_title,
        message: pl.message ?? act.alert_msg,
        style: act.style || "neon",
        image_url: act.image_url,
        video_url: act.video_url,
        duration: act.duration,
      });
      playPreviewSound(act.sound_url);
      if (act.spin_wheel && d.state?.wheel_last_prize) {
        spinMiniWheel(d.state.wheel_prizes || ["Premio"], d.state.wheel_last_prize);
      }
      renderStateNumbersOnly(d.state);
      const pos = layout.elements[actionId];
      toast(`▶ "${act.name}" en (${Math.round(pos?.x ?? 50)}%, ${Math.round(pos?.y ?? 35)}%)`);
    }
  }

  // Mini Wheel SVG & WAAPI Smooth Spin
  function renderMiniWheel(prizes) {
    const colors = ["#9333ea", "#06b6d4", "#ec4899", "#f59e0b", "#10b981", "#6366f1", "#f43f5e", "#0ea5e9"];
    const arr = prizes.length >= 2 ? prizes : ["Saludo", "VIP"];
    const n = arr.length;
    const step = 360 / n;
    let p = "";
    for (let i = 0; i < n; i++) {
      const a1 = ((i * step - 90) * Math.PI) / 180;
      const a2 = (((i + 1) * step - 90) * Math.PI) / 180;
      const x1 = 100 + 95 * Math.cos(a1);
      const y1 = 100 + 95 * Math.sin(a1);
      const x2 = 100 + 95 * Math.cos(a2);
      const y2 = 100 + 95 * Math.sin(a2);
      p += `<path d="M100,100 L${x1.toFixed(1)},${y1.toFixed(1)} A95,95 0 ${step > 180 ? 1 : 0},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${colors[i % colors.length]}" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>`;
    }
    const rotor = document.getElementById("st-mini-rotor");
    if (rotor) {
      rotor.innerHTML = `<svg viewBox="0 0 200 200" style="width:100%;height:100%">${p}<circle cx="100" cy="100" r="14" fill="#0d0718" stroke="#fff" stroke-width="2"/></svg>`;
    }
  }

  function spinMiniWheel(prizes, winner) {
    const rotor = document.getElementById("st-mini-rotor");
    if (!rotor) return;
    const idx = Math.max(0, prizes.indexOf(winner));
    const step = 360 / Math.max(prizes.length, 1);
    const targetMod = (360 - (idx + 0.5) * step + 360) % 360;
    const startDeg = miniAngle % 360;
    const targetDeg = startDeg + 1440 + ((targetMod - startDeg + 360) % 360);
    miniAngle = targetDeg;
    rotor.animate(
      [{ transform: `rotate(${startDeg}deg)` }, { transform: `rotate(${targetDeg}deg)` }],
      { duration: 3600, easing: "cubic-bezier(0.12, 0.85, 0.22, 1)", fill: "forwards" }
    );
    showCanvasLivePreview("wheel", {
      title: "🎡 Girando Ruleta…",
      message: `Premio: ${winner}`,
      style: "gold",
      duration: 4,
    });
  }

  // Render Actions Cards
  function renderActions() {
    document.getElementById("act-count-badge").textContent = String(actions.length);
    const q = (document.getElementById("act-search").value || "").toLowerCase();
    const box = document.getElementById("act-list");
    const filtered = actions.filter(
      (a) =>
        !q ||
        a.name.toLowerCase().includes(q) ||
        (a.alert_title || "").toLowerCase().includes(q) ||
        (a.alert_msg || "").toLowerCase().includes(q)
    );
    if (!filtered.length) {
      box.innerHTML = `<div class="st-empty">No hay acciones que coincidan. Crea una con <strong>+ Nueva Acción</strong>.</div>`;
      return;
    }

    box.innerHTML = filtered
      .map((a) => {
        const pos = layout.elements[a.id] || { x: 50, y: 35, scale: 1 };
        const tags = [
          `<span class="st-tag pos" data-act-loc="${esc(a.id)}" title="Clic para resaltar en la pantalla">📍 ${Math.round(pos.x)}%, ${Math.round(pos.y)}% · ${Math.round((pos.scale || 1) * 100)}%</span>`,
          `<span class="st-tag style">${esc(STYLE_LABELS[a.style] || a.style || "Neon")}</span>`,
          `<span class="st-tag">⏱ ${Number(a.duration)}s · ${esc(a.anim)}</span>`,
        ];
        if (a.sound_url && a.sound_url !== "preset:none") {
          const isCustom = !a.sound_url.startsWith("preset:");
          tags.push(`<span class="st-tag media">🔊 ${isCustom ? "MP3 propio" : a.sound_url.replace("preset:", "")}</span>`);
        }
        if (a.video_url) tags.push(`<span class="st-tag media">🎬 Video</span>`);
        if (a.image_url) tags.push(`<span class="st-tag media">🖼 Imagen</span>`);
        if (a.spin_wheel) tags.push(`<span class="st-tag warn">🎡 Ruleta</span>`);
        if (Number(a.points_delta || 0) !== 0)
          tags.push(`<span class="st-tag">🎯 ${a.points_delta > 0 ? "+" : ""}${a.points_delta}</span>`);
        if (Number(a.counter_delta || 0) !== 0)
          tags.push(`<span class="st-tag">🔢 ${a.counter_delta > 0 ? "+" : ""}${a.counter_delta}</span>`);

        const subtitle = a.alert_title
          ? `${a.alert_title}${a.alert_msg ? ` — ${a.alert_msg}` : ""}`
          : a.video_url
          ? `Reproduce video: ${a.video_url.split("/").pop()}`
          : "Alerta visual";

        return `
          <div class="st-item-row${a.enabled ? "" : " is-disabled"}">
            <div class="st-item-main">
              <div class="st-item-title">
                <span>⚡ ${esc(a.name)}</span>
                ${!a.enabled ? `<span class="st-tag">Pausada</span>` : ""}
              </div>
              <div class="st-item-sub">${esc(subtitle)}</div>
              <div class="st-tags-row">${tags.join("")}</div>
            </div>
            <div class="st-item-controls">
              <button type="button" class="st-ic-btn st-ic-play" data-act-test="${esc(a.id)}" title="Probar en su posición">▶ Probar</button>
              <button type="button" class="st-ic-btn" data-act-loc="${esc(a.id)}" title="Ubicar en pantalla">📍</button>
              <button type="button" class="st-ic-btn" data-act-edit="${esc(a.id)}" title="Editar">✎</button>
              <button type="button" class="st-ic-btn" data-act-dup="${esc(a.id)}" title="Duplicar">⧉</button>
              <button type="button" class="st-ic-btn st-ic-del" data-act-del="${esc(a.id)}" title="Eliminar">🗑</button>
            </div>
          </div>`;
      })
      .join("");

    box.querySelectorAll("[data-act-test]").forEach((b) =>
      b.addEventListener("click", () => triggerActionTest(b.dataset.actTest))
    );
    box.querySelectorAll("[data-act-loc]").forEach((b) =>
      b.addEventListener("click", () => {
        selectLayer(b.dataset.actLoc, true);
        toast("Capa resaltada en la pantalla 📍");
      })
    );
    box.querySelectorAll("[data-act-edit]").forEach((b) =>
      b.addEventListener("click", () => {
        const a = actions.find((x) => x.id === b.dataset.actEdit);
        if (a) openActionModal(a);
      })
    );
    box.querySelectorAll("[data-act-dup]").forEach((b) =>
      b.addEventListener("click", async () => {
        const a = actions.find((x) => x.id === b.dataset.actDup);
        if (!a) return;
        await flushLayoutSave();
        const copy = { ...a, id: `act_${Date.now().toString(36)}`, name: `${a.name}_2` };
        const d = await api("/api/stream/actions/save", "POST", copy);
        if (d.ok) {
          actions = d.actions;
          if (d.state?.layout) layout = mergeLayout(d.state.layout);
          renderCanvas();
          renderActions();
          renderEvents();
          toast("Acción duplicada ✓");
        }
      })
    );
    box.querySelectorAll("[data-act-del]").forEach((b) =>
      b.addEventListener("click", async () => {
        const delId = b.dataset.actDel;
        const d = await api("/api/stream/actions/delete", "POST", { id: delId });
        if (d.ok) {
          actions = d.actions;
          delete layout.elements[delId];
          if (selectedLayerId === delId) selectedLayerId = null;
          if (d.state?.layout) layout = mergeLayout(d.state.layout);
          renderCanvas();
          renderActions();
          renderEvents();
          toast("Acción eliminada");
        }
      })
    );
  }

  // Render Events Cards
  function renderEvents() {
    document.getElementById("evt-count-badge").textContent = String(events.length);
    const q = (document.getElementById("evt-search").value || "").toLowerCase();
    const box = document.getElementById("evt-list");
    const filtered = events.filter(
      (e) =>
        !q ||
        e.trigger_label.toLowerCase().includes(q) ||
        e.target_user.toLowerCase().includes(q)
    );
    if (!filtered.length) {
      box.innerHTML = `<div class="st-empty">Sin eventos configurados. Crea uno con <strong>+ Nuevo Evento</strong>.</div>`;
      return;
    }

    box.innerHTML = filtered
      .map((e) => {
        const linked = (e.action_ids || [])
          .map((id) => actions.find((a) => a.id === id))
          .filter(Boolean);
        const chips = linked.length
          ? linked.map((a) => `<span class="st-tag style">⚡ ${esc(a.name)}</span>`).join("")
          : `<span class="st-tag warn">Sin acción asignada</span>`;

        return `
          <div class="st-item-row${e.active ? "" : " is-disabled"}">
            <div class="st-item-main">
              <div class="st-item-title">
                <span>${esc(e.trigger_label)}</span>
                <span class="st-tag">👤 ${esc(e.target_user)}</span>
              </div>
              <div class="st-tags-row">
                <span class="st-hint">Dispara:</span> ${chips}
              </div>
            </div>
            <div class="st-item-controls">
              <label class="st-chk-pill" style="padding:.25rem .5rem" title="Activar o pausar">
                <input type="checkbox" ${e.active ? "checked" : ""} data-evt-tog="${esc(e.id)}" /> Activo
              </label>
              <button type="button" class="st-ic-btn st-ic-play" data-evt-sim="${esc(e.trigger_type)}" title="Simular evento ahora">⚡ Simular</button>
              <button type="button" class="st-ic-btn" data-evt-edit="${esc(e.id)}" title="Editar">✎</button>
              <button type="button" class="st-ic-btn st-ic-del" data-evt-del="${esc(e.id)}" title="Eliminar">🗑</button>
            </div>
          </div>`;
      })
      .join("");

    box.querySelectorAll("[data-evt-sim]").forEach((b) =>
      b.addEventListener("click", () => simulateTrigger(b.dataset.evtSim))
    );
    box.querySelectorAll("[data-evt-edit]").forEach((b) =>
      b.addEventListener("click", () => {
        const ev = events.find((x) => x.id === b.dataset.evtEdit);
        if (ev) openEventModal(ev);
      })
    );
    box.querySelectorAll("[data-evt-del]").forEach((b) =>
      b.addEventListener("click", async () => {
        const d = await api("/api/stream/events/delete", "POST", { id: b.dataset.evtDel });
        if (d.ok) {
          events = d.events;
          renderEvents();
          toast("Evento eliminado");
        }
      })
    );
    box.querySelectorAll("[data-evt-tog]").forEach((cb) =>
      cb.addEventListener("change", async () => {
        const ev = events.find((x) => x.id === cb.dataset.evtTog);
        if (!ev) return;
        ev.active = cb.checked ? 1 : 0;
        const d = await api("/api/stream/events/save", "POST", ev);
        if (d.ok) {
          events = d.events;
          renderEvents();
          toast(ev.active ? "Evento activado ✓" : "Evento en pausa");
        }
      })
    );
  }

  async function simulateTrigger(triggerType) {
    await flushLayoutSave();
    const d = await api("/api/stream/trigger", "POST", {
      trigger_type: triggerType,
      user: "ViewerDemo",
      gift: triggerType,
    });
    if (d.ok) {
      renderStateNumbersOnly(d.state);
      // Show live previews on canvas for every matched action
      const matching = events.filter((e) => e.active === 1 && e.trigger_type === triggerType);
      let playedSound = false;
      for (const ev of matching) {
        for (const aid of ev.action_ids || []) {
          const act = actions.find((a) => a.id === aid && a.enabled);
          if (act) {
            showCanvasLivePreview(act.id, {
              title: (act.alert_title || `⚡ ${act.name}`).replaceAll("{user}", "ViewerDemo"),
              message: (act.alert_msg || "").replaceAll("{user}", "ViewerDemo"),
              style: act.style || "neon",
              image_url: act.image_url,
              video_url: act.video_url,
              duration: act.duration,
            });
            if (!playedSound) {
              playPreviewSound(act.sound_url);
              playedSound = true;
            }
          }
        }
      }
      toast(
        d.executed_actions?.length
          ? `⚡ Disparadas: ${d.executed_actions.join(", ")}`
          : "Sin acciones activas para ese evento"
      );
    }
  }

  // Action Modal + Live Preview + MyInstants Audio Resolver
  function updateActionModalPreview() {
    const style = document.getElementById("af-style").value || "neon";
    const name = document.getElementById("af-name").value.trim() || "acción";
    const rawTitle = document.getElementById("af-title").value.trim() || `⚡ ${name}`;
    const rawMsg = document.getElementById("af-msg").value.trim();
    const pv = document.getElementById("af-live-preview");
    pv.className = `pv-alert style-${style}`;
    document.getElementById("af-pv-title").textContent = rawTitle
      .replaceAll("{user}", "Koorzha")
      .replaceAll("{gift}", name);
    const msgEl = document.getElementById("af-pv-msg");
    msgEl.textContent = rawMsg.replaceAll("{user}", "Koorzha").replaceAll("{gift}", name);
    msgEl.hidden = !rawMsg;
  }

  function syncAudioModeUi() {
    const mode = document.getElementById("af-sound-mode").value;
    document.getElementById("af-sound-url-wrap").hidden = mode !== "custom";
  }

  ["af-style", "af-anim", "af-name", "af-title", "af-msg"].forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener("input", updateActionModalPreview);
    el.addEventListener("change", updateActionModalPreview);
  });
  document.getElementById("af-sound-mode").addEventListener("change", syncAudioModeUi);

  document.getElementById("af-sound-test-btn").addEventListener("click", async () => {
    const mode = document.getElementById("af-sound-mode").value;
    if (mode !== "custom") {
      playSynthPreset(mode);
      return;
    }
    const input = document.getElementById("af-sound");
    const raw = input.value.trim();
    if (!raw) {
      toast("Pega primero un link .mp3 o de MyInstants");
      return;
    }
    const btn = document.getElementById("af-sound-test-btn");
    btn.textContent = "Resolviendo…";
    try {
      const d = await api("/api/stream/resolve-audio", "POST", { url: raw });
      const finalUrl = d.ok && d.resolved ? d.resolved : raw;
      if (finalUrl !== raw) {
        input.value = finalUrl;
        toast("Link de MyInstants convertido a .mp3 ✓");
      }
      playPreviewSound(finalUrl);
    } finally {
      btn.textContent = "🔊 Probar audio";
    }
  });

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

    const snd = a?.sound_url || "";
    if (!snd) {
      document.getElementById("af-sound-mode").value = "preset:chime";
      document.getElementById("af-sound").value = "";
    } else if (PRESET_SOUNDS.has(snd)) {
      document.getElementById("af-sound-mode").value = snd;
      document.getElementById("af-sound").value = "";
    } else {
      document.getElementById("af-sound-mode").value = "custom";
      document.getElementById("af-sound").value = snd;
    }
    syncAudioModeUi();
    updateActionModalPreview();
    openModal("act-modal");
  }

  function openEventModal(e) {
    document.getElementById("evt-modal-title").textContent = e ? "Editar Evento" : "Nuevo Evento";
    document.getElementById("ef-id").value = e?.id || "";
    document.getElementById("ef-user").value = e?.target_user || "Any";
    document.getElementById("ef-active").checked = e ? Boolean(e.active) : true;
    document.getElementById("ef-trigger").value = e?.trigger_type || "gift_rose";
    const selected = new Set(e?.action_ids || []);
    document.getElementById("ef-actions-box").innerHTML = actions.length
      ? actions
          .map(
            (a) =>
              `<label class="st-chk-pill"><input type="checkbox" value="${esc(a.id)}" ${
                selected.has(a.id) ? "checked" : ""
              }/> ⚡ ${esc(a.name)}</label>`
          )
          .join("")
      : `<span class="st-hint">Crea primero una Acción.</span>`;
    openModal("evt-modal");
  }

  document.getElementById("act-new-btn").addEventListener("click", () => openActionModal(null));
  document.getElementById("layers-add-btn").addEventListener("click", () => openActionModal(null));
  document.getElementById("evt-new-btn").addEventListener("click", () => openEventModal(null));
  document.getElementById("act-search").addEventListener("input", renderActions);
  document.getElementById("evt-search").addEventListener("input", renderEvents);

  document.getElementById("act-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await flushLayoutSave();
    const soundMode = document.getElementById("af-sound-mode").value;
    const soundVal = soundMode === "custom" ? document.getElementById("af-sound").value.trim() : soundMode;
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
      sound_url: soundVal,
    };
    const d = await api("/api/stream/actions/save", "POST", payload);
    if (d.ok) {
      actions = d.actions;
      if (d.state?.layout) layout = mergeLayout(d.state.layout);
      selectedLayerId = d.id;
      renderCanvas();
      renderActions();
      renderEvents();
      closeModal("act-modal");
      toast("Acción guardada con su propia capa ✓");
    }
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
    if (d.ok) {
      events = d.events;
      renderEvents();
      closeModal("evt-modal");
      toast("Evento guardado ✓");
    }
  });

  // Connection Badges
  function updateConnectionBadges(s) {
    const nowMs = s.server_now ? new Date(s.server_now).getTime() : Date.now();
    const ovBadge = document.getElementById("badge-overlay");
    const lvBadge = document.getElementById("badge-live");
    const ovDiff = s.last_overlay_at ? (nowMs - new Date(s.last_overlay_at).getTime()) / 1000 : Infinity;
    const lvDiff = s.last_webhook_at ? (nowMs - new Date(s.last_webhook_at).getTime()) / 1000 : Infinity;

    if (ovDiff < 12) {
      ovBadge.className = "st-conn ok";
      ovBadge.textContent = "🟢 Overlay activo";
    } else {
      ovBadge.className = "st-conn off";
      ovBadge.textContent = "⚪ Overlay cerrado";
    }
    if (lvDiff < 60) {
      lvBadge.className = "st-conn ok";
      lvBadge.textContent = "🟢 Live conectado";
    } else {
      lvBadge.className = "st-conn off";
      lvBadge.textContent = "⚪ Esperando eventos";
    }
  }

  // Live Chat Poll (separate form population from live vote refresh so typing is NEVER overwritten!)
  function syncPollSoundUi(snd) {
    const clean = snd || "preset:chime";
    const modeSel = document.getElementById("lp-sound-mode");
    const urlWrap = document.getElementById("lp-sound-url-wrap");
    const urlInp = document.getElementById("lp-sound");
    const quickSel = document.getElementById("vc-sound-quick");
    if (PRESET_SOUNDS.has(clean)) {
      modeSel.value = clean;
      if (quickSel) quickSel.value = clean;
      urlWrap.hidden = true;
    } else {
      modeSel.value = "custom";
      if (quickSel) quickSel.value = "custom";
      urlInp.value = clean;
      urlWrap.hidden = false;
    }
  }

  function getSelectedPollSound() {
    const mode = document.getElementById("lp-sound-mode").value;
    if (mode === "custom") {
      return document.getElementById("lp-sound").value.trim() || "preset:chime";
    }
    return mode || "preset:chime";
  }

  let pollModePinned = false;

  function setPollModePinned(isPin) {
    pollModePinned = Boolean(isPin);
    const btnTimer = document.getElementById("lp-mode-timer");
    const btnPin = document.getElementById("lp-mode-pin");
    const durWrap = document.getElementById("lp-duration-wrap");
    const presets = document.getElementById("lp-dur-presets");
    const hint = document.getElementById("lp-timer-hint");
    if (btnTimer) {
      btnTimer.classList.toggle("st-btn-primary", !pollModePinned);
      btnTimer.classList.toggle("st-btn-ghost", pollModePinned);
    }
    if (btnPin) {
      btnPin.classList.toggle("st-btn-primary", pollModePinned);
      btnPin.classList.toggle("st-btn-ghost", !pollModePinned);
    }
    if (durWrap) durWrap.hidden = pollModePinned;
    if (presets) presets.hidden = pollModePinned;
    if (hint) {
      hint.innerHTML = pollModePinned
        ? "📌 <strong>Fija:</strong> se queda en pantalla sin temporizador hasta que pulses <strong>Cerrar encuesta</strong> o lances otra."
        : "⏱️ Cuenta regresiva en pantalla → muestra el <strong>ganador animado</strong> 6s → se cierra sola.";
    }
  }

  const DEFAULT_EMOJIS = ["🔥", "💀", "😂", "❤️", "👑", "⚡"];

  function normalizeStyleClient(s) {
    return ["minimal", "versus", "emojis", "likes", "race"].includes(s) ? s : "minimal";
  }

  function syncPollStyleHint() {
    const st = normalizeStyleClient(document.getElementById("lp-style")?.value);
    const hint = document.getElementById("lp-style-hint");
    const lbl = document.getElementById("lp-options-label");
    const ta = document.getElementById("lp-options");
    if (st === "emojis") {
      if (hint) hint.innerHTML = "😍 El chat vota enviando el <strong>emoji</strong> de su tarjeta (ej. <code>🔥</code>, <code>💀</code>, <code>😂</code>).";
      if (lbl) lbl.textContent = "Tarjetas con Emoji (si no pones emoji se asigna solo)";
      if (ta) ta.placeholder = "🔥 Épico\n💀 F en el chat\n😂 Me muero";
    } else if (st === "likes") {
      if (hint) hint.innerHTML = "❤️ Pon <strong>1 número</strong> (ej. <code>300</code>) para Reto de Likes, o <strong>2 opciones</strong> para ❤️ Tap Likes vs 💬 Escribir 2.";
      if (lbl) lbl.textContent = "Meta de Likes (1 línea con número) o 2 opciones (Likes vs Chat)";
      if (ta) ta.placeholder = "300";
    } else if (st === "race") {
      if (hint) hint.innerHTML = "🏁 Cada voto con <code>1</code>, <code>2</code>, <code>3</code> o nombre hace avanzar al corredor hacia la meta.";
      if (lbl) lbl.textContent = "Corredores (uno por línea — máx. 6)";
      if (ta) ta.placeholder = "🏎️ Rojo\n🚀 Azul\n⚡ Verde";
    } else if (st === "versus") {
      if (hint) hint.innerHTML = "⚔️ Duelo 1 contra 1: el chat vota con <code>1</code> o <code>2</code> (o el nombre).";
      if (lbl) lbl.textContent = "2 Opciones enfrentadas";
      if (ta) ta.placeholder = "Sobrevivo\nMuero";
    } else {
      if (hint) hint.innerHTML = "🖤 Lista limpia: el chat vota con <code>1</code>, <code>2</code>, <code>!1</code> o el texto.";
      if (lbl) lbl.textContent = "Opciones (una por línea — máx. 6)";
      if (ta) ta.placeholder = "Minecraft\nRoblox";
    }
  }

  function populateLivePollForm() {
    document.getElementById("lp-question").value = livePoll.question || "";
    document.getElementById("lp-style").value = normalizeStyleClient(livePoll.style);
    if (livePoll.style === "likes" && Number(livePoll.like_target) > 0 && (livePoll.options || []).length === 1) {
      document.getElementById("lp-options").value = String(livePoll.like_target);
    } else {
      document.getElementById("lp-options").value = (livePoll.options || []).map((o) => o.label).join("\n");
    }
    const durEl = document.getElementById("lp-duration");
    if (durEl) durEl.value = Math.max(10, Math.min(300, Number(livePoll.duration || 60)));
    setPollModePinned(Boolean(livePoll.pinned || livePoll.always_active));
    syncPollStyleHint();
    syncPollSoundUi(livePoll.sound_url || "preset:chime");
    renderLivePollVotesOnly();
  }

  function renderLivePollVotesOnly() {
    const pill = document.getElementById("lp-status-pill");
    const launchBtn = document.getElementById("lp-launch-btn");
    const stopBtn = document.getElementById("lp-stop-btn");
    const saveBtn = document.getElementById("lp-save-btn");
    const hideQuick = document.getElementById("vc-hide-poll-btn");
    const isPinnedNow = Boolean(livePoll.pinned || livePoll.always_active);

    if (livePoll.active) {
      pill.textContent = isPinnedNow ? "📌 Fija en pantalla" : `🟢 En vivo (${Number(livePoll.duration || 60)}s)`;
      if (launchBtn) launchBtn.textContent = "🔄 Relanzar (0 votos)";
      if (stopBtn) stopBtn.hidden = false;
      if (saveBtn) saveBtn.textContent = "💾 Actualizar en vivo";
    } else {
      pill.textContent = "⚪ Sin encuesta activa";
      if (launchBtn) launchBtn.textContent = "🚀 Lanzar encuesta";
      if (stopBtn) stopBtn.hidden = true;
      if (saveBtn) saveBtn.textContent = "💾 Guardar ajustes";
    }
    if (hideQuick) hideQuick.hidden = !livePoll.active;

    const opts = livePoll.options || [];
    const isLikesGoal = livePoll.style === "likes" && Number(livePoll.like_target) > 0 && opts.length === 1;
    const total = isLikesGoal
      ? Math.max(1, Number(livePoll.like_target || 100))
      : opts.reduce((s, o) => s + Number(o.votes || 0), 0);
    const preview = document.getElementById("lp-votes-preview");
    preview.innerHTML = opts
      .map((o, idx) => {
        const votes = Number(o.votes || 0);
        const pct = total > 0 ? Math.min(100, Math.round((votes / total) * 100)) : 0;
        const badge = isLikesGoal ? "❤️ Meta" : (o.emoji || o.cmd || `!${idx + 1}`);
        const simBtn = isLikesGoal || (livePoll.style === "likes" && idx === 0)
          ? `<button type="button" class="st-btn-mini" data-lp-like="${isLikesGoal ? 25 : 1}">${isLikesGoal ? "+25 ❤️" : "+1 ❤️"}</button>`
          : `<button type="button" class="st-btn-mini" data-lp-vote="${esc(o.emoji || o.cmd)}">+1</button>`;
        return `
          <div class="st-poll-bar-row">
            <div class="st-poll-bar-fill" style="width:${pct}%"></div>
            <span><strong>${esc(badge)}</strong> ${esc(isLikesGoal ? `${votes} / ${total} Likes` : o.label)}</span>
            <div style="display:flex;align-items:center;gap:.45rem">
              <span><strong>${votes}</strong> (${pct}%)</span>
              ${simBtn}
            </div>
          </div>`;
      })
      .join("");

    preview.querySelectorAll("[data-lp-like]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!livePoll.active) await saveLivePoll(true, false);
        const amt = Number(b.dataset.lpLike || 1);
        const d = await api("/api/stream/likes", "POST", { likes: amt, bursts: 1, user: "TestLikes" });
        if (d.ok && d.live_poll) {
          livePoll = d.live_poll;
          renderLivePollVotesOnly();
          toast(`+${amt} ❤️ sumados`);
        }
      })
    );

    preview.querySelectorAll("[data-lp-vote]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!livePoll.active) {
          await saveLivePoll(true, false);
        }
        const d = await api("/api/stream/chat", "POST", { user: "TestViewer", text: b.dataset.lpVote });
        if (d.ok) {
          livePoll = d.live_poll;
          renderLivePollVotesOnly();
          toast(`Voto sumado: ${d.matched || b.dataset.lpVote}`);
        }
      })
    );
  }

  async function saveLivePoll(overrideActive, resetVotes) {
    const lines = document
      .getElementById("lp-options")
      .value.split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    const chosenStyle = normalizeStyleClient(document.getElementById("lp-style").value);
    const prevMap = new Map((livePoll.options || []).map((o) => [o.label.toLowerCase(), o.votes || 0]));
    let likeTarget = 0;
    let options = [];
    if (chosenStyle === "likes" && lines.length === 1 && /^\d+$/.test(lines[0].replace(/[^\d]/g, ""))) {
      likeTarget = Math.max(10, Math.min(1000000, Number(lines[0].replace(/[^\d]/g, "")) || 300));
      options = [{ cmd: "❤️", emoji: "❤️", label: `Meta ${likeTarget} Likes`, votes: resetVotes ? 0 : (livePoll.options?.[0]?.votes || 0) }];
    } else {
      const defLines = chosenStyle === "likes" ? ["Tap Likes", "Comentar 2"] : chosenStyle === "emojis" ? ["🔥 Épico", "💀 F", "😂 Risa"] : chosenStyle === "race" ? ["🏎️ Rojo", "🚀 Azul", "⚡ Verde"] : ["Minecraft", "Roblox"];
      options = (lines.length ? lines : defLines).map((lbl, i) => ({
        cmd: `!${i + 1}`,
        emoji: chosenStyle === "emojis" ? DEFAULT_EMOJIS[i % DEFAULT_EMOJIS.length] : "",
        label: lbl,
        votes: resetVotes ? 0 : prevMap.get(lbl.toLowerCase()) || 0,
      }));
    }
    const nextActive = typeof overrideActive === "boolean" ? overrideActive : livePoll.active;
    const soundUrl = getSelectedPollSound();
    const pinned = Boolean(pollModePinned);
    const duration = Math.max(10, Math.min(300, Math.round(Number(document.getElementById("lp-duration")?.value || 60))));
    const payload = {
      active: nextActive,
      question: document.getElementById("lp-question").value.trim() || "¿Qué jugamos hoy?",
      style: chosenStyle,
      like_target: likeTarget,
      sound_url: soundUrl,
      pinned,
      always_active: false,
      duration,
      bump_launch: Boolean(resetVotes || (nextActive && !livePoll.active)),
      options,
    };
    const d = await api("/api/stream/poll-config", "POST", payload);
    if (d.ok) {
      livePoll = d.state.live_poll;
      populateLivePollForm();
      toast(!nextActive ? "Encuesta cerrada ✓" : resetVotes ? "Encuesta lanzada en pantalla ✓" : "Ajustes guardados ✓");
    }
  }

  document.getElementById("lp-sound-mode").addEventListener("change", () => {
    const val = document.getElementById("lp-sound-mode").value;
    document.getElementById("lp-sound-url-wrap").hidden = val !== "custom";
    const quickSel = document.getElementById("vc-sound-quick");
    if (quickSel) quickSel.value = val;
  });

  async function previewSelectedPollSound() {
    const mode = document.getElementById("lp-sound-mode").value;
    if (mode !== "custom") {
      playSynthPreset(mode);
      return;
    }
    const inp = document.getElementById("lp-sound");
    const raw = inp.value.trim();
    if (!raw) {
      toast("Pega primero un link .mp3 o de MyInstants");
      return;
    }
    const btn = document.getElementById("lp-sound-test-btn");
    btn.textContent = "Resolviendo…";
    try {
      const d = await api("/api/stream/resolve-audio", "POST", { url: raw });
      const finalUrl = d.ok && d.resolved ? d.resolved : raw;
      if (finalUrl !== raw) {
        inp.value = finalUrl;
        toast("Audio MyInstants listo ✓");
      }
      playPreviewSound(finalUrl);
    } finally {
      btn.textContent = "🔊 Probar";
    }
  }

  document.getElementById("lp-sound-test-btn").addEventListener("click", previewSelectedPollSound);
  document.getElementById("vc-sound-preview-btn").addEventListener("click", previewSelectedPollSound);

  document.getElementById("vc-sound-quick").addEventListener("change", () => {
    const val = document.getElementById("vc-sound-quick").value;
    document.getElementById("lp-sound-mode").value = val;
    document.getElementById("lp-sound-url-wrap").hidden = val !== "custom";
    if (val === "custom") {
      const pollsTab = document.querySelector('[data-tab="polls"]');
      if (pollsTab) pollsTab.click();
      document.getElementById("lp-sound").focus();
      toast("Pega tu link MP3 o MyInstants aquí");
    } else {
      playSynthPreset(val);
    }
  });

  document.getElementById("vc-hide-poll-btn").addEventListener("click", () => saveLivePoll(false, false));

  document.getElementById("lp-style")?.addEventListener("change", syncPollStyleHint);
  document.getElementById("lp-mode-timer")?.addEventListener("click", () => setPollModePinned(false));
  document.getElementById("lp-mode-pin")?.addEventListener("click", () => setPollModePinned(true));
  document.querySelectorAll("[data-lp-dur]").forEach((b) =>
    b.addEventListener("click", () => {
      const el = document.getElementById("lp-duration");
      if (el) el.value = b.dataset.lpDur;
      setPollModePinned(false);
    })
  );

  document.getElementById("lp-launch-btn")?.addEventListener("click", () => saveLivePoll(true, true));
  document.getElementById("lp-stop-btn")?.addEventListener("click", () => saveLivePoll(false, false));
  document.getElementById("lp-save-btn").addEventListener("click", () => saveLivePoll(undefined, false));

  function isFocused(id) {
    return document.activeElement && document.activeElement.id === id;
  }

  function renderStateNumbersOnly(s) {
    if (!s) return;
    updateConnectionBadges(s);
    if (s.live_poll) {
      livePoll = s.live_poll;
      renderLivePollVotesOnly();
    }
    if (!isFocused("goal-current")) document.getElementById("goal-current").value = Number(s.goal_current || 0);
    if (!isFocused("goal-target")) document.getElementById("goal-target").value = Number(s.goal_target || 100);
    const pct = Math.min(
      100,
      Math.round((Number(s.goal_current || 0) / Math.max(1, Number(s.goal_target || 1))) * 100)
    );
    document.getElementById("goal-pct").textContent = `${pct}%`;
    document.getElementById("goal-bar").style.width = `${pct}%`;

    if (!isFocused("ctr-value")) document.getElementById("ctr-value").value = Number(s.counter_value || 0);
    document.getElementById("ctr-big").textContent = String(s.counter_value || 0);
    document.getElementById("wh-last-pill").textContent = s.wheel_last_prize || "—";
  }

  function renderFullState(s) {
    if (!s) return;
    document.getElementById("goal-title").value = s.goal_title || "";
    document.getElementById("ctr-title").value = s.counter_title || "";
    const prizes = s.wheel_prizes || [];
    document.getElementById("wh-prizes").value = prizes.join("\n");
    renderMiniWheel(prizes);
    if (s.live_poll) {
      livePoll = s.live_poll;
      populateLivePollForm();
    }
    renderStateNumbersOnly(s);
    if (s.layout && !draggingEl && !layoutDirty) {
      layout = mergeLayout(s.layout);
      renderCanvas();
    }
  }

  function renderLinks() {
    const enc = encodeURIComponent(key);
    const master = `${location.origin}/overlay/all${enc ? `?key=${enc}` : ""}`;
    document.getElementById("master-overlay-url").textContent = master;
    document.getElementById("open-master-link").href = master;
    document.getElementById("copy-master-btn").onclick = () => {
      navigator.clipboard?.writeText(master).catch(() => {});
      toast("Link único copiado ✓");
    };
    const wh = `${location.origin}/api/stream/trigger${enc ? `?key=${enc}` : ""}`;
    document.getElementById("webhook-url").textContent = wh;
    document.getElementById("copy-webhook-btn").onclick = () => {
      navigator.clipboard?.writeText(wh).catch(() => {});
      toast("Webhook de eventos copiado ✓");
    };
    const chatWh = `${location.origin}/api/stream/chat${enc ? `?key=${enc}` : ""}`;
    document.getElementById("chat-webhook-url").textContent = chatWh;
    document.getElementById("copy-chat-webhook-btn").onclick = () => {
      navigator.clipboard?.writeText(chatWh).catch(() => {});
      toast("Webhook de chat copiado ✓");
    };
  }

  document.getElementById("st-logout-btn").addEventListener("click", async () => {
    localStorage.removeItem(STORAGE_KEY);
    key = "";
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    location.reload();
  });

  // Goal, Counter, Quick Alert & Wheel Controls
  async function saveGoal(delta) {
    const title = document.getElementById("goal-title").value.trim();
    const cur = Number(document.getElementById("goal-current").value || 0) + (delta || 0);
    const target = Math.max(1, Number(document.getElementById("goal-target").value || 100));
    const d = await api("/api/stream/goal", "POST", { title, current: Math.max(0, cur), target });
    if (d.ok) {
      renderStateNumbersOnly(d.state);
      toast("Meta actualizada ✓");
    }
  }
  document.getElementById("goal-save-btn").addEventListener("click", () => saveGoal(0));
  document.querySelectorAll("[data-gdelta]").forEach((b) =>
    b.addEventListener("click", () => saveGoal(Number(b.dataset.gdelta)))
  );

  async function saveCounter(val, isDelta) {
    const title = document.getElementById("ctr-title").value.trim();
    const next = isDelta ? Number(document.getElementById("ctr-value").value || 0) + val : val;
    const d = await api("/api/stream/counter", "POST", { title, value: next });
    if (d.ok) {
      renderStateNumbersOnly(d.state);
      toast("Contador actualizado ✓");
    }
  }
  document.getElementById("ctr-save-btn").addEventListener("click", () =>
    saveCounter(Number(document.getElementById("ctr-value").value || 0), false)
  );
  document.getElementById("ctr-reset-btn").addEventListener("click", () => saveCounter(0, false));
  document.querySelectorAll("[data-cdelta]").forEach((b) =>
    b.addEventListener("click", () => saveCounter(Number(b.dataset.cdelta), true))
  );

  document.getElementById("alert-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await flushLayoutSave();
    const title = document.getElementById("al-title").value.trim();
    const message = document.getElementById("al-msg").value.trim();
    const style = document.getElementById("al-style").value;
    const anim = document.getElementById("al-anim").value;
    const soundUrl = document.getElementById("al-sound-preset").value;
    const duration = Number(document.getElementById("al-dur").value || 5);
    const d = await api("/api/stream/alert", "POST", {
      title,
      message,
      style,
      anim,
      sound_url: soundUrl,
      duration,
    });
    if (d.ok) {
      showCanvasLivePreview("alerts", { title, message, style, duration });
      playPreviewSound(soundUrl);
      toast("📢 Alerta Rápida enviada ✓");
    }
  });

  const getPrizes = () =>
    document
      .getElementById("wh-prizes")
      .value.split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

  document.getElementById("wh-save-btn").addEventListener("click", async () => {
    const d = await api("/api/stream/wheel", "POST", { action: "save", prizes: getPrizes() });
    if (d.ok) {
      renderMiniWheel(d.state.wheel_prizes || []);
      toast("Premios guardados ✓");
    }
  });

  document.getElementById("wh-spin-btn").addEventListener("click", async () => {
    await flushLayoutSave();
    const prizes = getPrizes();
    const d = await api("/api/stream/wheel", "POST", { action: "spin", prizes });
    if (d.ok) {
      document.getElementById("wh-last-pill").textContent = d.state.wheel_last_prize || "—";
      renderMiniWheel(d.state.wheel_prizes);
      spinMiniWheel(d.state.wheel_prizes, d.state.wheel_last_prize);
      playSynthPreset("preset:victory");
      toast(`🎡 Ganador: ${d.state.wheel_last_prize}`);
    }
  });

  // Tab 4 Quick Simulators
  document.querySelectorAll("[data-quick-sim]").forEach((btn) =>
    btn.addEventListener("click", () => simulateTrigger(btn.dataset.quickSim))
  );
  document.getElementById("sim-chat-vote-btn").addEventListener("click", async () => {
    if (!livePoll.active) await saveLivePoll(true, false);
    const d = await api("/api/stream/chat", "POST", { user: "ChatSim", text: "!1" });
    if (d.ok) {
      livePoll = d.live_poll;
      renderLivePollVotesOnly();
      toast(`💬 Voto !1 registrado (${d.matched || "Opción 1"})`);
    }
  });

  // Voice + AI Command Controller (Universal MediaRecorder + Cloudflare Workers AI Whisper — works on Brave, Edge, Chrome, Firefox, PC, Android & iOS)
  (function initVoiceAiBar() {
    const micBtn = document.getElementById("vc-mic-btn");
    const micIcon = document.getElementById("vc-mic-icon");
    const micLabel = document.getElementById("vc-mic-label");
    const vcForm = document.getElementById("vc-form");
    const vcInput = document.getElementById("vc-input");
    const vcSendBtn = document.getElementById("vc-send-btn");
    const vcStatus = document.getElementById("vc-status");
    if (!micBtn || !vcForm) return;

    let mediaRecorder = null;
    let activeStream = null;
    let vadRaf = 0;
    let maxRecordTimer = null;
    let audioChunks = [];
    let recordStartedAt = 0;
    let listening = false;
    let busy = false;

    function setVoiceStatus(msg, kind) {
      vcStatus.textContent = msg;
      vcStatus.className = `st-voice-status${kind === "err" ? " is-err" : kind === "ok" ? " is-ok" : ""}`;
    }

    function setListeningUi(on) {
      listening = on;
      micBtn.classList.toggle("is-listening", on);
      micIcon.textContent = on ? "🔴" : "🎤";
      micLabel.textContent = on ? "Enviar voz" : "Dictar a IA";
    }

    function cleanupMicStream() {
      cancelAnimationFrame(vadRaf);
      vadRaf = 0;
      clearTimeout(maxRecordTimer);
      maxRecordTimer = null;
      if (activeStream) {
        activeStream.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
        activeStream = null;
      }
    }

    function handleCommandResult(d, spokenText) {
      if (!d || !d.ok) {
        const heardPrefix = d?.transcript ? `Escuché «${d.transcript}» · ` : "";
        setVoiceStatus(`⚠️ ${heardPrefix}${d?.error || "No se pudo ejecutar la orden"}`, "err");
        toast(d?.error || "Orden no reconocida");
        return;
      }
      if (d.state) {
        renderFullState(d.state);
      }
      if (d.intent === "poll_start" && d.state?.live_poll) {
        playPreviewSound(d.state.live_poll.sound_url || "preset:chime");
      } else if (d.intent === "wheel_spin" && d.state) {
        spinMiniWheel(d.state.wheel_prizes || [], d.state.wheel_last_prize);
        playSynthPreset("preset:victory");
      } else if (d.intent === "alert" && d.alert) {
        showCanvasLivePreview("alerts", d.alert);
        playPreviewSound(d.alert.sound_url || "preset:chime");
      }
      vcInput.value = "";
      const summary = d.summary || "Orden aplicada en el stream ✓";
      const heard = d.transcript || spokenText || "";
      setVoiceStatus(heard ? `✓ «${heard}» → ${summary}` : `✓ ${summary}`, "ok");
      toast(summary);
    }

    async function submitAiTextCommand(rawText) {
      const text = String(rawText || "").trim();
      if (!text || busy) return;
      busy = true;
      micBtn.classList.add("is-busy");
      vcSendBtn.disabled = true;
      setVoiceStatus(`🤖 Procesando: "${text}"…`, "");
      try {
        const d = await api("/api/stream/ai-command", "POST", {
          text,
          default_sound: getSelectedPollSound(),
        });
        handleCommandResult(d, text);
      } catch {
        setVoiceStatus("⚠️ Error de red al contactar con MiniBio.", "err");
      } finally {
        busy = false;
        micBtn.classList.remove("is-busy");
        vcSendBtn.disabled = false;
      }
    }

    function blobToBase64(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = String(reader.result || "");
          const comma = res.indexOf(",");
          resolve(comma >= 0 ? res.slice(comma + 1) : res);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }

    async function submitAiAudioBlob(blob) {
      if (!blob || blob.size < 350 || busy) {
        setVoiceStatus("Habla una frase corta y vuelve a pulsar para enviar.", "err");
        return;
      }
      busy = true;
      micBtn.classList.add("is-busy");
      vcSendBtn.disabled = true;
      setVoiceStatus("🤖 Transcribiendo voz con Whisper IA…", "");
      try {
        const audioBase64 = await blobToBase64(blob);
        const d = await api("/api/stream/ai-voice", "POST", {
          audio_base64: audioBase64,
          mime_type: blob.type || "audio/webm",
          default_sound: getSelectedPollSound(),
        });
        if (d?.transcript) vcInput.value = d.transcript;
        handleCommandResult(d, d?.transcript || "");
      } catch {
        setVoiceStatus("⚠️ Error al enviar audio a Cloudflare Workers AI.", "err");
      } finally {
        busy = false;
        micBtn.classList.remove("is-busy");
        vcSendBtn.disabled = false;
      }
    }

    function stopRecordingNow() {
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        try { mediaRecorder.stop(); } catch {}
      } else {
        cleanupMicStream();
        setListeningUi(false);
      }
    }

    function startSilenceWatcher(stream) {
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        const buf = new Float32Array(analyser.fftSize);
        let spokeOnce = false;
        let loudFrames = 0;
        let silentSince = 0;

        const tick = () => {
          if (!listening || !activeStream) {
            try { source.disconnect(); } catch {}
            return;
          }
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          const rms = Math.sqrt(sum / buf.length);
          const now = performance.now();

          if (rms > 0.024) {
            loudFrames++;
            if (loudFrames >= 4) spokeOnce = true;
            silentSince = 0;
          } else if (spokeOnce && rms < 0.014) {
            if (!silentSince) silentSince = now;
            else if (now - silentSince > 1400 && now - recordStartedAt > 1100) {
              try { source.disconnect(); } catch {}
              stopRecordingNow();
              return;
            }
          }
          vadRaf = requestAnimationFrame(tick);
        };
        vadRaf = requestAnimationFrame(tick);
      } catch {}
    }

    vcForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (listening) {
        stopRecordingNow();
        return;
      }
      submitAiTextCommand(vcInput.value);
    });

    micBtn.addEventListener("click", async () => {
      getAudioCtx();
      if (busy) return;
      if (listening) {
        stopRecordingNow();
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
        vcInput.focus();
        setVoiceStatus("Tu navegador no soporta grabación directa; usa el 🎤 del teclado y pulsa ⚡ Lanzar.", "err");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        activeStream = stream;
        audioChunks = [];

        const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
        let mimeType = "";
        for (const c of candidates) {
          if (typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported(c)) {
            mimeType = c;
            break;
          }
        }

        mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        recordStartedAt = performance.now();

        mediaRecorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) audioChunks.push(ev.data);
        };

        mediaRecorder.onerror = () => {
          cleanupMicStream();
          setListeningUi(false);
          setVoiceStatus("⚠️ No se pudo grabar el micrófono.", "err");
        };

        mediaRecorder.onstop = () => {
          const finalType = mediaRecorder?.mimeType || mimeType || "audio/webm";
          const elapsed = performance.now() - recordStartedAt;
          cleanupMicStream();
          setListeningUi(false);
          const blob = new Blob(audioChunks, { type: finalType });
          audioChunks = [];
          if (elapsed < 320 || blob.size < 350) {
            setVoiceStatus("Grabación muy corta. Toca 🎤 Dictar a IA, di tu orden y toca 🔴 Enviar voz.", "err");
            return;
          }
          submitAiAudioBlob(blob);
        };

        mediaRecorder.start(200);
        setListeningUi(true);
        setVoiceStatus("🎙️ Grabando… di tu orden y haz una pausa (o toca 🔴 Enviar voz).", "");
        startSilenceWatcher(stream);
        maxRecordTimer = setTimeout(() => {
          if (listening) stopRecordingNow();
        }, 11000);
      } catch (err) {
        cleanupMicStream();
        setListeningUi(false);
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setVoiceStatus("⚠️ Permiso de micrófono denegado. Actívalo en el candado de la barra de dirección.", "err");
        } else if (name === "NotFoundError") {
          setVoiceStatus("⚠️ No se detectó ningún micrófono conectado.", "err");
        } else {
          setVoiceStatus(`⚠️ No se pudo abrir el micrófono (${name || "error"}).`, "err");
        }
      }
    });
  })();

  // Auto-Q&A Toggle + Authorized Chat Users
  function renderAutoQaButton() {
    const btn = document.getElementById("vc-auto-qa-btn");
    if (!btn) return;
    btn.textContent = autoQaEnabled ? "🤖 Auto-Q&A: ON" : "🤖 Auto-Q&A: OFF";
    btn.className = `st-btn st-btn-sm ${autoQaEnabled ? "st-btn-primary" : "st-btn-ghost"}`;
  }

  function renderChatUsers() {
    const box = document.getElementById("cu-list");
    const pill = document.getElementById("cu-count-pill");
    if (!box) return;
    const authCount = chatUsers.filter((u) => u.authorized).length;
    if (pill) pill.textContent = `${authCount} autorizado${authCount === 1 ? "" : "s"}`;
    if (!chatUsers.length) {
      box.innerHTML = `<div class="st-empty">Aún no hay usuarios detectados. Aparecerán aquí en cuanto escriban en el chat del stream.</div>`;
      return;
    }
    box.innerHTML = chatUsers
      .map(
        (u) => `
          <div class="st-item-row">
            <div class="st-item-main">
              <div class="st-item-title">
                <span>👤 ${esc(u.username)}</span>
                ${u.authorized ? `<span class="st-tag style">✓ Autorizado</span>` : `<span class="st-tag">Chat</span>`}
              </div>
            </div>
            <div class="st-item-controls">
              <button type="button" class="st-btn st-btn-sm ${u.authorized ? "st-btn-danger" : "st-btn-primary"}" data-cu-toggle="${esc(u.username)}" data-cu-next="${u.authorized ? "0" : "1"}">
                ${u.authorized ? "Quitar permiso" : "Autorizar"}
              </button>
            </div>
          </div>`
      )
      .join("");

    box.querySelectorAll("[data-cu-toggle]").forEach((b) =>
      b.addEventListener("click", async () => {
        const username = b.dataset.cuToggle;
        const authorized = b.dataset.cuNext === "1";
        const d = await api("/api/stream/chat-users/toggle", "POST", { username, authorized });
        if (d.ok) {
          chatUsers = d.chat_users || [];
          renderChatUsers();
          toast(authorized ? `✓ ${username} autorizado para crear encuestas` : `Permiso quitado a ${username}`);
        }
      })
    );
  }

  document.getElementById("vc-auto-qa-btn")?.addEventListener("click", async () => {
    const next = !autoQaEnabled;
    const d = await api("/api/stream/auto-qa", "POST", { enabled: next });
    if (d.ok) {
      autoQaEnabled = Boolean(d.auto_qa);
      renderAutoQaButton();
      toast(autoQaEnabled ? "🤖 Auto-Q&A activado con filtro IA ✓" : "Auto-Q&A desactivado");
    }
  });

  // Initial Boot + Non-intrusive 5s Heartbeat
  api("/api/stream/state")
    .then((d) => {
      if (!d.ok) return;
      if (d.stream_key) {
        key = d.stream_key;
        localStorage.setItem(STORAGE_KEY, key);
      }
      actions = d.actions || [];
      events = d.events || [];
      autoQaEnabled = Boolean(d.auto_qa);
      chatUsers = d.chat_users || [];
      if (actions.length && !selectedLayerId) selectedLayerId = actions[0].id;
      renderFullState(d.state);
      renderActions();
      renderEvents();
      renderLinks();
      renderAutoQaButton();
      renderChatUsers();
    })
    .catch(() => {});

  setInterval(() => {
    if (draggingEl || layoutDirty) return;
    api("/api/stream/state")
      .then((d) => {
        if (!d.ok) return;
        renderStateNumbersOnly(d.state);
        if (Array.isArray(d.chat_users)) {
          chatUsers = d.chat_users;
          renderChatUsers();
        }
      })
      .catch(() => {});
  }, 5000);
})();
