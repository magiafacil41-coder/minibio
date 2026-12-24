(function (global) {
  const SOCIAL_SVGS = {
    youtube: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>`,
    instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>`,
    tiktok: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.6 6.7A4.8 4.8 0 0 1 15 2h-3.4v13.6a2.9 2.9 0 1 1-2-2.7V9.4a6.3 6.3 0 1 0 5.4 6.2V8.8a8.2 8.2 0 0 0 4.6 1.4V6.7z"/></svg>`,
    whatsapp: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm5.5 14.1c-.2.6-1.3 1.2-1.8 1.2s-1 .2-3.4-.8c-2.9-1.2-4.7-4.1-4.8-4.3s-1.2-1.5-1.2-2.9.7-2 1-2.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.5-.4.4c-.1.2-.2.3 0 .6.2.4.9 1.5 2 2.4 1.3 1.2 2.5 1.5 2.8 1.7.3.1.5.1.7-.1l.8-1c.2-.3.4-.2.7-.1l2 .9c.3.1.5.2.6.4.1.2.1.7-.1 1.2z"/></svg>`,
    twitch: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 2 2 6v14h5v2h3l2-2h4l6-6V2H4zm16 11-3 3h-5l-2.5 2.5V16H6V4h14v9zm-4-6h-2v5h2V7zm-5 0H9v5h2V7z"/></svg>`,
    x: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.9-6.4L6.3 22H3.2l7.3-8.3L1 2h6.4l4.4 5.8L18.9 2zm-1.1 18h1.7L6.5 3.9H4.7L17.8 20z"/></svg>`,
    kick: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3h5v6h2V6h2V3h7v6h-3v2h-2v2h2v2h3v6h-7v-3h-2v-3H9v6H4V3z"/></svg>`,
    discord: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.2a18 18 0 0 0-5.6 0L8.6 3a19.8 19.8 0 0 0-4.9 1.5C.6 9.1-.3 13.7.1 18.2a20 20 0 0 0 6 3l1.3-2.1a13 13 0 0 1-2-1l.5-.4a14 14 0 0 0 12.2 0l.5.4a13 13 0 0 1-2 1l1.3 2.1a20 20 0 0 0 6-3c.5-5.2-.8-9.8-3.6-13.8zM8.5 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4zm7 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4z"/></svg>`,
    spotify: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.6 14.4a.7.7 0 0 1-1 .2c-2.6-1.6-6-2-9.9-1.1a.7.7 0 1 1-.3-1.4c4.3-1 8-.6 11 1.2.3.2.4.7.2 1.1zm1.2-2.7a.9.9 0 0 1-1.2.3c-3-1.9-7.6-2.4-11.2-1.3a.9.9 0 1 1-.5-1.7c4.1-1.2 9.1-.6 12.6 1.5.4.2.5.8.3 1.2zm.1-2.8C14.3 8.8 8.3 8.6 4.8 9.6a1.1 1.1 0 0 1-.6-2c4-1.2 10.6-1 14.8 1.5a1.1 1.1 0 0 1-1.1 1.8z"/></svg>`,
    github: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 3 .8.1-.7.3-1.1.6-1.4-2.2-.2-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7 3.6 3.6 0 0 1 .1-2.7s.8-.3 2.8 1a9.5 9.5 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1a3.6 3.6 0 0 1 .1 2.7 3.9 3.9 0 0 1 1 2.7c0 3.9-2.4 4.8-4.6 5 .4.3.7 1 .7 2v2.9c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/></svg>`,
    telegram: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.8 4.2 18.7 19c-.2 1-.9 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.8 8.7-7.9c.4-.3-.1-.5-.6-.2L6.6 12.9l-4.6-1.4c-1-.3-1-1 .2-1.5l18-7c.8-.3 1.6.2 1.6 1.2z"/></svg>`,
    facebook: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 22v-8.8h3l.5-3.4h-3.5V7.6c0-1 .3-1.7 1.7-1.7H17V2.8c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v2.6H7v3.4h3V22h3.5z"/></svg>`,
    threads: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15.5 11.5c0-2-1.5-3.5-3.5-3.5S8.5 9.5 8.5 12s1.5 4 3.5 4c2 0 3.2-1 3.5-2.5"/></svg>`,
    linkedin: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.9 8.5H3.6V20h3.3V8.5zM5.3 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM20.4 13.4c0-3.2-1.7-4.7-4-4.7-1.8 0-2.7 1-3.1 1.7V8.5H10V20h3.3v-6.1c0-1.6.3-3.1 2.2-3.1s1.9 1.8 1.9 3.2V20h3.3l-.3-6.6z"/></svg>`,
    roblox: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5.6 2 2 18.4 18.4 22 22 5.6 5.6 2zm8.2 12.1-4.1-1 1-4.1 4.1 1-1 4.1z"/></svg>`,
    minecraft: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h18v18H3V3zm3 4v4h4V7H6zm8 0v4h4V7h-4zm-4 5v2H8v4h2v-2h4v2h2v-4h-2v-2h-4z"/></svg>`,
    steam: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-9.9 8.8l5.3 2.2a2.8 2.8 0 0 1 1.6-.5l2.4-3.5a3.7 3.7 0 1 1 3.7 3.7l-3.4 2.4a2.8 2.8 0 0 1-5.4 1L2.6 14.5A10 10 0 1 0 12 2z"/></svg>`,
    paypal: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 21H4.8a.6.6 0 0 1-.6-.7l2.5-15A1 1 0 0 1 7.7 4.5h6c3.3 0 5.3 1.7 4.8 4.8-.5 3.1-2.6 4.7-5.8 4.7h-2.1L9.5 20a1 1 0 0 1-1 1h-1z"/></svg>`,
    kofi: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 8h13v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8z"/><path d="M17 9h2a2.5 2.5 0 0 1 0 5h-2"/></svg>`,
    email: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>`,
    web: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>`,
  };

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

  function renderIcon(item) {
    const key = String(item.network || item.id || "").toLowerCase();
    if (SOCIAL_SVGS[key]) return `<span class="svg-ic">${SOCIAL_SVGS[key]}</span>`;
    const lbl = String(item.label || "").toLowerCase();
    for (const name of Object.keys(SOCIAL_SVGS)) {
      if (lbl.includes(name)) return `<span class="svg-ic">${SOCIAL_SVGS[name]}</span>`;
    }
    return `<span class="svg-ic">${esc(item.icon || "🔗")}</span>`;
  }

  function renderTextBody(body) {
    return String(body || "")
      .split(/\r?\n/)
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
          return `<button type="button" class="bio-copy-line" data-copy="${val}"><span>${esc(ipMatch[1])}<strong>${val}</strong></span><span class="copy-hint">Copiar</span></button>`;
        }
        return `<p class="bio-text-line">${esc(line)}</p>`;
      })
      .join("");
  }

  function renderWheelSvg(options) {
    const colors = ["#9333ea", "#06b6d4", "#ec4899", "#f59e0b", "#10b981", "#6366f1", "#f43f5e", "#0ea5e9"];
    const n = Math.max(options.length, 2);
    const step = 360 / n;
    let paths = "";
    for (let i = 0; i < n; i++) {
      const a1 = ((i * step - 90) * Math.PI) / 180;
      const a2 = (((i + 1) * step - 90) * Math.PI) / 180;
      const x1 = 100 + 95 * Math.cos(a1);
      const y1 = 100 + 95 * Math.sin(a1);
      const x2 = 100 + 95 * Math.cos(a2);
      const y2 = 100 + 95 * Math.sin(a2);
      const large = step > 180 ? 1 : 0;
      const mid = (((i + 0.5) * step - 90) * Math.PI) / 180;
      const tx = 100 + 60 * Math.cos(mid);
      const ty = 100 + 60 * Math.sin(mid);
      const rot = (i + 0.5) * step;
      const label = esc((options[i] || `Premio ${i + 1}`).slice(0, 14));
      paths += `<path d="M100,100 L${x1.toFixed(1)},${y1.toFixed(1)} A95,95 0 ${large},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${colors[i % colors.length]}" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>`;
      paths += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="#fff" font-size="9" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(${rot.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${label}</text>`;
    }
    return `<svg viewBox="0 0 200 200" class="wheel-svg">${paths}<circle cx="100" cy="100" r="14" fill="#0d0718" stroke="#fff" stroke-width="2"/></svg>`;
  }

  function renderBlock(block, isPreview, idx) {
    const d = block.data || {};
    const targetAttr = isPreview ? "" : `target="_blank" rel="noopener noreferrer"`;
    const delayStyle = `style="animation-delay:${Math.min(idx * 65, 500)}ms"`;

    if (block.type === "header") {
      const avatar = d.avatarUrl
        ? `<img src="${esc(safeUrl(d.avatarUrl))}" alt="${esc(d.name || "Avatar")}" />`
        : `<span>${esc((d.avatarText || d.name || "K").slice(0, 1).toUpperCase())}</span>`;
      return `
        <div class="bio-header-block bio-anim" ${delayStyle}>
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
        return `<div class="bio-links-featured bio-anim" ${delayStyle}>${items.map((it) => {
          const bg = it.color ? `style="background:${esc(it.color)}"` : "";
          const href = isPreview ? "#" : esc(safeUrl(it.url));
          return `<a class="bio-btn-featured" href="${href}" ${targetAttr} ${bg} data-link-id="${esc(it.id || it.label)}" data-link-label="${esc(it.label)}" data-grid-type="bento"><span class="bio-btn-icon">${renderIcon(it)}</span><span class="bio-btn-text">${esc(it.label || "Enlace")}</span><span class="bio-btn-spacer" aria-hidden="true"></span></a>`;
        }).join("")}</div>`;
      }
      if (layout === "outline_grid2") {
        return `<div class="bio-links-outline2 bio-anim" ${delayStyle}>${items.map((it) => {
          const href = isPreview ? "#" : esc(safeUrl(it.url));
          return `<a class="bio-btn-outline" href="${href}" ${targetAttr} title="${esc(it.label || "")}" data-link-id="${esc(it.id || it.label)}" data-link-label="${esc(it.label)}" data-grid-type="grid2">${renderIcon(it)}<span class="bio-outline-label">${esc(it.label || "")}</span></a>`;
        }).join("")}</div>`;
      }
      if (layout === "grid3") {
        return `<div class="bio-links-grid3 bio-anim" ${delayStyle}>${items.map((it) => {
          const href = isPreview ? "#" : esc(safeUrl(it.url));
          return `<a class="bio-btn-chip3" href="${href}" ${targetAttr} data-link-id="${esc(it.id || it.label)}" data-link-label="${esc(it.label)}" data-grid-type="grid3">${renderIcon(it)}<small>${esc(it.label || "")}</small></a>`;
        }).join("")}</div>`;
      }
      return `<div class="bio-links-list bio-anim" ${delayStyle}>${items.map((it) => {
        const href = isPreview ? "#" : esc(safeUrl(it.url));
        return `<a class="bio-btn-list" href="${href}" ${targetAttr} data-link-id="${esc(it.id || it.label)}" data-link-label="${esc(it.label)}" data-grid-type="list">${renderIcon(it)}<strong>${esc(it.label || "Enlace")}</strong><span class="bio-list-arrow">→</span></a>`;
      }).join("")}</div>`;
    }

    if (block.type === "images") {
      return d.imageUrl
        ? `<figure class="bio-image-block bio-anim" ${delayStyle}><img src="${esc(safeUrl(d.imageUrl))}" alt="${esc(d.caption || "")}" />${d.caption ? `<figcaption>${esc(d.caption)}</figcaption>` : ""}</figure>`
        : `<div class="bio-image-placeholder bio-anim" ${delayStyle}>🖼️ ${esc(d.caption || "Imagen destacada")}</div>`;
    }

    if (block.type === "followers") {
      return `<div class="bio-followers-block bio-anim" ${delayStyle}><strong>${esc(d.count || "0")}</strong><span>${esc(d.label || "Seguidores")}${d.platform ? ` · ${esc(d.platform)}` : ""}</span></div>`;
    }

    if (block.type === "divider") {
      const h = Math.max(8, Math.min(80, Number(d.height || 24)));
      return d.style === "space"
        ? `<div style="height:${h}px"></div>`
        : `<div class="bio-divider-wrap bio-anim" style="padding:${Math.round(h / 2)}px 0"><hr class="bio-divider-line" /></div>`;
    }

    if (block.type === "text") {
      return `<section class="bio-text-block bio-anim" ${delayStyle}>${d.heading ? `<h3 class="bio-text-heading">${esc(d.heading)}</h3>` : ""}<div class="${d.boxed !== false ? "bio-text-card" : "bio-text-plain"}">${renderTextBody(d.body)}</div></section>`;
    }

    if (block.type === "poll") {
      const opts = Array.isArray(d.options) && d.options.length ? d.options : ["Videos", "Streams", "Tutoriales"];
      return `
        <section class="bio-widget-card bio-anim" ${delayStyle} data-widget-poll="${esc(block.id)}">
          <h3 class="bio-widget-title">📊 ${esc(d.question || "¿Qué prefieres ver?")}</h3>
          <div class="w-poll-list">
            ${opts.map((o) => `<button type="button" class="w-poll-btn" data-opt="${esc(o)}"><span class="w-poll-fill"></span><span class="w-poll-txt">${esc(o)}</span><span class="w-poll-pct">0%</span></button>`).join("")}
          </div>
          <p class="bio-widget-meta" data-poll-meta>Cargando votos…</p>
        </section>`;
    }

    if (block.type === "wheel") {
      const opts = Array.isArray(d.options) && d.options.length >= 2 ? d.options : ["Saludo", "VIP", "Reto", "Cofre", "Nada"];
      return `
        <section class="bio-widget-card bio-anim" ${delayStyle} data-widget-wheel="${esc(block.id)}" data-prizes="${esc(JSON.stringify(opts))}">
          <h3 class="bio-widget-title">🎡 ${esc(d.title || "Ruleta de premios")}</h3>
          <div class="wheel-wrap">
            <div class="wheel-pointer" aria-hidden="true">▼</div>
            <div class="wheel-rotor">${renderWheelSvg(opts)}</div>
          </div>
          <button type="button" class="bio-btn-featured w-spin-btn"><span>${esc(d.buttonText || "GIRAR RULETA")}</span></button>
          <p class="bio-widget-meta wheel-result">¡Prueba tu suerte!</p>
        </section>`;
    }

    if (block.type === "qa") {
      return `
        <section class="bio-widget-card bio-anim" ${delayStyle} data-widget-qa="${esc(block.id)}">
          <h3 class="bio-widget-title">❓ ${esc(d.title || "Envíame una pregunta anónima")}</h3>
          <form class="w-form">
            <textarea class="w-input" rows="2" maxlength="240" placeholder="${esc(d.placeholder || "Escribe tu mensaje...")}" required></textarea>
            <button type="submit" class="bio-btn-featured w-submit-btn"><span>Enviar mensaje</span></button>
          </form>
          <p class="bio-widget-meta w-status"></p>
        </section>`;
    }

    if (block.type === "newsletter") {
      return `
        <section class="bio-widget-card bio-anim" ${delayStyle} data-widget-sub="${esc(block.id)}">
          <h3 class="bio-widget-title">✉️ ${esc(d.title || "Únete a la lista VIP")}</h3>
          <form class="w-form w-row">
            <input class="w-input" type="text" maxlength="120" placeholder="${esc(d.placeholder || "Tu correo o @usuario")}" required />
            <button type="submit" class="w-mini-btn">Unirme</button>
          </form>
          <p class="bio-widget-meta w-status">${esc(d.subtitle || "Sin spam · Solo avisos importantes")}</p>
        </section>`;
    }

    if (block.type === "countdown") {
      return `
        <section class="bio-widget-card bio-anim" ${delayStyle} data-widget-cd="${esc(d.target || "")}">
          <h3 class="bio-widget-title">⏳ ${esc(d.title || "Próximo evento")}</h3>
          <div class="cd-grid">
            <div><strong data-cd="d">00</strong><small>Días</small></div>
            <div><strong data-cd="h">00</strong><small>Hrs</small></div>
            <div><strong data-cd="m">00</strong><small>Min</small></div>
            <div><strong data-cd="s">00</strong><small>Seg</small></div>
          </div>
        </section>`;
    }

    if (block.type === "reaction") {
      return `
        <section class="bio-widget-card bio-anim bio-react-card" ${delayStyle} data-widget-react="${esc(block.id)}">
          <button type="button" class="w-react-btn">
            <span class="react-heart">♥</span>
            <span>${esc(d.label || "Me gusta")}</span>
            <strong data-react-count>0</strong>
          </button>
        </section>`;
    }

    return "";
  }

  function hydrateWidgets(container, isPreview) {
    // Poll
    container.querySelectorAll("[data-widget-poll]").forEach((card) => {
      const wid = card.dataset.widgetPoll;
      const meta = card.querySelector("[data-poll-meta]");
      const btns = card.querySelectorAll(".w-poll-btn");
      const paint = (poll) => {
        const total = Number(poll?.total || 0);
        const counts = poll?.counts || {};
        btns.forEach((b) => {
          const pct = total > 0 ? Math.round((Number(counts[b.dataset.opt] || 0) / total) * 100) : 0;
          b.querySelector(".w-poll-fill").style.width = `${pct}%`;
          b.querySelector(".w-poll-pct").textContent = `${pct}%`;
        });
        if (meta) meta.textContent = total === 1 ? "1 voto registrado" : `${total} votos registrados`;
      };
      if (!isPreview) {
        fetch(`/api/widget/state?widget_id=${encodeURIComponent(wid)}`).then((r) => r.json()).then((d) => d.ok && paint(d.poll)).catch(() => {});
      } else if (meta) {
        meta.textContent = "Vista previa interactiva";
      }
      btns.forEach((b) => {
        b.addEventListener("click", () => {
          btns.forEach((x) => x.classList.toggle("voted", x === b));
          if (isPreview) { b.querySelector(".w-poll-fill").style.width = "100%"; b.querySelector(".w-poll-pct").textContent = "100%"; return; }
          fetch("/api/widget/vote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ widget_id: wid, option_id: b.dataset.opt }) })
            .then((r) => r.json()).then((d) => d.ok && paint(d.poll)).catch(() => {});
        });
      });
    });

    // Wheel
    container.querySelectorAll("[data-widget-wheel]").forEach((card) => {
      const wid = card.dataset.widgetWheel;
      const prizes = JSON.parse(card.dataset.prizes || '["Premio"]');
      const rotor = card.querySelector(".wheel-rotor");
      const btn = card.querySelector(".w-spin-btn");
      const resEl = card.querySelector(".wheel-result");
      let angle = 0;
      let spinning = false;
      btn.addEventListener("click", () => {
        if (spinning || !prizes.length) return;
        spinning = true;
        const idx = Math.floor(Math.random() * prizes.length);
        const step = 360 / prizes.length;
        const target = 360 - (idx + 0.5) * step;
        angle += 1440 + ((target - (angle % 360) + 360) % 360);
        rotor.style.transform = `rotate(${angle}deg)`;
        resEl.textContent = "Girando…";
        setTimeout(() => {
          spinning = false;
          const prize = prizes[idx];
          resEl.innerHTML = `🎉 ¡Ganaste: <strong>${esc(prize)}</strong>!`;
          if (!isPreview) {
            fetch("/api/widget/spin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ widget_id: wid, prize }) }).catch(() => {});
          }
        }, 4200);
      });
    });

    // QA
    container.querySelectorAll("[data-widget-qa]").forEach((card) => {
      const wid = card.dataset.widgetQa;
      const form = card.querySelector("form");
      const input = card.querySelector("textarea");
      const status = card.querySelector(".w-status");
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const msg = input.value.trim();
        if (msg.length < 2) return;
        if (isPreview) { status.textContent = "Vista previa: enviado ✓"; input.value = ""; return; }
        status.textContent = "Enviando…";
        fetch("/api/widget/qa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ widget_id: wid, message: msg }) })
          .then((r) => r.json()).then((d) => { status.textContent = d.ok ? "¡Mensaje enviado de forma anónima! ✓" : (d.error || "Error"); if (d.ok) input.value = ""; })
          .catch(() => (status.textContent = "Error de conexión"));
      });
    });

    // Newsletter
    container.querySelectorAll("[data-widget-sub]").forEach((card) => {
      const wid = card.dataset.widgetSub;
      const form = card.querySelector("form");
      const input = card.querySelector("input");
      const status = card.querySelector(".w-status");
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const contact = input.value.trim();
        if (contact.length < 4) return;
        if (isPreview) { status.textContent = "Vista previa: ¡Suscrito! ✓"; input.value = ""; return; }
        fetch("/api/widget/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ widget_id: wid, contact }) })
          .then((r) => r.json()).then((d) => { status.textContent = d.ok ? "¡Ya estás dentro! ✓" : (d.error || "Error"); if (d.ok) input.value = ""; })
          .catch(() => (status.textContent = "Error de conexión"));
      });
    });

    // Reaction
    container.querySelectorAll("[data-widget-react]").forEach((card) => {
      const wid = card.dataset.widgetReact;
      const btn = card.querySelector(".w-react-btn");
      const countEl = card.querySelector("[data-react-count]");
      let count = 0;
      if (!isPreview) {
        fetch(`/api/widget/state?widget_id=${encodeURIComponent(wid)}`).then((r) => r.json()).then((d) => { if (d.ok) { count = Number(d.likes || 0); countEl.textContent = String(count); } }).catch(() => {});
      }
      btn.addEventListener("click", () => {
        count += 1;
        countEl.textContent = String(count);
        btn.classList.remove("pop");
        void btn.offsetWidth;
        btn.classList.add("pop");
        if (!isPreview) {
          fetch("/api/track", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event_type: "reaction", link_id: wid, link_label: "Like widget", grid_type: "widget" }) }).catch(() => {});
        }
      });
    });

    // Countdown
    container.querySelectorAll("[data-widget-cd]").forEach((card) => {
      const targetStr = card.dataset.widgetCd;
      const target = targetStr ? new Date(targetStr).getTime() : Date.now() + 7 * 86400000;
      const tick = () => {
        const diff = Math.max(0, target - Date.now());
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        const pad = (n) => String(n).padStart(2, "0");
        card.querySelector('[data-cd="d"]').textContent = pad(d);
        card.querySelector('[data-cd="h"]').textContent = pad(h);
        card.querySelector('[data-cd="m"]').textContent = pad(m);
        card.querySelector('[data-cd="s"]').textContent = pad(s);
      };
      tick();
      setInterval(tick, 1000);
    });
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
      .map((p) => `<button type="button" class="bio-tab ${currentPage && p.id === currentPage.id ? "active" : ""}" data-page-id="${esc(p.id)}">${esc(String(p.title || p.slug).toUpperCase())}</button>`)
      .join("");

    // Sin enlace a /analytics en la vista pública
    container.innerHTML = `
      <div class="bio-sky">
        <div class="bio-stars" aria-hidden="true"></div>
        <button type="button" class="bio-share-fab" data-action="share" title="Compartir">↗</button>
        <div class="bio-content">
          ${blocks.map((b, i) => renderBlock(b, isPreview, i)).join("")}
        </div>
        <div class="bio-badge-footer">
          <span>✦ MiniBio</span>
          <span class="bio-badge-handle">@koorzha</span>
        </div>
        ${pages.length > 1 ? `<nav class="bio-bottom-tabs" aria-label="Páginas">${tabsHtml}</nav>` : ""}
      </div>`;

    container.querySelectorAll(".bio-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof options.onPageChange === "function") options.onPageChange(btn.dataset.pageId);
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
    if (shareBtn && typeof options.onShare === "function") shareBtn.addEventListener("click", options.onShare);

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

    hydrateWidgets(container, isPreview);
  }

  global.MiniBioRenderer = { renderBioPage, esc, SOCIAL_NETWORKS: Object.keys(SOCIAL_SVGS) };
})(window);
