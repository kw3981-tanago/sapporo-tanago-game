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
  const STAGE_W = 960;
  const STAGE_H = 540;

  // =========================================================
  // レイアウト調整用パラメータ（実機確認後にここを微調整）
  // =========================================================
  const LAYOUT_CONFIG = {
    // 風景（01barato.jpg）の左カット＆拡大設定
    bgScale: 1.14,
    bgOffsetX: -11.5, // %（負の値で左をカット）
    bgOffsetY: -6.0,  // %（負の値で上を少し詰め、護岸と水面のバランスを調整）

    // 人物（00basemen.jpg）配置
    angler: {
      src: "00basemen.jpg",
      leftPct: 12.0,
      bottomPct: -2.0,
      heightPct: 56.0
    },

    // 手首（00hand.jpg）＋竿ピボット配置（人物の腕の位置に重ねる基準点）
    hand: {
      src: "00hand.jpg",
      pivotXPct: 24.5,   // ステージ左端からの手首回転軸X（%）
      pivotYPct: 67.0,   // ステージ上端からの手首回転軸Y（%）
      heightPct: 14.0,   // 手首パーツの高さ（%）
      anchorRatioX: 0.25,// 画像内の手首回転軸X比率（0=左端, 1=右端）
      anchorRatioY: 0.65,// 画像内の手首回転軸Y比率（0=上端, 1=下端）
      gripRatioX: 0.78,  // 画像内の竿握り位置X比率
      gripRatioY: 0.35,  // 画像内の竿握り位置Y比率
      baseAngleDeg: -16  // 構え角度（度）
    }
  };

  // =========================================================
  // 差し替え可能なタナゴ竿プリセット（別竿への差し替え想定）
  // =========================================================
  const ROD_PRESETS = {
    bamboo_standard: {
      id: "bamboo_standard",
      name: "和竿・四本継ぎ（標準）",
      lengthPx: 410,
      buttRadius: 4.2,
      tipRadius: 1.1,
      bendFactor: 0.08,
      baseColor: "#c89d54",
      nodeColor: "#3a2510",
      threadColor: "#8c1d18",
      nodes: [0.22, 0.46, 0.70, 0.88]
    },
    carbon_short: {
      id: "carbon_short",
      name: "カーボン小継・短竿",
      lengthPx: 340,
      buttRadius: 3.8,
      tipRadius: 0.9,
      bendFactor: 0.05,
      baseColor: "#26292e",
      nodeColor: "#111214",
      threadColor: "#00a8ff",
      nodes: [0.25, 0.50, 0.75]
    }
  };

  const bgImage = document.getElementById("bgImage");
  const anglerCanvas = document.getElementById("anglerCanvas");
  const handCanvas = document.getElementById("handCanvas");
  const tackleCanvas = document.getElementById("tackleCanvas");
  const hudModeLabel = document.getElementById("hudModeLabel");
  const notFoundOverlay = document.getElementById("notFoundOverlay");
  const notFoundBackBtn = document.getElementById("notFoundBackBtn");
  const gameBackBtn = document.getElementById("gameBackBtn");

  let isNavigating = false;
  let currentRodKey = "bamboo_standard";
  let currentWristAngleDeg = LAYOUT_CONFIG.hand.baseAngleDeg;

  function goBackToSpot() {
    if (isNavigating) return;
    isNavigating = true;
    window.location.href = "09spot.html";
  }

  if (gameBackBtn) gameBackBtn.addEventListener("click", goBackToSpot);
  if (notFoundBackBtn) notFoundBackBtn.addEventListener("click", goBackToSpot);

  // sessionStorage から選択状態を取得
  let pointType = "pool";
  let gameMode = "infinite";
  try {
    const savedType = sessionStorage.getItem("tanago_point_type");
    const savedMode = sessionStorage.getItem("tanago_mode");
    if (savedType) pointType = savedType;
    if (savedMode) gameMode = savedMode;
  } catch (e) {}

  if (hudModeLabel) {
    hudModeLabel.textContent = (gameMode === "ranking") ? "ランキングモード" : "無限釣りモード";
  }

  // 通常ポイント選択時は NOT FOUND を表示して終了
  if (pointType !== "pool") {
    if (notFoundOverlay) {
      notFoundOverlay.classList.add("is-open");
      notFoundOverlay.setAttribute("aria-hidden", "false");
    }
    return;
  }

  // 1. 風景トリミング（左カット）適用
  if (bgImage) {
    const s = LAYOUT_CONFIG.bgScale;
    const ox = LAYOUT_CONFIG.bgOffsetX;
    const oy = LAYOUT_CONFIG.bgOffsetY;
    bgImage.style.transform = `translate(${ox}%, ${oy}%) scale(${s})`;
  }
  // 2. 外周フラッドフィル白背景透過＋Canvas自動リサイズヘルパー
  function loadTransparentSprite(src, maxH, callback) {
    const img = new Image();
    img.onload = () => {
      const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const h = Math.round(maxH);
      const w = Math.max(1, Math.round(h * ratio));

      const cvs = document.createElement("canvas");
      cvs.width = w;
      cvs.height = h;
      const ctx = cvs.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const total = w * h;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isWhiteLike = (idx) => {
        const p = idx * 4;
        return data[p] >= 232 && data[p + 1] >= 232 && data[p + 2] >= 232;
      };

      const pushIfWhite = (x, y) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const idx = y * w + x;
        if (!visited[idx] && isWhiteLike(idx)) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < w; x++) {
        pushIfWhite(x, 0);
        pushIfWhite(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        pushIfWhite(0, y);
        pushIfWhite(w - 1, y);
      }

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur / w) | 0;
        const p = cur * 4;
        data[p + 3] = 0;
        pushIfWhite(cx - 1, cy);
        pushIfWhite(cx + 1, cy);
        pushIfWhite(cx, cy - 1);
        pushIfWhite(cx, cy + 1);
      }

      ctx.putImageData(imgData, 0, 0);
      callback(cvs, w, h);
    };
    img.src = src;
  }

  // 3. 人物スプライト配置
  const anglerTargetH = (STAGE_H * LAYOUT_CONFIG.angler.heightPct) / 100;
  loadTransparentSprite(LAYOUT_CONFIG.angler.src, anglerTargetH, (spriteCvs, w, h) => {
    if (!anglerCanvas) return;
    anglerCanvas.width = w;
    anglerCanvas.height = h;
    const ctx = anglerCanvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(spriteCvs, 0, 0);

    anglerCanvas.style.left = LAYOUT_CONFIG.angler.leftPct + "%";
    anglerCanvas.style.bottom = LAYOUT_CONFIG.angler.bottomPct + "%";
    anglerCanvas.style.height = LAYOUT_CONFIG.angler.heightPct + "%";
    anglerCanvas.style.width = "auto";
  });

  // 4. 手首スプライト＆差し替え可能な竿の連動描画
  let handSpriteCache = null;

  function renderHandAndRod() {
    if (!tackleCanvas) return;
    tackleCanvas.width = STAGE_W;
    tackleCanvas.height = STAGE_H;
    const ctx = tackleCanvas.getContext("2d");
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    const hCfg = LAYOUT_CONFIG.hand;
    const pivotX = (STAGE_W * hCfg.pivotXPct) / 100;
    const pivotY = (STAGE_H * hCfg.pivotYPct) / 100;
    const rad = (currentWristAngleDeg * Math.PI) / 180;

    let gripX = pivotX;
    let gripY = pivotY;
    if (handSpriteCache) {
      const { w, h } = handSpriteCache;
      const localDx = (hCfg.gripRatioX - hCfg.anchorRatioX) * w;
      const localDy = (hCfg.gripRatioY - hCfg.anchorRatioY) * h;
      gripX = pivotX + localDx * Math.cos(rad) - localDy * Math.sin(rad);
      gripY = pivotY + localDx * Math.sin(rad) + localDy * Math.cos(rad);
    }

    const rod = ROD_PRESETS[currentRodKey] || ROD_PRESETS.bamboo_standard;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const tipX = gripX + rod.lengthPx * cosA;
    const tipY = gripY + rod.lengthPx * sinA + rod.lengthPx * rod.bendFactor;
    const ctrlX = gripX + rod.lengthPx * 0.62 * cosA;
    const ctrlY = gripY + rod.lengthPx * 0.62 * sinA;

    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const evalBezier = (t) => {
        const mt = 1 - t;
        return {
          x: mt * mt * gripX + 2 * mt * t * ctrlX + t * t * tipX,
          y: mt * mt * gripY + 2 * mt * t * ctrlY + t * t * tipY
        };
      };
      const p0 = evalBezier(t0);
      const p1 = evalBezier(t1);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = rod.baseColor;
      ctx.lineWidth = (rod.buttRadius * (1 - t0) + rod.tipRadius * t0) * 2;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    rod.nodes.forEach((nt) => {
      const mt = 1 - nt;
      const nx = mt * mt * gripX + 2 * mt * nt * ctrlX + nt * nt * tipX;
      const ny = mt * mt * gripY + 2 * mt * nt * ctrlY + nt * nt * tipY;
      const r = rod.buttRadius * (1 - nt) + rod.tipRadius * nt;

      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(rad);
      ctx.fillStyle = rod.threadColor;
      ctx.fillRect(-5, -r - 0.5, 5, (r + 0.5) * 2);
      ctx.fillStyle = rod.nodeColor;
      ctx.fillRect(0, -r - 0.8, 2.2, (r + 0.8) * 2);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + 6, tipY + 10);
    ctx.strokeStyle = "#b81d13";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (handCanvas && handSpriteCache) {
      const { cvs, w, h } = handSpriteCache;
      handCanvas.width = STAGE_W;
      handCanvas.height = STAGE_H;
      const hCtx = handCanvas.getContext("2d");
      hCtx.clearRect(0, 0, STAGE_W, STAGE_H);
      hCtx.save();
      hCtx.translate(pivotX, pivotY);
      hCtx.rotate(rad);
      hCtx.drawImage(cvs, -hCfg.anchorRatioX * w, -hCfg.anchorRatioY * h, w, h);
      hCtx.restore();
    }
  }

  const handTargetH = (STAGE_H * LAYOUT_CONFIG.hand.heightPct) / 100;
  loadTransparentSprite(LAYOUT_CONFIG.hand.src, handTargetH, (spriteCvs, w, h) => {
    handSpriteCache = { cvs: spriteCvs, w, h };
    renderHandAndRod();
  });

  renderHandAndRod();

  window.tanagoRigDebug = {
    setRod: (rodKey) => {
      if (ROD_PRESETS[rodKey]) {
        currentRodKey = rodKey;
        renderHandAndRod();
      }
    },
    setWristAngle: (deg) => {
      currentWristAngleDeg = deg;
      renderHandAndRod();
    },
    getLayoutConfig: () => LAYOUT_CONFIG
  };

  const lockViewport = () => {
    if (window.scrollY !== 0) window.scrollTo(0, 0);
  };
  window.addEventListener("load", () => setTimeout(lockViewport, 50));
  window.addEventListener("resize", lockViewport);
  window.addEventListener("orientationchange", () => setTimeout(lockViewport, 120));
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
});
