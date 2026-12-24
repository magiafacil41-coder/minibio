(function (global) {
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeUrl(url) {
    const s = String(url || "").trim();
    if (/^https?:\/\//i.test(s) || /^mailto:/i.test(s)) return s;
    return "#";
  }

  function renderTextBody(body) {
    const lines = String(body || "").split(/\r?\n/);
    return lines
      .map((raw) => {
        const line = raw.trim();
        if (line === "---") return `<hr class="bio-text-hr" />`;
        if (!line) return `<div class="bio-text-gap"></div>`;
        if (/^https?:\/\/\S+$/i.test(line)) {
          const u = esc(safeUrl(line));
          return `<a class="bio-inline-link" href="${u}" target="_blank" rel="noopener noreferrer">${esc(line)}</a>`;
        }
        const ipMatch = line.match(/^(ip\s*:\s*)(.+)$/i);
        if (ipMatch) {
          const val = esc(ipMatch[2].trim());
          return `<button type="button" class="bio-copy-line" data-copy="${val}" title="Clic para copiar IP"><span>${esc(ipMatch[1])}<strong>${val}</strong></span><span class="copy-hint">Copiar</span></button>`;
        }
        return `<p class="bio-text-line">${esc(line)}</p>`;
      })
      .join("");
  }

  function renderBlock(block, isPreview) {
    const d = block.data || {};
    const targetAttr = isPreview ? "" : `target="_blank" rel="noopener noreferrer"`;

    if (block.type === "header") {
      const avatar = d.avatarUrl
        ? `<img src="${esc(safeUrl(d.avatarUrl))}" alt="${esc(d.name || "Avatar")}" />`
        : `<span>${esc((d.avatarText || d.name || "K").slice(0, 1).toUpperCase())}</span>`;
      return `
        <div class="bio-header-block">
          <div class="bio-avatar">${avatar}</div>
          <div class="bio-header-info">
            <h2 class="bio-name">${esc(d.name || "koorzha")}</h2>
            ${d.subtitle ? `<p class="bio-subtitle">${esc(d.subtitle)}</p>` : ""}
          </div>
        </div>`;
    }

    if (block.type === "links") {
      const layout = d.layout || "featured";
      const items = Array.isArray(d.items) ? d.items : [];
      if (!items.length) return "";

      if (layout === "featured") {
        return `<div class="bio-links-featured">${items
          .map((it) => {
            const bg = it.color ? `style="background:${esc(it.color)}"` : "";
            const href = isPreview ? "#" : esc(safeUrl(it.url));
            return `
              <a class="bio-btn-featured" href="${href}" ${targetAttr} ${bg}
                 data-link-id="${esc(it.id || it.label)}" data-link-label="${esc(it.label)}" data-grid-type="bento">
                <span class="bio-btn-icon">${esc(it.icon || "🔗")}</span>
                <span class="bio-btn-text">${esc(it.label || "Enlace")}</span>
                <span class="bio-btn-spacer" aria-hidden="true"></span>
              </a>`;
          })
          .join("")}</div>`;
      }

      if (layout === "outline_grid2") {
        return `<div class="bio-links-outline2">${items
          .map((it) => {
            const href = isPreview ? "#" : esc(safeUrl(it.url));
            return `
              <a class="bio-btn-outline" href="${href}" ${targetAttr}
                 title="${esc(it.label || "")}"
                 data-link-id="${esc(it.id || it.label)}" data-link-label="${esc(it.label)}" data-grid-type="grid2">
                <span class="bio-outline-icon">${esc(it.icon || "🔗")}</span>
                <span class="bio-outline-label">${esc(it.label || "")}</span>
              </a>`;
          })
          .join("")}</div>`;
      }

      if (layout === "grid3") {
        return `<div class="bio-links-grid3">${items
          .map((it) => {
            const href = isPreview ? "#" : esc(safeUrl(it.url));
            return `
              <a class="bio-btn-chip3" href="${href}" ${targetAttr}
                 data-link-id="${esc(it.id || it.label)}" data-link-label="${esc(it.label)}" data-grid-type="grid3">
                <span>${esc(it.icon || "🔗")}</span>
                <small>${esc(it.label || "")}</small>
              </a>`;
          })
          .join("")}</div>`;
      }

      return `<div class="bio-links-list">${items
        .map((it) => {
          const href = isPreview ? "#" : esc(safeUrl(it.url));
          return `
            <a class="bio-btn-list" href="${href}" ${targetAttr}
               data-link-id="${esc(it.id || it.label)}" data-link-label="${esc(it.label)}" data-grid-type="list">
              <span>${esc(it.icon || "🔗")}</span>
              <strong>${esc(it.label || "Enlace")}</strong>
              <span class="bio-list-arrow">→</span>
            </a>`;
        })
        .join("")}</div>`;
    }

    if (block.type === "images") {
      if (d.imageUrl) {
        return `<figure class="bio-image-block"><img src="${esc(safeUrl(d.imageUrl))}" alt="${esc(d.caption || "")}" />${d.caption ? `<figcaption>${esc(d.caption)}</figcaption>` : ""}</figure>`;
      }
      return `<div class="bio-image-placeholder">🖼️ ${esc(d.caption || "Imagen destacada")}</div>`;
    }

    if (block.type === "followers") {
      return `
        <div class="bio-followers-block">
          <strong>${esc(d.count || "0")}</strong>
          <span>${esc(d.label || "Seguidores")}${d.platform ? ` · ${esc(d.platform)}` : ""}</span>
        </div>`;
    }

    if (block.type === "divider") {
      const h = Math.max(8, Math.min(80, Number(d.height || 24)));
      if (d.style === "space") return `<div style="height:${h}px"></div>`;
      return `<div class="bio-divider-wrap" style="padding:${Math.round(h / 2)}px 0"><hr class="bio-divider-line" /></div>`;
    }

    if (block.type === "text") {
      const boxed = d.boxed !== false;
      return `
        <section class="bio-text-block">
          ${d.heading ? `<h3 class="bio-text-heading">${esc(d.heading)}</h3>` : ""}
          <div class="${boxed ? "bio-text-card" : "bio-text-plain"}">${renderTextBody(d.body)}</div>
        </section>`;
    }

    return "";
  }

  function renderBioPage(container, state, activePageId, opts) {
    const options = opts || {};
    const isPreview = Boolean(options.preview);
    const pages = (state.pages || []).filter((p) => p.is_visible !== false && p.is_visible !== 0);
    const currentPage = pages.find((p) => p.id === activePageId) || pages[0];
    const blocks = (state.blocks || [])
      .filter((b) => currentPage && b.page_id === currentPage.id && b.is_visible !== false && b.is_visible !== 0)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));

    const tabsHtml = pages
      .map(
        (p) =>
          `<button type="button" class="bio-tab ${currentPage && p.id === currentPage.id ? "active" : ""}" data-page-id="${esc(p.id)}">${esc(String(p.title || p.slug).toUpperCase())}</button>`
      )
      .join("");

    container.innerHTML = `
      <div class="bio-sky">
        <div class="bio-stars" aria-hidden="true"></div>
        <button type="button" class="bio-share-fab" data-action="share" title="Compartir">↗</button>
        <div class="bio-content">
          ${blocks.map((b) => renderBlock(b, isPreview)).join("")}
        </div>
        <div class="bio-badge-footer">
          <span>✦ MiniBio</span>
          <a href="/analytics" class="bio-badge-link">Analytics</a>
        </div>
        ${pages.length > 1 ? `<nav class="bio-bottom-tabs" aria-label="Páginas">${tabsHtml}</nav>` : ""}
      </div>`;

    container.querySelectorAll(".bio-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof options.onPageChange === "function") {
          options.onPageChange(btn.dataset.pageId);
        }
      });
    });

    container.querySelectorAll(".bio-copy-line").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.copy || "";
        if (!val) return;
        navigator.clipboard?.writeText(val).catch(() => {});
        const hint = btn.querySelector(".copy-hint");
        if (hint) {
          hint.textContent = "¡Copiado!";
          setTimeout(() => (hint.textContent = "Copiar"), 1400);
        }
      });
    });

    const shareBtn = container.querySelector('[data-action="share"]');
    if (shareBtn && typeof options.onShare === "function") {
      shareBtn.addEventListener("click", options.onShare);
    }

    if (!isPreview && typeof options.onLinkClick === "function") {
      container.querySelectorAll("a[data-link-id]").forEach((el) => {
        el.addEventListener("click", () => {
          options.onLinkClick({
            link_id: el.dataset.linkId || "",
            link_label: el.dataset.linkLabel || el.textContent.trim(),
            grid_type: el.dataset.gridType || "list",
          });
        });
      });
    }
  }

  global.MiniBioRenderer = { renderBioPage, esc };
})(window);
