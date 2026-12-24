(function () {
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get("ref") || params.get("utm_source") || "";

  function sendEvent(payload) {
    const body = JSON.stringify({
      ...payload,
      referrer: document.referrer || "",
      utm_source: utmSource,
    });

    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/track", blob)) return;
    }

    fetch("/api/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }

  // 1. Registrar visita de página (solo 1 vez por carga)
  sendEvent({
    event_type: "page_view",
    link_id: "home",
    link_label: "MiniBio Home",
    grid_type: "",
  });

  // 2. Registrar clic en cualquier enlace de los grids
  document.querySelectorAll("a[data-link-id]").forEach((el) => {
    el.addEventListener("click", () => {
      sendEvent({
        event_type: "link_click",
        link_id: el.dataset.linkId || "",
        link_label: el.dataset.linkLabel || el.textContent.trim(),
        grid_type: el.dataset.gridType || "list",
      });
    });
  });

  // 3. Widgets: Likes + Encuesta
  const likeBtn = document.getElementById("like-btn");
  const likeCountEl = document.getElementById("like-count");
  const pollMetaEl = document.getElementById("poll-meta");
  const pollButtons = document.querySelectorAll(".poll-btn");
  let localLikes = 0;

  function renderWidgets(data) {
    if (!data || !data.ok) return;
    localLikes = Number(data.likes || 0);
    if (likeCountEl) likeCountEl.textContent = String(localLikes);

    const total = Number(data.poll?.total || 0);
    const counts = data.poll?.counts || {};
    pollButtons.forEach((btn) => {
      const opt = btn.dataset.option;
      const count = Number(counts[opt] || 0);
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      const fill = btn.querySelector(".poll-fill");
      const pctEl = btn.querySelector(".poll-pct");
      if (fill) fill.style.width = `${pct}%`;
      if (pctEl) pctEl.textContent = `${pct}%`;
    });

    if (pollMetaEl) {
      pollMetaEl.textContent =
        total === 1 ? "1 voto registrado" : `${total} votos registrados`;
    }
  }

  fetch("/api/widgets")
    .then((r) => r.json())
    .then(renderWidgets)
    .catch(() => {
      if (pollMetaEl) pollMetaEl.textContent = "Sin conexión al contador.";
    });

  if (likeBtn) {
    likeBtn.addEventListener("click", () => {
      localLikes += 1;
      if (likeCountEl) likeCountEl.textContent = String(localLikes);
      sendEvent({
        event_type: "reaction",
        link_id: "like_button",
        link_label: "Like perfil",
        grid_type: "widget",
        meta: "profile_like",
      });
    });
  }

  const savedVote = localStorage.getItem("minibio_poll_vote");
  if (savedVote) {
    pollButtons.forEach((b) => {
      if (b.dataset.option === savedVote) b.classList.add("voted");
    });
  }

  pollButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const optionId = btn.dataset.option;
      if (!optionId) return;
      pollButtons.forEach((b) => b.classList.toggle("voted", b === btn));
      localStorage.setItem("minibio_poll_vote", optionId);

      fetch("/api/vote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ option_id: optionId }),
      })
        .then((r) => r.json())
        .then(renderWidgets)
        .catch(() => {});
    });
  });
})();
