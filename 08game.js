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
  // レイアウト・支点パラメータ（画面上の＋マーカー描画は削除済み・コメントのみ保持）
  // =========================================================
  const LAYOUT_CONFIG = {
    // 風景（01barato.jpg）：左カットしつつ上側へ少し引き上げ、水際エリアを広く確保
    bgScale: 1.15,
    bgOffsetX: -11.0,
    bgOffsetY: -10.5,

    // 人物（00basemen.jpg）：水際配置・右手首支点比率
    angler: {
      src: "00basemen.jpg",
      leftPct: 16.5,
      bottomPct: 7.2,
      heightPct: 44.8,
      // [支点マーキング] 人物側の右手首接合比率
      wristRatioX: 0.835,
      wristRatioY: 0.435
    },

    // 手首＋竿（00hand.jpg）：自動トリミング後のサイズ・支点比率
    handRod: {
      src: "00hand.jpg",
      // 参考画像準拠の等身大スケール（36.5% -> 23.5%へ縮小）
      widthPct: 23.5,
      // [支点マーキング] トリミング後画像内の手首回転支点比率
      pivotRatioX: 0.032,
      pivotRatioY: 0.285,
      // 初期構え角度（度）
      baseAngleDeg: 0
    }
  };

  const bgImage = document.getElementById("bgImage");
  const anglerCanvas = document.getElementById("anglerCanvas");
  const handRodCanvas = document.getElementById("handRodCanvas");
  const hudTimerText = document.getElementById("hudTimerText");
  const hudCountText = document.getElementById("hudCountText");

  const gameBackBtn = document.getElementById("gameBackBtn");
  const notFoundOverlay = document.getElementById("notFoundOverlay");
  const notFoundBackBtn = document.getElementById("notFoundBackBtn");
  const changeTackleBtn = document.getElementById("changeTackleBtn");

  const baitBtn = document.getElementById("baitBtn");
  const temptBtn = document.getElementById("temptBtn");
  const hookBtn = document.getElementById("hookBtn");
  const zoomRigBtn = document.getElementById("zoomRigBtn");

  const roundSubWindow = document.getElementById("roundSubWindow");

  let isNavigating = false;
  let activeSubWindow = null; // "zoom" | "bait" | null

  // アクション角度管理（負の値が上方向へのしゃくり）
  let actionOffsetDeg = 0;
  let actionAnimId = null;

  function goBackToSpot() {
    if (isNavigating) return;
    isNavigating = true;
    try {
      sessionStorage.removeItem("tanago_elapsed");
      sessionStorage.removeItem("tanago_count");
      sessionStorage.removeItem("tanago_change_tackle");
    } catch (e) {}
    window.location.href = "09spot.html";
  }

  if (gameBackBtn) gameBackBtn.addEventListener("click", goBackToSpot);
  if (notFoundBackBtn) notFoundBackBtn.addEventListener("click", goBackToSpot);

  // sessionStorage 読み込み（釣場・モード・復帰時の経過時間＆釣果）
  let pointType = "pool";
  let gameMode = "infinite";
  let elapsedSec = 0;
  let tanagoCount = 0;
  try {
    const savedType = sessionStorage.getItem("tanago_point_type");
    const savedMode = sessionStorage.getItem("tanago_mode");
    const savedElapsed = parseInt(sessionStorage.getItem("tanago_elapsed") || "0", 10);
    const savedCount = parseInt(sessionStorage.getItem("tanago_count") || "0", 10);
    if (savedType) pointType = savedType;
    if (savedMode) gameMode = savedMode;
    if (!Number.isNaN(savedElapsed)) elapsedSec = savedElapsed;
    if (!Number.isNaN(savedCount)) tanagoCount = savedCount;
  } catch (e) {}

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
  // 2. 白背景完全透過（閉じた内側白領域＋フリンジ除去）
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
        const alphaRatio = Math.max(0, Math.min(1, (236 - minC) / 21));
        data[p + 3] = Math.round(255 * alphaRatio);
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (!autoTrim) {
      return { cvs, w, h };
    }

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
    // [支点マーキング] 人物右手首と手首パーツの回転接合座標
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
  anglerImg.src = LAYOUT_CONFIG.angler.src + "?v=20270101d";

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
  handImg.src = LAYOUT_CONFIG.handRod.src + "?v=20270101d";

  // =========================================================
  // 3. 手首回転アクション（誘い：上へ3度 / アワセ：上へ45度 → 自然に復帰）
  // =========================================================
  function triggerWristAction(peakUpDeg, upMs, holdMs, downMs) {
    if (actionAnimId) {
      cancelAnimationFrame(actionAnimId);
      actionAnimId = null;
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

  // 「誘い」ボタン（手首支点から上側へ3度 → 自然復帰）
  if (temptBtn) {
    temptBtn.addEventListener("click", () => {
      triggerWristAction(3, 110, 70, 180);
    });
  }

  // 「アワセ」ボタン（手首支点から上側へ45度 → 自然復帰）
  if (hookBtn) {
    hookBtn.addEventListener("click", () => {
      triggerWristAction(45, 95, 160, 280);
    });
  }

  // =========================================================
  // 4. 白空白の丸版サブ画面切替（ウキ拡大 / エサ付け 排他制御）
  // =========================================================
  function toggleRoundSubWindow(mode) {
    if (!roundSubWindow) return;
    if (activeSubWindow === mode) {
      activeSubWindow = null;
      roundSubWindow.classList.remove("is-open");
      roundSubWindow.setAttribute("aria-hidden", "true");
    } else {
      activeSubWindow = mode;
      roundSubWindow.classList.add("is-open");
      roundSubWindow.setAttribute("aria-hidden", "false");
    }
    if (zoomRigBtn) zoomRigBtn.classList.toggle("is-active", activeSubWindow === "zoom");
    if (baitBtn) baitBtn.classList.toggle("is-active", activeSubWindow === "bait");
  }

  if (zoomRigBtn) {
    zoomRigBtn.addEventListener("click", () => toggleRoundSubWindow("zoom"));
  }
  if (baitBtn) {
    baitBtn.addEventListener("click", () => toggleRoundSubWindow("bait"));
  }

  // =========================================================
  // 5. 「サオ･仕掛け他を変更」→ メニュー画面の竿→仕掛け→鈎へ遷移
  // =========================================================
  if (changeTackleBtn) {
    changeTackleBtn.addEventListener("click", () => {
      if (isNavigating) return;
      isNavigating = true;
      try {
        sessionStorage.setItem("tanago_change_tackle", "1");
        sessionStorage.setItem("tanago_elapsed", String(elapsedSec));
        sessionStorage.setItem("tanago_count", String(tanagoCount));
      } catch (e) {}
      window.location.href = "menu.html";
    });
  }

  // =========================================================
  // 6. 左上黒ベタHUD（タイマー＆タナゴカウンター）
  // =========================================================
  function renderHudStatus() {
    if (hudTimerText) {
      let showSec = elapsedSec;
      let prefix = "TIME";
      if (gameMode === "ranking") {
        // ランキングモード：3時間（10倍速＝リアル18分＝1080秒）カウントダウン
        showSec = Math.max(0, 1080 - elapsedSec);
        prefix = "LEFT";
      }
      const mm = String(Math.floor(showSec / 60)).padStart(2, "0");
      const ss = String(showSec % 60).padStart(2, "0");
      hudTimerText.textContent = prefix + " " + mm + ":" + ss;
    }
    if (hudCountText) {
      hudCountText.textContent = "タナゴ " + String(tanagoCount).padStart(2, "0") + "匹";
    }
  }

  renderHudStatus();
  const hudTimerId = setInterval(() => {
    elapsedSec += 1;
    try {
      sessionStorage.setItem("tanago_elapsed", String(elapsedSec));
    } catch (e) {}
    renderHudStatus();
  }, 1000);

  window.addEventListener("beforeunload", () => clearInterval(hudTimerId));

  const lockViewport = () => {
    if (window.scrollY !== 0) window.scrollTo(0, 0);
  };
  window.addEventListener("load", () => setTimeout(lockViewport, 50));
  window.addEventListener("resize", lockViewport);
  window.addEventListener("orientationchange", () => setTimeout(lockViewport, 120));
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
});
