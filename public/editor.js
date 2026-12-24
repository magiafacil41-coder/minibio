(function () {
  const ICON_META = {
    header: { cls: "ic-header", icon: "👤", label: "Header" },
    links: { cls: "ic-links", icon: "🔗", label: "Links" },
    images: { cls: "ic-images", icon: "🖼️", label: "Images" },
    followers: { cls: "ic-followers", icon: "123", label: "Follower count" },
    divider: { cls: "ic-divider", icon: "▢", label: "Space and dividers" },
    text: { cls: "ic-text", icon: "TT", label: "Text" },
    poll: { cls: "ic-header", icon: "📊", label: "Encuesta" },
    wheel: { cls: "ic-header", icon: "🎡", label: "Ruleta" },
    qa: { cls: "ic-header", icon: "❓", label: "Preguntas (Q&A)" },
    newsletter: { cls: "ic-links", icon: "✉️", label: "Lista VIP" },
    countdown: { cls: "ic-text", icon: "⏳", label: "Cuenta regresiva" },
    reaction: { cls: "ic-header", icon: "♥", label: "Likes" },
  };

  const NETWORKS = window.MiniBioRenderer.SOCIAL_NETWORKS || [
    "youtube","instagram","tiktok","whatsapp","twitch","x","kick","discord","spotify","github","telegram","facebook","threads","linkedin","roblox","minecraft","steam","paypal","kofi","email","web"
  ];

  let state = { pages: [], blocks: [] };
  let activePageId = "principal";
  let editingBlockId = null;
  let draggingId = null;
  let saveTimer = null;

  const esc = window.MiniBioRenderer.esc;
  const statusEl = document.getElementById("save-status");
  const tabsEl = document.getElementById("page-tabs");
  const listEl = document.getElementById("blocks-list");
  const phoneEl = document.getElementById("phone-preview");
  const toastEl = document.getElementById("ed-toast");

  const showToast = (msg) => { toastEl.textContent = msg; toastEl.hidden = false; setTimeout(() => (toastEl.hidden = true), 1600); };
  const setStatus = (t, s) => { statusEl.textContent = t; statusEl.classList.toggle("saving", Boolean(s)); };

  function scheduleSave() {
    setStatus("Guardando…", true);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        const res = await fetch("/api/bio/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pages: state.pages, blocks: state.blocks }) });
        const data = await res.json();
        setStatus(data.ok ? "Guardado ✓" : "Error al guardar", !data.ok);
      } catch {
        setStatus("Sin conexión", true);
      }
    }, 350);
  }

  const pageBlocks = (pid) => state.blocks.filter((b) => b.page_id === pid).sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  const normalizeSort = (pid) => pageBlocks(pid).forEach((b, i) => (b.sort_order = i));

  function blockSummary(b) {
    const d = b.data || {};
    if (b.type === "header") return d.name || "Perfil";
    if (b.type === "links") return (d.items || []).map((i) => i.label).filter(Boolean).join(", ") || "Sin enlaces";
    if (b.type === "text") return d.heading || (d.body || "").slice(0, 32) || "Texto";
    if (b.type === "followers") return `${d.count || "0"} · ${d.platform || ""}`;
    if (b.type === "images") return d.caption || "Imagen";
    if (b.type === "divider") return d.style === "space" ? `Espacio (${d.height || 24}px)` : "Línea divisoria";
    if (b.type === "poll") return d.question || "Encuesta";
    if (b.type === "wheel") return `${d.title || "Ruleta"} (${(d.options || []).length} premios)`;
    if (b.type === "qa") return d.title || "Preguntas anónimas";
    if (b.type === "newsletter") return d.title || "Lista VIP";
    if (b.type === "countdown") return d.title || "Cuenta regresiva";
    if (b.type === "reaction") return d.label || "Botón de Likes";
    return "";
  }

  function renderTabs() {
    tabsEl.innerHTML = state.pages.map((p) => `<button type="button" class="page-tab-btn ${p.id === activePageId ? "active" : ""}" data-page-id="${esc(p.id)}">${esc(p.title)}</button>`).join("");
    tabsEl.querySelectorAll(".page-tab-btn").forEach((btn) => btn.addEventListener("click", () => { activePageId = btn.dataset.pageId; renderAll(); }));
  }

  function renderBlocksList() {
    const blocks = pageBlocks(activePageId);
    listEl.innerHTML = blocks.map((b, idx) => {
      const meta = ICON_META[b.type] || { cls: "ic-divider", icon: "•", label: b.type };
      const visible = b.is_visible !== 0 && b.is_visible !== false;
      return `
        <div class="block-row ${visible ? "" : "is-hidden"}" draggable="true" data-id="${esc(b.id)}">
          <span class="drag-handle" title="Arrastrar">⋮⋮</span>
          <span class="b-icon ${meta.cls}">${meta.icon}</span>
          <div class="block-row-text" data-edit="${esc(b.id)}"><strong>${esc(b.label || meta.label)}</strong><small>${esc(blockSummary(b))}</small></div>
          <div class="block-actions">
            <button type="button" class="icon-btn icon-btn-flat" data-move-up="${esc(b.id)}" ${idx === 0 ? "disabled" : ""} title="Subir">↑</button>
            <button type="button" class="icon-btn icon-btn-flat" data-edit="${esc(b.id)}" title="Editar">⋯</button>
            <button type="button" class="icon-btn icon-btn-flat" data-toggle="${esc(b.id)}" title="${visible ? "Ocultar" : "Mostrar"}">${visible ? "👁" : "◡"}</button>
          </div>
        </div>`;
    }).join("");

    listEl.querySelectorAll("[data-edit]").forEach((el) => el.addEventListener("click", () => openEditModal(el.dataset.edit)));
    listEl.querySelectorAll("[data-toggle]").forEach((el) => el.addEventListener("click", () => {
      const blk = state.blocks.find((x) => x.id === el.dataset.toggle);
      if (!blk) return;
      blk.is_visible = blk.is_visible ? 0 : 1;
      renderAll(); scheduleSave();
    }));
    listEl.querySelectorAll("[data-move-up]").forEach((el) => el.addEventListener("click", () => {
      const arr = pageBlocks(activePageId);
      const i = arr.findIndex((x) => x.id === el.dataset.moveUp);
      if (i <= 0) return;
      const tmp = arr[i - 1].sort_order; arr[i - 1].sort_order = arr[i].sort_order; arr[i].sort_order = tmp;
      normalizeSort(activePageId); renderAll(); scheduleSave();
    }));
    listEl.querySelectorAll(".block-row").forEach((row) => {
      row.addEventListener("dragstart", () => { draggingId = row.dataset.id; row.classList.add("dragging"); });
      row.addEventListener("dragend", () => { row.classList.remove("dragging"); draggingId = null; });
      row.addEventListener("dragover", (e) => e.preventDefault());
      row.addEventListener("drop", () => {
        const targetId = row.dataset.id;
        if (!draggingId || draggingId === targetId) return;
        const arr = pageBlocks(activePageId);
        const f = arr.findIndex((x) => x.id === draggingId);
        const t = arr.findIndex((x) => x.id === targetId);
        if (f < 0 || t < 0) return;
        const [mv] = arr.splice(f, 1); arr.splice(t, 0, mv);
        arr.forEach((b, i) => (b.sort_order = i));
        renderAll(); scheduleSave();
      });
    });
  }

  const ALL_MODALS = ["add-modal", "edit-modal", "pages-modal", "qa-modal"];
  const renderPreview = () => window.MiniBioRenderer.renderBioPage(phoneEl, state, activePageId, { preview: true, onPageChange(p) { activePageId = p; renderAll(); }, onShare: copyPublicLink });
  const renderAll = () => { renderTabs(); renderBlocksList(); renderPreview(); };
  const copyPublicLink = () => { navigator.clipboard?.writeText(`${location.origin}/koorzha`).catch(() => {}); showToast("Copiado: /koorzha"); };
  const openModal = (id) => {
    ALL_MODALS.forEach((m) => {
      const el = document.getElementById(m);
      if (el) el.hidden = m !== id;
    });
    document.body.style.overflow = "hidden";
  };
  const closeModal = (id) => {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
    const anyOpen = ALL_MODALS.some((m) => {
      const node = document.getElementById(m);
      return node && !node.hidden;
    });
    if (!anyOpen) document.body.style.overflow = "";
  };

  document.querySelectorAll("[data-close]").forEach((btn) => btn.addEventListener("click", () => closeModal(btn.dataset.close)));
  ALL_MODALS.forEach((m) => {
    const bg = document.getElementById(m);
    if (bg) bg.addEventListener("click", (e) => { if (e.target === bg) closeModal(m); });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") ALL_MODALS.forEach(closeModal);
  });
  document.getElementById("add-block-btn").addEventListener("click", () => openModal("add-modal"));
  document.getElementById("copy-link-btn").addEventListener("click", copyPublicLink);
  document.getElementById("share-btn").addEventListener("click", copyPublicLink);

  document.querySelectorAll(".picker-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const type = btn.dataset.type;
      const meta = ICON_META[type];
      const id = "blk_" + Date.now();
      const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
      const defs = {
        header: { name: "koorzha", subtitle: "❖ Monarca", avatarText: "K", avatarUrl: "" },
        links: { layout: "featured", items: [{ id: "lnk_" + Date.now(), network: "youtube", label: "YouTube", url: "https://youtube.com/@koorzha", icon: "▶", color: "#9333ea" }] },
        images: { caption: "Imagen destacada", imageUrl: "" },
        followers: { label: "Seguidores", count: "1.2K", platform: "Instagram" },
        divider: { style: "line", height: 24 },
        text: { heading: "TÍTULO", body: "Escribe tu contenido aquí...", boxed: true },
        poll: { question: "¿Qué quieres ver más?", options: ["Videos", "Streams", "Tutoriales", "Eventos"] },
        wheel: { title: "Ruleta de premios", buttonText: "GIRAR RULETA", options: ["Saludo", "VIP", "Reto", "Cofre", "Intenta otra vez"] },
        qa: { title: "Envíame una pregunta anónima", placeholder: "Escribe tu mensaje..." },
        newsletter: { title: "Únete a la lista VIP", placeholder: "Tu correo o @usuario", subtitle: "Sin spam · Solo avisos" },
        countdown: { title: "Próximo evento / stream", target: nextWeek },
        reaction: { label: "Me gusta" },
      };
      state.blocks.push({ id, page_id: activePageId, type, label: meta.label, is_visible: 1, sort_order: pageBlocks(activePageId).length, data: defs[type] || {} });
      closeModal("add-modal"); renderAll(); scheduleSave(); openEditModal(id);
    });
  });

  function openEditModal(id) {
    const blk = state.blocks.find((x) => x.id === id);
    if (!blk) return;
    editingBlockId = id;
    document.getElementById("edit-modal-title").textContent = `Editar · ${blk.label}`;
    const body = document.getElementById("edit-form-body");
    const d = blk.data || {};

    if (blk.type === "header") {
      body.innerHTML = `<div class="field"><label>Nombre</label><input id="f-name" value="${esc(d.name || "")}"/></div><div class="field"><label>Subtítulo / insignia</label><input id="f-subtitle" value="${esc(d.subtitle || "")}"/></div><div class="field"><label>URL de avatar (opcional)</label><input id="f-avatarUrl" value="${esc(d.avatarUrl || "")}" placeholder="https://..."/></div><div class="field"><label>Inicial</label><input id="f-avatarText" maxlength="2" value="${esc(d.avatarText || "K")}"/></div>`;
    } else if (blk.type === "links") {
      body.innerHTML = `<div class="field"><label>Estilo del grid</label><select id="f-layout"><option value="featured" ${d.layout === "featured" ? "selected" : ""}>Botón destacado (Full width)</option><option value="outline_grid2" ${d.layout === "outline_grid2" ? "selected" : ""}>Grid 2 columnas (Outline)</option><option value="list" ${d.layout === "list" ? "selected" : ""}>Lista clásica</option><option value="grid3" ${d.layout === "grid3" ? "selected" : ""}>Grid 3 columnas (Compacto)</option></select></div><div id="links-items-wrap" class="edit-form-body"></div><button type="button" id="add-link-item-btn" class="ed-btn ed-btn-outline">+ Agregar red / enlace</button>`;
      const wrap = document.getElementById("links-items-wrap");
      const working = (d.items || []).map((x) => ({ ...x }));
      const drawItems = () => {
        wrap.innerHTML = working.map((it, i) => `
          <div class="link-item-editor" style="grid-template-columns:120px 1fr 48px 34px" data-i="${i}">
            <select class="li-net"><option value="">Icono auto</option>${NETWORKS.map((n) => `<option value="${n}" ${(it.network || it.id) === n ? "selected" : ""}>${n}</option>`).join("")}</select>
            <input class="li-label" value="${esc(it.label || "")}" placeholder="Texto"/>
            <input class="li-color" type="color" value="${esc(it.color || "#9333ea")}"/>
            <button type="button" class="icon-btn" data-rm="${i}">✕</button>
            <input class="li-url link-item-url" value="${esc(it.url || "")}" placeholder="https://..."/>
          </div>`).join("");
        wrap.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { working.splice(Number(b.dataset.rm), 1); drawItems(); }));
      };
      drawItems();
      document.getElementById("add-link-item-btn").addEventListener("click", () => { working.push({ id: "lnk_" + Date.now(), network: "instagram", label: "Instagram", url: "https://instagram.com/koorzha", color: "#9333ea" }); drawItems(); });
    } else if (blk.type === "text") {
      body.innerHTML = `<div class="field"><label>Título</label><input id="f-heading" value="${esc(d.heading || "")}"/></div><div class="field"><label>Contenido (usa --- para separador; "IP: ..." se copia con 1 clic)</label><textarea id="f-body">${esc(d.body || "")}</textarea></div><div class="field"><label><input type="checkbox" id="f-boxed" ${d.boxed !== false ? "checked" : ""}/> Tarjeta oscura</label></div>`;
    } else if (blk.type === "poll") {
      body.innerHTML = `<div class="field"><label>Pregunta</label><input id="f-q" value="${esc(d.question || "")}"/></div><div class="field"><label>Opciones (una por línea)</label><textarea id="f-opts">${esc((d.options || []).join("\n"))}</textarea></div>`;
    } else if (blk.type === "wheel") {
      body.innerHTML = `<div class="field"><label>Título de la ruleta</label><input id="f-wt" value="${esc(d.title || "")}"/></div><div class="field"><label>Texto del botón</label><input id="f-wb" value="${esc(d.buttonText || "GIRAR RULETA")}"/></div><div class="field"><label>Premios (uno por línea, mínimo 2)</label><textarea id="f-wopts">${esc((d.options || []).join("\n"))}</textarea></div>`;
    } else if (blk.type === "qa") {
      body.innerHTML = `<div class="field"><label>Título</label><input id="f-qt" value="${esc(d.title || "")}"/></div><div class="field"><label>Placeholder</label><input id="f-qp" value="${esc(d.placeholder || "")}"/></div>`;
    } else if (blk.type === "newsletter") {
      body.innerHTML = `<div class="field"><label>Título</label><input id="f-nt" value="${esc(d.title || "")}"/></div><div class="field"><label>Placeholder</label><input id="f-np" value="${esc(d.placeholder || "")}"/></div><div class="field"><label>Nota inferior</label><input id="f-ns" value="${esc(d.subtitle || "")}"/></div>`;
    } else if (blk.type === "countdown") {
      body.innerHTML = `<div class="field"><label>Título</label><input id="f-ct" value="${esc(d.title || "")}"/></div><div class="field"><label>Fecha y hora objetivo</label><input id="f-cd" type="datetime-local" value="${esc(d.target || "")}"/></div>`;
    } else if (blk.type === "reaction") {
      body.innerHTML = `<div class="field"><label>Texto del botón</label><input id="f-rl" value="${esc(d.label || "Me gusta")}"/></div>`;
    } else if (blk.type === "followers") {
      body.innerHTML = `<div class="field"><label>Cantidad</label><input id="f-count" value="${esc(d.count || "0")}"/></div><div class="field"><label>Etiqueta</label><input id="f-label" value="${esc(d.label || "Seguidores")}"/></div><div class="field"><label>Plataforma</label><input id="f-platform" value="${esc(d.platform || "")}"/></div>`;
    } else if (blk.type === "images") {
      body.innerHTML = `<div class="field"><label>URL de imagen</label><input id="f-imageUrl" value="${esc(d.imageUrl || "")}"/></div><div class="field"><label>Pie de foto</label><input id="f-caption" value="${esc(d.caption || "")}"/></div>`;
    } else if (blk.type === "divider") {
      body.innerHTML = `<div class="field"><label>Tipo</label><select id="f-style"><option value="line" ${d.style !== "space" ? "selected" : ""}>Línea</option><option value="space" ${d.style === "space" ? "selected" : ""}>Espacio</option></select></div><div class="field"><label>Altura (px)</label><input id="f-height" type="number" min="8" max="80" value="${Number(d.height || 24)}"/></div>`;
    }
    openModal("edit-modal");
  }

  document.getElementById("save-block-btn").addEventListener("click", () => {
    const blk = state.blocks.find((x) => x.id === editingBlockId);
    if (!blk) return;
    const linesOf = (id) => document.getElementById(id).value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 12);

    if (blk.type === "header") blk.data = { name: document.getElementById("f-name").value.trim(), subtitle: document.getElementById("f-subtitle").value.trim(), avatarUrl: document.getElementById("f-avatarUrl").value.trim(), avatarText: document.getElementById("f-avatarText").value.trim() || "K" };
    else if (blk.type === "links") {
      const items = [];
      document.querySelectorAll("#links-items-wrap .link-item-editor").forEach((r, i) => {
        const net = r.querySelector(".li-net").value;
        items.push({ id: net || `${blk.id}_${i}`, network: net, label: r.querySelector(".li-label").value.trim() || "Link", color: r.querySelector(".li-color").value, url: r.querySelector(".li-url").value.trim() || "https://" });
      });
      blk.data = { layout: document.getElementById("f-layout").value, items };
    }
    else if (blk.type === "text") blk.data = { heading: document.getElementById("f-heading").value.trim(), body: document.getElementById("f-body").value, boxed: document.getElementById("f-boxed").checked };
    else if (blk.type === "poll") blk.data = { question: document.getElementById("f-q").value.trim(), options: linesOf("f-opts") };
    else if (blk.type === "wheel") blk.data = { title: document.getElementById("f-wt").value.trim(), buttonText: document.getElementById("f-wb").value.trim(), options: linesOf("f-wopts") };
    else if (blk.type === "qa") blk.data = { title: document.getElementById("f-qt").value.trim(), placeholder: document.getElementById("f-qp").value.trim() };
    else if (blk.type === "newsletter") blk.data = { title: document.getElementById("f-nt").value.trim(), placeholder: document.getElementById("f-np").value.trim(), subtitle: document.getElementById("f-ns").value.trim() };
    else if (blk.type === "countdown") blk.data = { title: document.getElementById("f-ct").value.trim(), target: document.getElementById("f-cd").value };
    else if (blk.type === "reaction") blk.data = { label: document.getElementById("f-rl").value.trim() };
    else if (blk.type === "followers") blk.data = { count: document.getElementById("f-count").value.trim(), label: document.getElementById("f-label").value.trim(), platform: document.getElementById("f-platform").value.trim() };
    else if (blk.type === "images") blk.data = { imageUrl: document.getElementById("f-imageUrl").value.trim(), caption: document.getElementById("f-caption").value.trim() };
    else if (blk.type === "divider") blk.data = { style: document.getElementById("f-style").value, height: Number(document.getElementById("f-height").value || 24) };

    closeModal("edit-modal"); renderAll(); scheduleSave();
  });

  document.getElementById("delete-block-btn").addEventListener("click", () => {
    if (!editingBlockId) return;
    state.blocks = state.blocks.filter((x) => x.id !== editingBlockId);
    normalizeSort(activePageId); closeModal("edit-modal"); renderAll(); scheduleSave();
  });

  document.getElementById("new-page-btn").addEventListener("click", () => {
    const title = prompt("Nombre de la nueva página:", "Eventos");
    if (!title) return;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page-" + Date.now();
    const id = slug + "_" + Date.now().toString(36).slice(-3);
    state.pages.push({ id, slug, title: title.trim(), sort_order: state.pages.length, is_visible: 1 });
    state.blocks.push({ id: "blk_" + Date.now(), page_id: id, type: "header", label: "Header", is_visible: 1, sort_order: 0, data: { name: "koorzha", subtitle: title.trim(), avatarText: "K", avatarUrl: "" } });
    activePageId = id; renderAll(); scheduleSave();
  });

  document.getElementById("manage-pages-btn").addEventListener("click", () => {
    const body = document.getElementById("manage-pages-body");
    const draw = () => {
      body.innerHTML = state.pages.map((p) => `<div class="page-manage-row"><input value="${esc(p.title)}" data-rename="${esc(p.id)}"/><button type="button" class="icon-btn" data-pvis="${esc(p.id)}">${p.is_visible ? "👁" : "◡"}</button>${state.pages.length > 1 ? `<button type="button" class="icon-btn" data-pdel="${esc(p.id)}">🗑</button>` : ""}</div>`).join("");
      body.querySelectorAll("[data-rename]").forEach((i) => i.addEventListener("input", () => { const p = state.pages.find((x) => x.id === i.dataset.rename); if (p) { p.title = i.value; renderTabs(); renderPreview(); scheduleSave(); } }));
      body.querySelectorAll("[data-pvis]").forEach((b) => b.addEventListener("click", () => { const p = state.pages.find((x) => x.id === b.dataset.pvis); if (p) { p.is_visible = p.is_visible ? 0 : 1; draw(); renderAll(); scheduleSave(); } }));
      body.querySelectorAll("[data-pdel]").forEach((b) => b.addEventListener("click", () => { const pid = b.dataset.pdel; state.pages = state.pages.filter((x) => x.id !== pid); state.blocks = state.blocks.filter((x) => x.page_id !== pid); if (activePageId === pid && state.pages[0]) activePageId = state.pages[0].id; draw(); renderAll(); scheduleSave(); }));
    };
    draw(); openModal("pages-modal");
  });

  // --- Anonymous Questions Inbox (Q&A) ---
  let qaItems = [];
  let qaFilter = "all";

  function formatQaDate(iso) {
    if (!iso) return "";
    const d = new Date(iso.endsWith("Z") ? iso : `${iso}Z`);
    if (Number.isNaN(d.getTime())) return iso;
    const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
    if (diffMin < 1) return "Ahora mismo";
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `Hace ${diffHr} h`;
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  }

  function updateQaBadges(total, unread) {
    const badge = document.getElementById("qa-unread-badge");
    const totalPill = document.getElementById("qa-total-pill");
    if (badge) {
      const u = Number(unread || 0);
      badge.textContent = u > 99 ? "99+" : String(u);
      badge.hidden = u <= 0;
    }
    if (totalPill) {
      totalPill.textContent = `${Number(total || 0)} recibidas`;
    }
  }

  function renderQaList() {
    const listBox = document.getElementById("qa-list");
    if (!listBox) return;
    const q = (document.getElementById("qa-search")?.value || "").trim().toLowerCase();
    const filtered = qaItems.filter((it) => {
      if (qaFilter === "unread" && it.is_read) return false;
      if (qaFilter === "pinned" && !it.is_pinned) return false;
      if (!q) return true;
      return (
        it.message.toLowerCase().includes(q) ||
        (it.country || "").toLowerCase().includes(q) ||
        (it.device || "").toLowerCase().includes(q)
      );
    });

    if (!filtered.length) {
      const emptyMsg =
        qaFilter === "unread"
          ? "No tienes preguntas nuevas sin leer."
          : qaFilter === "pinned"
          ? "Aún no has destacado ninguna pregunta con ⭐."
          : q
          ? "Ninguna pregunta coincide con tu búsqueda."
          : "Aún no han enviado preguntas anónimas desde /koorzha.";
      listBox.innerHTML = `<div class="qa-empty">${esc(emptyMsg)}</div>`;
      return;
    }

    listBox.innerHTML = filtered
      .map((it) => {
        const cls = ["qa-card", !it.is_read ? "is-unread" : "", it.is_pinned ? "is-pinned" : ""]
          .filter(Boolean)
          .join(" ");
        const devIcon = it.device === "Mobile" ? "📱" : it.device === "Tablet" ? "📟" : "💻";
        return `
          <article class="${cls}" data-qa-id="${it.id}">
            <div class="qa-card-top">
              <div class="qa-meta">
                ${!it.is_read ? `<span class="qa-tag-new">NUEVA</span>` : ""}
                <span>🕒 ${esc(formatQaDate(it.created_at))}</span>
                <span class="qa-tag-chip">🌎 ${esc(it.country)}</span>
                <span class="qa-tag-chip">${devIcon} ${esc(it.device)}</span>
              </div>
              <button type="button" class="qa-act-btn ${it.is_pinned ? "is-on" : ""}" data-qa-pin="${it.id}" title="Destacar pregunta">
                ${it.is_pinned ? "⭐ Destacada" : "☆ Destacar"}
              </button>
            </div>
            <p class="qa-msg-text">${esc(it.message)}</p>
            <div class="qa-card-actions">
              <button type="button" class="qa-act-btn" data-qa-read="${it.id}">
                ${it.is_read ? "↺ No leída" : "✓ Leída"}
              </button>
              <button type="button" class="qa-act-btn" data-qa-copy="${it.id}">📋 Copiar</button>
              <button type="button" class="qa-act-btn is-stream" data-qa-stream="${it.id}" title="Mostrar como alerta en tu Stream">📺 Al Stream</button>
              <button type="button" class="qa-act-btn is-del" data-qa-del="${it.id}" title="Eliminar">🗑</button>
            </div>
          </article>`;
      })
      .join("");

    listBox.querySelectorAll("[data-qa-pin]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const it = qaItems.find((x) => x.id === Number(btn.dataset.qaPin));
        if (!it) return;
        await mutateQa("/api/qa/update", { id: it.id, is_pinned: it.is_pinned ? 0 : 1 });
      })
    );

    listBox.querySelectorAll("[data-qa-read]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const it = qaItems.find((x) => x.id === Number(btn.dataset.qaRead));
        if (!it) return;
        await mutateQa("/api/qa/update", { id: it.id, is_read: it.is_read ? 0 : 1 });
      })
    );

    listBox.querySelectorAll("[data-qa-copy]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const it = qaItems.find((x) => x.id === Number(btn.dataset.qaCopy));
        if (!it) return;
        navigator.clipboard?.writeText(it.message).catch(() => {});
        showToast("Pregunta copiada ✓");
      })
    );

    listBox.querySelectorAll("[data-qa-stream]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const it = qaItems.find((x) => x.id === Number(btn.dataset.qaStream));
        if (!it) return;
        const savedKey = localStorage.getItem("minibio_stream_key") || "";
        const headers = { "content-type": "application/json" };
        if (savedKey) headers["x-stream-key"] = savedKey;
        try {
          const res = await fetch("/api/stream/alert", {
            method: "POST",
            headers,
            body: JSON.stringify({
              title: "❓ Pregunta anónima",
              message: it.message.slice(0, 140),
              style: "glass",
              anim: "pop",
              duration: 9,
            }),
          });
          if (res.status === 401) {
            showToast("Abre 📺 Stream e ingresa tu clave primero");
            return;
          }
          const d = await res.json();
          if (d.ok) {
            showToast("📺 Enviada a tu Stream en vivo ✓");
            if (!it.is_read) mutateQa("/api/qa/update", { id: it.id, is_read: 1 });
          }
        } catch {
          showToast("Error al conectar con Stream");
        }
      })
    );

    listBox.querySelectorAll("[data-qa-del]").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const id = Number(btn.dataset.qaDel);
        await mutateQa("/api/qa/delete", { id });
        showToast("Pregunta eliminada");
      })
    );
  }

  async function loadQaInbox() {
    try {
      const res = await fetch("/api/qa");
      const d = await res.json();
      if (!d.ok) return;
      qaItems = d.items || [];
      updateQaBadges(d.total_count, d.unread_count);
      renderQaList();
    } catch {}
  }

  async function mutateQa(url, payload) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: payload ? JSON.stringify(payload) : "{}",
      });
      const d = await res.json();
      if (!d.ok) return;
      qaItems = d.items || [];
      updateQaBadges(d.total_count, d.unread_count);
      renderQaList();
    } catch {}
  }

  document.getElementById("open-qa-btn").addEventListener("click", () => {
    openModal("qa-modal");
    loadQaInbox();
  });
  document.getElementById("qa-refresh-btn").addEventListener("click", () => {
    loadQaInbox();
    showToast("Bandeja actualizada");
  });
  document.getElementById("qa-read-all-btn").addEventListener("click", async () => {
    await mutateQa("/api/qa/read-all");
    showToast("Todas marcadas como leídas ✓");
  });
  document.getElementById("qa-search").addEventListener("input", renderQaList);
  document.querySelectorAll("[data-qa-filter]").forEach((btn) =>
    btn.addEventListener("click", () => {
      qaFilter = btn.dataset.qaFilter;
      document.querySelectorAll("[data-qa-filter]").forEach((b) => b.classList.toggle("active", b === btn));
      renderQaList();
    })
  );

  const lockBtn = document.getElementById("ed-lock-btn");
  if (lockBtn) {
    lockBtn.addEventListener("click", async () => {
      try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
      location.reload();
    });
  }

  loadQaInbox();
  fetch("/api/bio").then((r) => r.json()).then((d) => { if (!d.ok) return; state = d; if (state.pages[0]) activePageId = state.pages[0].id; renderAll(); }).catch(() => setStatus("Error cargando", true));
})();
