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
  // レイアウト・支点調整用パラメータ
  // =========================================================
  const LAYOUT_CONFIG = {
    // 支点デバッグマーカー表示（確認用）
    showPivotMarker: true,

    // 風景（01barato.jpg）：左カットしつつ上側へ少し引き上げ、水際エリアを広く確保
    bgScale: 1.15,
    bgOffsetX: -11.0,
    bgOffsetY: -10.5,

    // 人物（00basemen.jpg）：現行の80%縮小（56% -> 44.8%）、ショートブーツ先が少し水に触れる水際位置
    angler: {
      src: "00basemen.jpg",
      leftPct: 16.5,
      bottomPct: 7.2,
      heightPct: 44.8,
      // 参考画像のピンク点に基づく右手首の接続支点比率（画像幅・高さに対する割合）
      wristRatioX: 0.835,
      wristRatioY: 0.435
    },

    // 手首＋竿（00hand.jpg）：自動トリミング後のサイズ・支点比率
    handRod: {
      src: "00hand.jpg",
      // ステージ幅に対するトリミング後画像の横幅比率
      widthPct: 36.5,
      // トリミング後画像内の手首支点比率（参考画像のピンク点準拠）
      pivotRatioX: 0.032,
      pivotRatioY: 0.285,
      // 初期構え角度（度）
      baseAngleDeg: 0
    }
  };

  const bgImage = document.getElementById("bgImage");
  const cameraZoomLayer = document.getElementById("cameraZoomLayer");
  const anglerCanvas = document.getElementById("anglerCanvas");
  const handRodCanvas = document.getElementById("handRodCanvas");
  const debugMarkerCanvas = document.getElementById("debugMarkerCanvas");
  const hudInfoText = document.getElementById("hudInfoText");

  const gameBackBtn = document.getElementById("gameBackBtn");
  const notFoundOverlay = document.getElementById("notFoundOverlay");
  const notFoundBackBtn = document.getElementById("notFoundBackBtn");

  const temptBtn = document.getElementById("temptBtn");
  const hookBtn = document.getElementById("hookBtn");
  const zoomRigBtn = document.getElementById("zoomRigBtn");

  let isNavigating = false;
  let isZoomed = false;

  // アクション角度管理（負の値が上方向へのしゃくり）
  let actionOffsetDeg = 0;
  let actionAnimId = null;

  function goBackToSpot() {
    if (isNavigating) return;
    isNavigating = true;
    window.location.href = "09spot.html";
  }

  if (gameBackBtn) gameBackBtn.addEventListener("click", goBackToSpot);
  if (notFoundBackBtn) notFoundBackBtn.addEventListener("click", goBackToSpot);

  // sessionStorage 読み込み
  let pointType = "pool";
  let gameMode = "infinite";
  try {
    const savedType = sessionStorage.getItem("tanago_point_type");
    const savedMode = sessionStorage.getItem("tanago_mode");
    if (savedType) pointType = savedType;
    if (savedMode) gameMode = savedMode;
  } catch (e) {}

  const modeText = (gameMode === "ranking") ? "ランキングモード" : "無限釣りモード";
  if (hudInfoText) {
    hudInfoText.textContent = "茨戸川：浅いプールポイント｜" + modeText;
  }

  if (pointType !== "pool") {
    if (notFoundOverlay) {
      notFoundOverlay.classList.add("is-open");
      notFoundOverlay.setAttribute("aria-hidden", "false");
    }
    return;
  }

  // 1. 風景トリミング＆上方向オフセット適用
  if (bgImage) {
    const s = LAYOUT_CONFIG.bgScale;
    const ox = LAYOUT_CONFIG.bgOffsetX;
    const oy = LAYOUT_CONFIG.bgOffsetY;
    bgImage.style.transform = `translate(${ox}%, ${oy}%) scale(${s})`;
  }

  // =========================================================
  // 2. 白背景完全透過（外周フラッドフィル＋閉じた内側白領域＋フリンジ除去）
  // =========================================================
  function createCleanSprite(img, targetH, autoTrim) {
    const scale = targetH / Math.max(1, img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(targetH));

    const cvs = document.createElement("canvas");
    cvs.width = w;
    cvs.height = h;
    const ctx = cvs.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const total = w * h;

    // 高輝度かつ無彩色のピクセルを白背景として透過（左腕と体の間の閉じた白抜けも解消）
    // ※Tシャツの生成り色（R>G>B で黄みがある）や肌色は彩度差があるため保護される
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const diff = maxC - minC;

      if (minC >= 236 && diff <= 14) {
        data[p + 3] = 0;
      } else if (minC >= 215 && diff <= 18) {
        // 輪郭アンチエイリアスの白フリンジを半透明フェザー化
        const alphaRatio = Math.max(0, Math.min(1, (236 - minC) / 21));
        data[p + 3] = Math.round(255 * alphaRatio);
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (!autoTrim) {
      return { cvs, w, h };
    }

    // 非透明ピクセルの外接矩形を検出して自動トリミング
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = data[(y * w + x) * 4 + 3];
        if (a > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }

    if (!found || maxX <= minX || maxY <= minY) {
      return { cvs, w, h };
    }

    const pad = 2;
    const tx = Math.max(0, minX - pad);
    const ty = Math.max(0, minY - pad);
    const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
    const th = Math.min(h - ty, maxY - minY + 1 + pad * 2);

    const trimCvs = document.createElement("canvas");
    trimCvs.width = tw;
    trimCvs.height = th;
    const tCtx = trimCvs.getContext("2d");
    tCtx.drawImage(cvs, tx, ty, tw, th, 0, 0, tw, th);

    return { cvs: trimCvs, w: tw, h: th };
  }
  let anglerRenderInfo = null;
  let handRodSprite = null;

  function renderSceneSprites() {
    if (anglerCanvas) {
      anglerCanvas.width = STAGE_W;
      anglerCanvas.height = STAGE_H;
      const aCtx = anglerCanvas.getContext("2d");
      aCtx.clearRect(0, 0, STAGE_W, STAGE_H);
      if (anglerRenderInfo) {
        const { cvs, drawX, drawY, drawW, drawH } = anglerRenderInfo;
        aCtx.drawImage(cvs, drawX, drawY, drawW, drawH);
      }
    }

    if (!anglerRenderInfo) return;
    const pivotX = anglerRenderInfo.pivotX;
    const pivotY = anglerRenderInfo.pivotY;
    const totalDeg = LAYOUT_CONFIG.handRod.baseAngleDeg + actionOffsetDeg;
    const rad = (totalDeg * Math.PI) / 180;

    if (handRodCanvas) {
      handRodCanvas.width = STAGE_W;
      handRodCanvas.height = STAGE_H;
      const hCtx = handRodCanvas.getContext("2d");
      hCtx.clearRect(0, 0, STAGE_W, STAGE_H);

      if (handRodSprite) {
        const { cvs, drawW, drawH } = handRodSprite;
        const localPivotX = drawW * LAYOUT_CONFIG.handRod.pivotRatioX;
        const localPivotY = drawH * LAYOUT_CONFIG.handRod.pivotRatioY;

        hCtx.save();
        hCtx.translate(pivotX, pivotY);
        hCtx.rotate(rad);
        hCtx.drawImage(cvs, -localPivotX, -localPivotY, drawW, drawH);
        hCtx.restore();
      }
    }

    // 支点位置＆現在角度のマーキング描画
    if (debugMarkerCanvas) {
      debugMarkerCanvas.width = STAGE_W;
      debugMarkerCanvas.height = STAGE_H;
      const dCtx = debugMarkerCanvas.getContext("2d");
      dCtx.clearRect(0, 0, STAGE_W, STAGE_H);

      if (LAYOUT_CONFIG.showPivotMarker) {
        dCtx.save();
        dCtx.translate(pivotX, pivotY);

        // 外周白リング＋高視認マゼンタ中心点＋十字線
        dCtx.beginPath();
        dCtx.arc(0, 0, 7, 0, Math.PI * 2);
        dCtx.fillStyle = "rgba(255, 255, 255, 0.85)";
        dCtx.fill();

        dCtx.beginPath();
        dCtx.arc(0, 0, 4.2, 0, Math.PI * 2);
        dCtx.fillStyle = "#ff00cc";
        dCtx.fill();

        dCtx.strokeStyle = "#161412";
        dCtx.lineWidth = 1.2;
        dCtx.beginPath();
        dCtx.moveTo(-11, 0);
        dCtx.lineTo(11, 0);
        dCtx.moveTo(0, -11);
        dCtx.lineTo(0, 11);
        dCtx.stroke();

        dCtx.restore();
      }
    }
  }

  // 人物画像の読み込み・配置計算
  const anglerImg = new Image();
  anglerImg.onload = () => {
    const targetH = (STAGE_H * LAYOUT_CONFIG.angler.heightPct) / 100;
    const sprite = createCleanSprite(anglerImg, targetH, false);
    const drawX = (STAGE_W * LAYOUT_CONFIG.angler.leftPct) / 100;
    const bottomPx = (STAGE_H * LAYOUT_CONFIG.angler.bottomPct) / 100;
    const drawY = STAGE_H - bottomPx - sprite.h;

    const pivotX = drawX + sprite.w * LAYOUT_CONFIG.angler.wristRatioX;
    const pivotY = drawY + sprite.h * LAYOUT_CONFIG.angler.wristRatioY;

    anglerRenderInfo = {
      cvs: sprite.cvs,
      drawX,
      drawY,
      drawW: sprite.w,
      drawH: sprite.h,
      pivotX,
      pivotY
    };
    renderSceneSprites();
  };
  anglerImg.src = LAYOUT_CONFIG.angler.src;

  // 手首＋竿画像の読み込み・自動トリミング・スケール計算
  const handImg = new Image();
  handImg.onload = () => {
    const sprite = createCleanSprite(handImg, STAGE_H, true);
    const drawW = (STAGE_W * LAYOUT_CONFIG.handRod.widthPct) / 100;
    const drawH = drawW * (sprite.h / Math.max(1, sprite.w));
    handRodSprite = {
      cvs: sprite.cvs,
      drawW,
      drawH
    };
    renderSceneSprites();
  };
  handImg.src = LAYOUT_CONFIG.handRod.src;

  // =========================================================
  // 3. 手首回転アクション（誘う：上へ3度 / フッキング：上へ30度）
  // =========================================================
  function triggerWristAction(peakUpDeg, upMs, holdMs, downMs, label) {
    if (actionAnimId) {
      cancelAnimationFrame(actionAnimId);
      actionAnimId = null;
    }
    if (hudInfoText && label) {
      hudInfoText.textContent = "茨戸川：浅いプールポイント｜" + label;
    }

    const targetDeg = -Math.abs(peakUpDeg);
    const startDeg = actionOffsetDeg;
    const t0 = performance.now();

    function step(now) {
      const elapsed = now - t0;
      if (elapsed < upMs) {
        const p = elapsed / upMs;
        const easeOut = 1 - Math.pow(1 - p, 2);
        actionOffsetDeg = startDeg + (targetDeg - startDeg) * easeOut;
        renderSceneSprites();
        actionAnimId = requestAnimationFrame(step);
      } else if (elapsed < upMs + holdMs) {
        actionOffsetDeg = targetDeg;
        renderSceneSprites();
        actionAnimId = requestAnimationFrame(step);
      } else if (elapsed < upMs + holdMs + downMs) {
        const p = (elapsed - upMs - holdMs) / downMs;
        const easeInOut = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        actionOffsetDeg = targetDeg * (1 - easeInOut);
        renderSceneSprites();
        actionAnimId = requestAnimationFrame(step);
      } else {
        actionOffsetDeg = 0;
        renderSceneSprites();
        actionAnimId = null;
      }
    }
    actionAnimId = requestAnimationFrame(step);
  }

  // 「誘う」ボタン（手首支点から上側へ3度）
  if (temptBtn) {
    temptBtn.addEventListener("click", () => {
      triggerWristAction(3, 110, 70, 180, "誘いアクション（上3°）");
    });
  }

  // 「フッキング」ボタン（手首支点から上側へ30度）
  if (hookBtn) {
    hookBtn.addEventListener("click", () => {
      triggerWristAction(30, 95, 180, 260, "フッキングアクション（上30°）");
    });
  }

  // 「仕掛け拡大」ボタン（トグル切替）
  if (zoomRigBtn && cameraZoomLayer) {
    zoomRigBtn.addEventListener("click", () => {
      isZoomed = !isZoomed;
      cameraZoomLayer.classList.toggle("is-zoomed", isZoomed);
      zoomRigBtn.classList.toggle("is-active", isZoomed);
      zoomRigBtn.textContent = isZoomed ? "全体表示" : "仕掛け拡大";
      if (hudInfoText) {
        hudInfoText.textContent = isZoomed
          ? "茨戸川：浅いプールポイント｜仕掛け拡大ビュー"
          : "茨戸川：浅いプールポイント｜" + modeText;
      }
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
