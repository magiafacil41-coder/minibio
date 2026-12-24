(function () {
  const ICON_META = {
    header: { cls: "ic-header", icon: "👤", label: "Header" },
    links: { cls: "ic-links", icon: "🔗", label: "Links" },
    images: { cls: "ic-images", icon: "🖼️", label: "Images" },
    followers: { cls: "ic-followers", icon: "123", label: "Follower count" },
    divider: { cls: "ic-divider", icon: "▢", label: "Space and dividers" },
    text: { cls: "ic-text", icon: "TT", label: "Text" },
  };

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

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    setTimeout(() => (toastEl.hidden = true), 1600);
  }

  function setStatus(text, saving) {
    statusEl.textContent = text;
    statusEl.classList.toggle("saving", Boolean(saving));
  }

  function scheduleSave() {
    setStatus("Guardando…", true);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        const res = await fetch("/api/bio/save", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ pages: state.pages, blocks: state.blocks }),
        });
        const data = await res.json();
        if (data.ok) {
          setStatus("Guardado ✓", false);
        } else {
          setStatus("Error al guardar", true);
        }
      } catch {
        setStatus("Sin conexión", true);
      }
    }, 350);
  }

  function pageBlocks(pid) {
    return state.blocks
      .filter((b) => b.page_id === pid)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  }

  function blockSummary(b) {
    const d = b.data || {};
    if (b.type === "header") return d.name || "Perfil";
    if (b.type === "links") return (d.items || []).map((i) => i.label).filter(Boolean).join(", ") || "Sin enlaces";
    if (b.type === "text") return d.heading || (d.body || "").slice(0, 32) || "Texto";
    if (b.type === "followers") return `${d.count || "0"} · ${d.platform || ""}`;
    if (b.type === "images") return d.caption || "Imagen";
    if (b.type === "divider") return d.style === "space" ? `Espacio (${d.height || 24}px)` : "Línea divisoria";
    return "";
  }

  function renderTabs() {
    tabsEl.innerHTML = state.pages
      .map(
        (p) =>
          `<button type="button" class="page-tab-btn ${p.id === activePageId ? "active" : ""}" data-page-id="${esc(p.id)}">${esc(p.title)}</button>`
      )
      .join("");
    tabsEl.querySelectorAll(".page-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activePageId = btn.dataset.pageId;
        renderAll();
      });
    });
  }

  function renderBlocksList() {
    const blocks = pageBlocks(activePageId);
    listEl.innerHTML = blocks
      .map((b, idx) => {
        const meta = ICON_META[b.type] || { cls: "ic-divider", icon: "•", label: b.type };
        const visible = b.is_visible !== 0 && b.is_visible !== false;
        return `
          <div class="block-row ${visible ? "" : "is-hidden"}" draggable="true" data-id="${esc(b.id)}">
            <span class="drag-handle" title="Arrastrar para reordenar">⋮⋮</span>
            <span class="b-icon ${meta.cls}">${meta.icon}</span>
            <div class="block-row-text" data-edit="${esc(b.id)}">
              <strong>${esc(b.label || meta.label)}</strong>
              <small>${esc(blockSummary(b))}</small>
            </div>
            <div class="block-actions">
              <button type="button" class="icon-btn icon-btn-flat" data-move-up="${esc(b.id)}" ${idx === 0 ? "disabled" : ""} title="Subir">↑</button>
              <button type="button" class="icon-btn icon-btn-flat" data-edit="${esc(b.id)}" title="Editar">⋯</button>
              <button type="button" class="icon-btn icon-btn-flat" data-toggle="${esc(b.id)}" title="${visible ? "Ocultar" : "Mostrar"}">${visible ? "👁" : "◡"}</button>
            </div>
          </div>`;
      })
      .join("");

    listEl.querySelectorAll("[data-edit]").forEach((el) => {
      el.addEventListener("click", () => openEditModal(el.dataset.edit));
    });

    listEl.querySelectorAll("[data-toggle]").forEach((el) => {
      el.addEventListener("click", () => {
        const blk = state.blocks.find((x) => x.id === el.dataset.toggle);
        if (!blk) return;
        blk.is_visible = blk.is_visible ? 0 : 1;
        renderAll();
        scheduleSave();
      });
    });

    listEl.querySelectorAll("[data-move-up]").forEach((el) => {
      el.addEventListener("click", () => {
        const arr = pageBlocks(activePageId);
        const i = arr.findIndex((x) => x.id === el.dataset.moveUp);
        if (i <= 0) return;
        const prev = arr[i - 1];
        const curr = arr[i];
        const tmp = prev.sort_order;
        prev.sort_order = curr.sort_order;
        curr.sort_order = tmp;
        normalizeSort(activePageId);
        renderAll();
        scheduleSave();
      });
    });

    listEl.querySelectorAll(".block-row").forEach((row) => {
      row.addEventListener("dragstart", () => {
        draggingId = row.dataset.id;
        row.classList.add("dragging");
      });
      row.addEventListener("dragend", () => {
        row.classList.remove("dragging");
        draggingId = null;
      });
      row.addEventListener("dragover", (e) => e.preventDefault());
      row.addEventListener("drop", () => {
        const targetId = row.dataset.id;
        if (!draggingId || draggingId === targetId) return;
        const arr = pageBlocks(activePageId);
        const from = arr.findIndex((x) => x.id === draggingId);
        const to = arr.findIndex((x) => x.id === targetId);
        if (from === -1 || to === -1) return;
        const [moved] = arr.splice(from, 1);
        arr.splice(to, 0, moved);
        arr.forEach((b, i) => (b.sort_order = i));
        renderAll();
        scheduleSave();
      });
    });
  }

  function normalizeSort(pid) {
    pageBlocks(pid).forEach((b, i) => (b.sort_order = i));
  }

  function renderPreview() {
    window.MiniBioRenderer.renderBioPage(phoneEl, state, activePageId, {
      preview: true,
      onPageChange(pid) {
        activePageId = pid;
        renderAll();
      },
      onShare() {
        copyPublicLink();
      },
    });
  }

  function renderAll() {
    renderTabs();
    renderBlocksList();
    renderPreview();
  }

  function copyPublicLink() {
    const url = `${location.origin}/koorzha`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast("Copiado: /koorzha");
  }

  function openModal(id) {
    document.getElementById(id).hidden = false;
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
  }

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.close));
  });

  document.getElementById("add-block-btn").addEventListener("click", () => openModal("add-modal"));
  document.getElementById("copy-link-btn").addEventListener("click", copyPublicLink);
  document.getElementById("share-btn").addEventListener("click", copyPublicLink);

  document.querySelectorAll(".picker-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const type = btn.dataset.type;
      const meta = ICON_META[type];
      const id = "blk_" + Date.now();
      const defaults = {
        header: { name: "koorzha", subtitle: "❖ Monarca", avatarText: "K", avatarUrl: "" },
        links: { layout: "featured", items: [{ id: "lnk_" + Date.now(), label: "Nuevo botón", url: "https://", icon: "🔗", color: "#9333ea" }] },
        images: { caption: "Imagen", imageUrl: "" },
        followers: { label: "Seguidores", count: "1K", platform: "Instagram" },
        divider: { style: "line", height: 24 },
        text: { heading: "TÍTULO", body: "Escribe tu contenido aquí...", boxed: true },
      };
      const nextOrder = pageBlocks(activePageId).length;
      state.blocks.push({
        id,
        page_id: activePageId,
        type,
        label: meta.label,
        is_visible: 1,
        sort_order: nextOrder,
        data: defaults[type] || {},
      });
      closeModal("add-modal");
      renderAll();
      scheduleSave();
      openEditModal(id);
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
      body.innerHTML = `
        <div class="field"><label>Nombre</label><input id="f-name" value="${esc(d.name || "")}" /></div>
        <div class="field"><label>Subtítulo / insignia</label><input id="f-subtitle" value="${esc(d.subtitle || "")}" /></div>
        <div class="field"><label>URL de avatar (opcional)</label><input id="f-avatarUrl" value="${esc(d.avatarUrl || "")}" placeholder="https://..." /></div>
        <div class="field"><label>Inicial si no hay foto</label><input id="f-avatarText" maxlength="2" value="${esc(d.avatarText || "K")}" /></div>`;
    } else if (blk.type === "links") {
      const items = d.items || [];
      body.innerHTML = `
        <div class="field">
          <label>Estilo del grid</label>
          <select id="f-layout">
            <option value="featured" ${d.layout === "featured" ? "selected" : ""}>Botón destacado (Full width)</option>
            <option value="outline_grid2" ${d.layout === "outline_grid2" ? "selected" : ""}>Grid 2 columnas (Borde outline)</option>
            <option value="list" ${d.layout === "list" ? "selected" : ""}>Lista clásica</option>
            <option value="grid3" ${d.layout === "grid3" ? "selected" : ""}>Grid 3 columnas (Compacto)</option>
          </select>
        </div>
        <div id="links-items-wrap" class="edit-form-body"></div>
        <button type="button" id="add-link-item-btn" class="ed-btn ed-btn-outline">+ Agregar enlace</button>`;
      const wrap = document.getElementById("links-items-wrap");
      const drawItems = (arr) => {
        wrap.innerHTML = arr
          .map(
            (it, i) => `
            <div class="link-item-editor" data-i="${i}">
              <input class="li-icon" value="${esc(it.icon || "🔗")}" placeholder="Icono" />
              <input class="li-label" value="${esc(it.label || "")}" placeholder="Texto" />
              <input class="li-color" type="color" value="${esc(it.color || "#9333ea")}" title="Color (solo destacado)" />
              <button type="button" class="icon-btn" data-rm="${i}">✕</button>
              <input class="li-url link-item-url" value="${esc(it.url || "")}" placeholder="https://..." />
            </div>`
          )
          .join("");
        wrap.querySelectorAll("[data-rm]").forEach((b) => {
          b.addEventListener("click", () => {
            const idx = Number(b.dataset.rm);
            arr.splice(idx, 1);
            drawItems(arr);
          });
        });
      };
      const workingItems = items.map((x) => ({ ...x }));
      drawItems(workingItems);
      document.getElementById("add-link-item-btn").addEventListener("click", () => {
        workingItems.push({ id: "lnk_" + Date.now(), label: "Nuevo", icon: "🔗", url: "https://", color: "#9333ea" });
        drawItems(workingItems);
      });
    } else if (blk.type === "text") {
      body.innerHTML = `
        <div class="field"><label>Título (ej. MINECRAFT)</label><input id="f-heading" value="${esc(d.heading || "")}" /></div>
        <div class="field"><label>Contenido (usa --- para línea separadora; "IP: ..." se vuelve copiable)</label><textarea id="f-body">${esc(d.body || "")}</textarea></div>
        <div class="field"><label><input type="checkbox" id="f-boxed" ${d.boxed !== false ? "checked" : ""} /> Mostrar dentro de tarjeta oscura</label></div>`;
    } else if (blk.type === "followers") {
      body.innerHTML = `
        <div class="field"><label>Cantidad</label><input id="f-count" value="${esc(d.count || "0")}" /></div>
        <div class="field"><label>Etiqueta</label><input id="f-label" value="${esc(d.label || "Seguidores")}" /></div>
        <div class="field"><label>Plataforma</label><input id="f-platform" value="${esc(d.platform || "")}" /></div>`;
    } else if (blk.type === "images") {
      body.innerHTML = `
        <div class="field"><label>URL de imagen</label><input id="f-imageUrl" value="${esc(d.imageUrl || "")}" placeholder="https://..." /></div>
        <div class="field"><label>Texto / pie</label><input id="f-caption" value="${esc(d.caption || "")}" /></div>`;
    } else if (blk.type === "divider") {
      body.innerHTML = `
        <div class="field"><label>Tipo</label><select id="f-style"><option value="line" ${d.style !== "space" ? "selected" : ""}>Línea divisoria</option><option value="space" ${d.style === "space" ? "selected" : ""}>Espacio en blanco</option></select></div>
        <div class="field"><label>Altura (px)</label><input id="f-height" type="number" min="8" max="80" value="${Number(d.height || 24)}" /></div>`;
    }

    openModal("edit-modal");
  }

  document.getElementById("save-block-btn").addEventListener("click", () => {
    const blk = state.blocks.find((x) => x.id === editingBlockId);
    if (!blk) return;

    if (blk.type === "header") {
      blk.data = {
        name: document.getElementById("f-name").value.trim(),
        subtitle: document.getElementById("f-subtitle").value.trim(),
        avatarUrl: document.getElementById("f-avatarUrl").value.trim(),
        avatarText: document.getElementById("f-avatarText").value.trim() || "K",
      };
    } else if (blk.type === "links") {
      const items = [];
      document.querySelectorAll("#links-items-wrap .link-item-editor").forEach((row, i) => {
        items.push({
          id: `${blk.id}_${i}`,
          icon: row.querySelector(".li-icon").value.trim() || "🔗",
          label: row.querySelector(".li-label").value.trim() || "Link",
          color: row.querySelector(".li-color").value,
          url: row.querySelector(".li-url").value.trim() || "https://",
        });
      });
      blk.data = { layout: document.getElementById("f-layout").value, items };
    } else if (blk.type === "text") {
      blk.data = {
        heading: document.getElementById("f-heading").value.trim(),
        body: document.getElementById("f-body").value,
        boxed: document.getElementById("f-boxed").checked,
      };
    } else if (blk.type === "followers") {
      blk.data = {
        count: document.getElementById("f-count").value.trim(),
        label: document.getElementById("f-label").value.trim(),
        platform: document.getElementById("f-platform").value.trim(),
      };
    } else if (blk.type === "images") {
      blk.data = {
        imageUrl: document.getElementById("f-imageUrl").value.trim(),
        caption: document.getElementById("f-caption").value.trim(),
      };
    } else if (blk.type === "divider") {
      blk.data = {
        style: document.getElementById("f-style").value,
        height: Number(document.getElementById("f-height").value || 24),
      };
    }

    closeModal("edit-modal");
    renderAll();
    scheduleSave();
  });

  document.getElementById("delete-block-btn").addEventListener("click", () => {
    if (!editingBlockId) return;
    state.blocks = state.blocks.filter((x) => x.id !== editingBlockId);
    normalizeSort(activePageId);
    closeModal("edit-modal");
    renderAll();
    scheduleSave();
  });

  document.getElementById("new-page-btn").addEventListener("click", () => {
    const title = prompt("Nombre de la nueva página:", "Tienda");
    if (!title) return;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page-" + Date.now();
    const id = slug + "_" + Date.now().toString(36).slice(-3);
    state.pages.push({ id, slug, title: title.trim(), sort_order: state.pages.length, is_visible: 1 });
    state.blocks.push({
      id: "blk_" + Date.now(),
      page_id: id,
      type: "header",
      label: "Header",
      is_visible: 1,
      sort_order: 0,
      data: { name: "koorzha", subtitle: title.trim(), avatarText: "K", avatarUrl: "" },
    });
    activePageId = id;
    renderAll();
    scheduleSave();
  });

  document.getElementById("manage-pages-btn").addEventListener("click", () => {
    const body = document.getElementById("manage-pages-body");
    const draw = () => {
      body.innerHTML = state.pages
        .map(
          (p) => `
          <div class="page-manage-row" data-pid="${esc(p.id)}">
            <input value="${esc(p.title)}" data-rename="${esc(p.id)}" />
            <button type="button" class="icon-btn" data-pvis="${esc(p.id)}">${p.is_visible ? "👁" : "◡"}</button>
            ${state.pages.length > 1 ? `<button type="button" class="icon-btn" data-pdel="${esc(p.id)}">🗑</button>` : ""}
          </div>`
        )
        .join("");
      body.querySelectorAll("[data-rename]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const p = state.pages.find((x) => x.id === inp.dataset.rename);
          if (p) { p.title = inp.value; renderTabs(); renderPreview(); scheduleSave(); }
        });
      });
      body.querySelectorAll("[data-pvis]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = state.pages.find((x) => x.id === btn.dataset.pvis);
          if (p) { p.is_visible = p.is_visible ? 0 : 1; draw(); renderAll(); scheduleSave(); }
        });
      });
      body.querySelectorAll("[data-pdel]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pid = btn.dataset.pdel;
          state.pages = state.pages.filter((x) => x.id !== pid);
          state.blocks = state.blocks.filter((x) => x.page_id !== pid);
          if (activePageId === pid && state.pages[0]) activePageId = state.pages[0].id;
          draw(); renderAll(); scheduleSave();
        });
      });
    };
    draw();
    openModal("pages-modal");
  });

  fetch("/api/bio")
    .then((r) => r.json())
    .then((data) => {
      if (!data.ok) return;
      state = data;
      if (state.pages[0]) activePageId = state.pages[0].id;
      renderAll();
    })
    .catch(() => setStatus("Error cargando", true));
})();
