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
  const pointMapImg = document.getElementById("pointMapImg");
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
  const SHORE_MIN_PX = 1;
  const SHORE_MAX_PX = 24;
  let validShoreMask = null;
  let mapReady = false;

  const SPOTS = [
    { id: "barato", name: "茨戸川", tag: "実釣テスト開放中", img: "barato.jpg", active: true },
    { id: "empty_2", name: "", tag: "", img: "", active: false },
    { id: "empty_3", name: "", tag: "", img: "", active: false },
    { id: "empty_4", name: "", tag: "", img: "", active: false },
    { id: "empty_5", name: "", tag: "", img: "", active: false },
    { id: "empty_6", name: "", tag: "", img: "", active: false }
  ];

  // 上部北岸にある細い水路（ホソ：x=61%..67%, y=0%..16%）を水色除外して北岸を1本に接続
  function isNorthHosoCutOff(x, y) {
    const rx = x / MAP_W;
    const ry = y / MAP_H;
    return (rx >= 0.61 && rx <= 0.67 && ry >= 0.0 && ry <= 0.16);
  }

  // 北岸（焼肉屋側）判定
  function isNorthBaratoBank(x, y) {
    const rx = x / MAP_W;
    const ry = y / MAP_H;
    return (rx >= 0.31 && rx <= 0.88 && ry >= 0.03 && ry <= 0.54 &&
      (rx < 0.56 || ry <= 0.25));
  }

  // 南岸（ガトーキングダム側）候補判定
  function isSouthBaratoBank(x, y) {
    const rx = x / MAP_W;
    const ry = y / MAP_H;
    return (rx >= 0.42 && rx <= 0.82 && ry >= 0.26 && ry <= 0.63);
  }

  // 浅いプールポイント（北岸カーブ斜め区間）のファジー判定
  function detectBaratoPointType(pctX, pctY) {
    if (pctX >= 31 && pctX <= 57 && pctY >= 10 && pctY <= 44) {
      return "pool";
    }
    return "normal";
  }

  // 指定候補マスクから最大面積の連結成分（1塊）のみを抽出する
  function extractLargestComponent(candidateMask, outMask, total, dxs, dys) {
    const visited = new Uint8Array(total);
    const bfsQueue = new Int32Array(total);
    let bestIndices = null;
    let bestSize = 0;

    for (let i = 0; i < total; i++) {
      if (!candidateMask[i] || visited[i]) continue;
      let qHead = 0;
      let qTail = 0;
      visited[i] = 1;
      bfsQueue[qTail++] = i;

      while (qHead < qTail) {
        const cur = bfsQueue[qHead++];
        const cx = cur % MAP_W;
        const cy = (cur / MAP_W) | 0;
        for (let k = 0; k < 8; k++) {
          const nx = cx + dxs[k];
          const ny = cy + dys[k];
          if (nx < 0 || nx >= MAP_W || ny < 0 || ny >= MAP_H) continue;
          const nIdx = ny * MAP_W + nx;
          if (candidateMask[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1;
            bfsQueue[qTail++] = nIdx;
          }
        }
      }

      if (qTail > bestSize) {
        bestSize = qTail;
        bestIndices = bfsQueue.slice(0, qTail);
      }
    }

    if (bestIndices) {
      for (let j = 0; j < bestIndices.length; j++) {
        outMask[bestIndices[j]] = 1;
      }
    }
  }

  function analyzeShoreline(imgEl) {
    if (!imgEl || !imgEl.complete || !imgEl.naturalWidth) return;
    try {
      const workCanvas = document.createElement("canvas");
      workCanvas.width = MAP_W;
      workCanvas.height = MAP_H;
      const wCtx = workCanvas.getContext("2d");
      wCtx.drawImage(imgEl, 0, 0, MAP_W, MAP_H);
      const data = wCtx.getImageData(0, 0, MAP_W, MAP_H).data;

      const total = MAP_W * MAP_H;
      const isWater = new Uint8Array(total);
      const dist = new Float32Array(total);
      dist.fill(1e9);

      const srcX = new Int16Array(total);
      const srcY = new Int16Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          const idx = y * MAP_W + x;
          const p = idx * 4;
          const r = data[p];
          const b = data[p + 2];
          if (b > 145 && b > r + 35 && !isNorthHosoCutOff(x, y)) {
            isWater[idx] = 1;
            dist[idx] = 0;
            srcX[idx] = x;
            srcY[idx] = y;
            queue[tail++] = idx;
          }
        }
      }

      const dxs = [-1, 1, 0, 0, -1, 1, -1, 1];
      const dys = [0, 0, -1, 1, -1, -1, 1, 1];
      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % MAP_W;
        const cy = (cur / MAP_W) | 0;
        const sx = srcX[cur];
        const sy = srcY[cur];
        for (let k = 0; k < 8; k++) {
          const nx = cx + dxs[k];
          const ny = cy + dys[k];
          if (nx < 0 || nx >= MAP_W || ny < 0 || ny >= MAP_H) continue;
          const nIdx = ny * MAP_W + nx;
          if (isWater[nIdx]) continue;
          const nd = Math.hypot(nx - sx, ny - sy);
          if (nd <= SHORE_MAX_PX && nd < dist[nIdx]) {
            dist[nIdx] = nd;
            srcX[nIdx] = sx;
            srcY[nIdx] = sy;
            queue[tail++] = nIdx;
          }
        }
      }

      const northCand = new Uint8Array(total);
      const southCand = new Uint8Array(total);
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          const i = y * MAP_W + x;
          if (!isWater[i] && dist[i] >= SHORE_MIN_PX && dist[i] <= SHORE_MAX_PX) {
            if (isNorthBaratoBank(x, y)) northCand[i] = 1;
            if (isSouthBaratoBank(x, y)) southCand[i] = 1;
          }
        }
      }

      const mask = new Uint8Array(total);
      extractLargestComponent(northCand, mask, total, dxs, dys);
      extractLargestComponent(southCand, mask, total, dxs, dys);

      validShoreMask = mask;
      mapReady = true;

      if (pointShoreCanvas) {
        pointShoreCanvas.width = MAP_W;
        pointShoreCanvas.height = MAP_H;
        const sCtx = pointShoreCanvas.getContext("2d");
        const sImg = sCtx.createImageData(MAP_W, MAP_H);
        const sData = sImg.data;
        for (let i = 0; i < total; i++) {
          if (mask[i]) {
            const p = i * 4;
            sData[p] = 0;
            sData[p + 1] = 75;
            sData[p + 2] = 0;
            sData[p + 3] = 230;
          }
        }
        sCtx.putImageData(sImg, 0, 0);
      }
    } catch (e) {
      mapReady = false;
      validShoreMask = null;
    }
  }
  if (pointMapImg) {
    if (pointMapImg.complete) {
      analyzeShoreline(pointMapImg);
    } else {
      pointMapImg.addEventListener("load", () => analyzeShoreline(pointMapImg));
    }
  }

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
    if (!mapReady && pointMapImg && pointMapImg.complete) {
      analyzeShoreline(pointMapImg);
    }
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

      const px = Math.min(MAP_W - 1, Math.max(0, Math.floor(rx * MAP_W)));
      const py = Math.min(MAP_H - 1, Math.max(0, Math.floor(ry * MAP_H)));
      const isValid = (!mapReady || !validShoreMask)
        ? true
        : (validShoreMask[py * MAP_W + px] === 1);

      if (!isValid) {
        if (pointGuideText) {
          pointGuideText.textContent = "※点滅している茨戸川の岸辺（2エリア）をタップしてください";
        }
        return;
      }

      const pctX = +(rx * 100).toFixed(2);
      const pctY = +(ry * 100).toFixed(2);
      const pointType = detectBaratoPointType(pctX, pctY);
      chosenPoint = { x: pctX, y: pctY, type: pointType };

      if (pointRedDot) {
        pointRedDot.style.left = pctX + "%";
        pointRedDot.style.top = pctY + "%";
        pointRedDot.classList.add("is-visible");
      }
      if (pointGuideText) {
        const label = pointType === "pool" ? "【浅いプールポイント】" : "【通常ポイント】";
        pointGuideText.textContent = label + " 選択完了（別の岸辺をタップで変更可能）";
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
        sessionStorage.setItem("tanago_point_type", chosenPoint.type || "normal");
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
