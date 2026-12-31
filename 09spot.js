(function loadNotoSansJP() {
  const sub = "fonts";
  const dom = "googleapis.com";
  const path = "/css2?family=Noto+Sans+JP:wght@400;700&display=swap";
  if (!document.querySelector('link[href*="Noto+Sans+JP"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://" + sub + "." + dom + path;
    document.head.appendChild(link);
  }
})();

document.addEventListener("DOMContentLoaded", () => {
  const spotGrid = document.getElementById("spotGrid");
  const spotBackBtn = document.getElementById("spotBackBtn");
  const modalOverlay = document.getElementById("spotModalOverlay");
  const modalTitle = document.getElementById("spotModalTitle");
  const modalClose = document.getElementById("spotModalClose");
  const modeButtons = document.querySelectorAll(".spot-mode-btn");

  const pointOverlay = document.getElementById("pointSelectOverlay");
  const pointBackBtn = document.getElementById("pointBackBtn");
  const pointGuideText = document.getElementById("pointGuideText");
  const pointMapFrame = document.getElementById("pointMapFrame");
  const pointShoreCanvas = document.getElementById("pointShoreCanvas");
  const pointRedDot = document.getElementById("pointRedDot");
  const pointConfirmBar = document.getElementById("pointConfirmBar");
  const pointConfirmBtn = document.getElementById("pointConfirmBtn");

  let isNavigating = false;
  let selectedSpotId = "barato";
  let selectedMode = "infinite";
  let chosenPoint = null;

  const MAP_W = 480;
  const MAP_H = 270;
  const DRAW_STROKE_PX = 14;
  const HIT_RADIUS_PX = 18;

  // 手描き2本の岸辺軌跡（正規化座標 0.0〜1.0）
  // 1本目：北岸（焼肉屋側・途中の細いホソも1本に接続）
  // 2本目：南岸（ガトーキングダム側）
  const SHORE_PATHS = [
    [
      [0.320, 0.505],
      [0.380, 0.365],
      [0.455, 0.235],
      [0.545, 0.155],
      [0.665, 0.132],
      [0.785, 0.135],
      [0.880, 0.155]
    ],
    [
      [0.415, 0.595],
      [0.425, 0.485],
      [0.485, 0.385],
      [0.575, 0.328],
      [0.690, 0.318],
      [0.795, 0.340]
    ]
  ];

  const SPOTS = [
    { id: "barato", name: "茨戸川", tag: "実釣テスト開放中", img: "barato.jpg", active: true },
    { id: "empty_2", name: "", tag: "", img: "", active: false },
    { id: "empty_3", name: "", tag: "", img: "", active: false },
    { id: "empty_4", name: "", tag: "", img: "", active: false },
    { id: "empty_5", name: "", tag: "", img: "", active: false },
    { id: "empty_6", name: "", tag: "", img: "", active: false }
  ];
  // 2本の岸辺軌跡を均一な太さの濃い深緑でCanvasに描画
  function renderShorePaths() {
    if (!pointShoreCanvas) return;
    pointShoreCanvas.width = MAP_W;
    pointShoreCanvas.height = MAP_H;
    const ctx = pointShoreCanvas.getContext("2d");
    ctx.clearRect(0, 0, MAP_W, MAP_H);
    ctx.strokeStyle = "rgba(0, 75, 0, 0.92)";
    ctx.lineWidth = DRAW_STROKE_PX;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    SHORE_PATHS.forEach((path) => {
      if (!path || path.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(path[0][0] * MAP_W, path[0][1] * MAP_H);
      for (let i = 1; i < path.length; i++) {
        ctx.lineTo(path[i][0] * MAP_W, path[i][1] * MAP_H);
      }
      ctx.stroke();
    });
  }

  // 点(px, py)と線分(ax, ay)-(bx, by)の最短距離（480x270基準ピクセル）
  function distToSegment(px, py, ax, ay, bx, by) {
    const vx = bx - ax;
    const vy = by - ay;
    const wx = px - ax;
    const wy = py - ay;
    const c1 = wx * vx + wy * vy;
    if (c1 <= 0) return Math.hypot(px - ax, py - ay);
    const c2 = vx * vx + vy * vy;
    if (c2 <= c1) return Math.hypot(px - bx, py - by);
    const t = c1 / c2;
    const projX = ax + t * vx;
    const projY = ay + t * vy;
    return Math.hypot(px - projX, py - projY);
  }

  // タップ位置（正規化座標 rx, ry）が点滅している2本の岸辺帯上にあるか判定
  function isValidShoreTap(rx, ry) {
    const px = rx * MAP_W;
    const py = ry * MAP_H;
    for (let pIdx = 0; pIdx < SHORE_PATHS.length; pIdx++) {
      const path = SHORE_PATHS[pIdx];
      for (let i = 0; i < path.length - 1; i++) {
        const ax = path[i][0] * MAP_W;
        const ay = path[i][1] * MAP_H;
        const bx = path[i + 1][0] * MAP_W;
        const by = path[i + 1][1] * MAP_H;
        if (distToSegment(px, py, ax, ay, bx, by) <= HIT_RADIUS_PX) {
          return true;
        }
      }
    }
    return false;
  }

  renderShorePaths();
  function openSpotModal(spot) {
    if (!modalOverlay || isNavigating) return;
    selectedSpotId = spot.id;
    if (modalTitle) {
      modalTitle.textContent = spot.name + "（モード選択）";
    }
    modalOverlay.classList.add("is-open");
    modalOverlay.setAttribute("aria-hidden", "false");
  }

  function closeSpotModal() {
    if (!modalOverlay) return;
    modalOverlay.classList.remove("is-open");
    modalOverlay.setAttribute("aria-hidden", "true");
  }

  function openPointSelect() {
    if (!pointOverlay) return;
    chosenPoint = null;
    if (pointRedDot) pointRedDot.classList.remove("is-visible");
    if (pointConfirmBar) {
      pointConfirmBar.classList.remove("is-open");
      pointConfirmBar.setAttribute("aria-hidden", "true");
    }
    if (pointGuideText) {
      pointGuideText.textContent = "水辺の緑（点滅している岸辺）をタップして釣りポイントを選択";
    }
    renderShorePaths();
    closeSpotModal();
    pointOverlay.classList.add("is-open");
    pointOverlay.setAttribute("aria-hidden", "false");
  }

  function closePointSelect() {
    if (!pointOverlay) return;
    pointOverlay.classList.remove("is-open");
    pointOverlay.setAttribute("aria-hidden", "true");
  }

  if (spotGrid) {
    SPOTS.forEach((spot) => {
      const card = document.createElement("div");
      card.className = "spot-card" + (spot.active ? "" : " is-empty");
      if (spot.active) {
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        const thumbWrap = document.createElement("div");
        thumbWrap.className = "spot-card-thumb-wrap";
        const img = document.createElement("img");
        img.className = "spot-card-thumb";
        img.src = spot.img;
        img.alt = spot.name;
        thumbWrap.appendChild(img);
        card.appendChild(thumbWrap);

        const footer = document.createElement("div");
        footer.className = "spot-card-footer";
        const nameEl = document.createElement("span");
        nameEl.className = "spot-card-name";
        nameEl.textContent = spot.name;
        const tagEl = document.createElement("span");
        tagEl.className = "spot-card-tag";
        tagEl.textContent = spot.tag;
        footer.appendChild(nameEl);
        footer.appendChild(tagEl);
        card.appendChild(footer);

        card.addEventListener("click", () => openSpotModal(spot));
      }
      spotGrid.appendChild(card);
    });
  }
  if (spotBackBtn) {
    spotBackBtn.addEventListener("click", () => {
      if (isNavigating) return;
      isNavigating = true;
      window.location.href = "menu.html";
    });
  }

  if (modalClose) modalClose.addEventListener("click", closeSpotModal);
  if (modalOverlay) {
    modalOverlay.addEventListener("click", (e) => {
      if (e.target === modalOverlay) closeSpotModal();
    });
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedMode = btn.getAttribute("data-mode") || "infinite";
      openPointSelect();
    });
  });

  if (pointBackBtn) {
    pointBackBtn.addEventListener("click", () => {
      closePointSelect();
      if (modalOverlay) {
        modalOverlay.classList.add("is-open");
        modalOverlay.setAttribute("aria-hidden", "false");
      }
    });
  }

  if (pointMapFrame) {
    pointMapFrame.addEventListener("click", (e) => {
      if (isNavigating) return;
      const rect = pointMapFrame.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const isPortrait = window.matchMedia("(orientation: portrait)").matches;
      let rx = (e.clientX - rect.left) / rect.width;
      let ry = (e.clientY - rect.top) / rect.height;
      if (isPortrait) {
        const tmp = rx;
        rx = ry;
        ry = 1 - tmp;
      }
      rx = Math.min(1, Math.max(0, rx));
      ry = Math.min(1, Math.max(0, ry));

      if (!isValidShoreTap(rx, ry)) {
        if (pointGuideText) {
          pointGuideText.textContent = "※点滅している茨戸川の岸辺（2エリア）をタップしてください";
        }
        return;
      }

      const pctX = +(rx * 100).toFixed(2);
      const pctY = +(ry * 100).toFixed(2);
      chosenPoint = { x: pctX, y: pctY };

      if (pointRedDot) {
        pointRedDot.style.left = pctX + "%";
        pointRedDot.style.top = pctY + "%";
        pointRedDot.classList.add("is-visible");
      }
      if (pointGuideText) {
        pointGuideText.textContent = "選択完了（別の岸辺をタップで変更可能）";
      }
      if (pointConfirmBar) {
        pointConfirmBar.classList.add("is-open");
        pointConfirmBar.setAttribute("aria-hidden", "false");
      }
    });
  }

  if (pointConfirmBtn) {
    pointConfirmBtn.addEventListener("click", () => {
      if (isNavigating || !chosenPoint) return;
      isNavigating = true;
      try {
        sessionStorage.setItem("tanago_spot", selectedSpotId);
        sessionStorage.setItem("tanago_mode", selectedMode);
        sessionStorage.setItem("tanago_point", JSON.stringify(chosenPoint));
      } catch (e) {}
      window.location.href = "08game.html";
    });
  }

  const lockViewport = () => {
    if (window.scrollY !== 0) window.scrollTo(0, 0);
  };
  window.addEventListener("load", () => setTimeout(lockViewport, 50));
  window.addEventListener("resize", lockViewport);
  window.addEventListener("orientationchange", () => setTimeout(lockViewport, 120));
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
});
