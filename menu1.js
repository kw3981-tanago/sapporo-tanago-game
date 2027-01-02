(function loadNotoSansJP() {
  const sub = "fonts";
  const dom = "googleapis.com";
  const path = "/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap";
  if (!document.querySelector('link[href*="Noto+Sans+JP"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://" + sub + "." + dom + path;
    document.head.appendChild(link);
  }
})();

window.TanaGoMenuLoader = (() => {
  const TOTAL = 15;
  const MIN_DURATION_MS = 650;
  let done = 0;
  let finished = false;
  let displayPct = 0;
  let rafStarted = false;
  let startTime = 0;

  const getEls = () => ({
    overlay: document.getElementById("loadingOverlay"),
    text: document.getElementById("loadingText"),
    bar: document.getElementById("loadingBar")
  });

  function render(pct) {
    const r = Math.min(100, Math.max(0, Math.round(pct)));
    const { text, bar } = getEls();
    if (text) text.textContent = "LOADING... " + r + "%";
    if (bar) bar.style.transform = "scaleX(" + (r / 100) + ")";
  }

  function finish() {
    if (finished) return;
    finished = true;
    displayPct = 100;
    render(100);
    const { overlay } = getEls();
    if (overlay) {
      setTimeout(() => {
        overlay.classList.add("is-hidden");
        setTimeout(() => { overlay.style.display = "none"; }, 280);
      }, 80);
    }
  }

  function tick(now) {
    if (finished) return;
    if (!startTime) startTime = now;
    const elapsed = now - startTime;
    const timeRatio = Math.min(1, elapsed / MIN_DURATION_MS);
    const taskRatio = Math.min(1, done / TOTAL);
    const target = (done >= TOTAL && timeRatio >= 1)
      ? 100
      : Math.min(taskRatio * 100, timeRatio * 96);
    displayPct += (target - displayPct) * 0.28;
    if (done >= TOTAL && timeRatio >= 1 && displayPct >= 99.0) {
      finish();
      return;
    }
    render(displayPct);
    requestAnimationFrame(tick);
  }

  function start() {
    if (rafStarted) return;
    rafStarted = true;
    requestAnimationFrame(tick);
    setTimeout(finish, 4000);
  }

  return {
    start,
    step() {
      done += 1;
      start();
    },
    waitImgDecode(imgEl, onDone) {
      if (!imgEl) {
        if (onDone) onDone();
        return;
      }
      if (typeof imgEl.decode === "function") {
        imgEl.decode()
          .then(() => { if (onDone) onDone(); })
          .catch(() => { if (onDone) onDone(); });
      } else {
        requestAnimationFrame(() => { if (onDone) onDone(); });
      }
    }
  };
})();

window.TanaGoMenuUtils = {
  _cutoutCache: {},
  _memorySettings: {},

  getResizedSize(origW, origH, maxDim) {
    if (!maxDim || Math.max(origW, origH) <= maxDim) {
      return { w: origW, h: origH };
    }
    const scale = maxDim / Math.max(origW, origH);
    return {
      w: Math.max(1, Math.round(origW * scale)),
      h: Math.max(1, Math.round(origH * scale))
    };
  },

  createTransparentImage(src, threshold, callback, maxDim = 420) {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const { w, h } = this.getResizedSize(img.width, img.height, maxDim);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const falloff = 255 / Math.max(1, 255 - threshold);
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r > threshold && g > threshold && b > threshold) {
          const br = (r + g + b) / 3;
          data[i + 3] = Math.max(0, 255 - (br - threshold) * falloff);
        }
      }
      ctx.putImageData(imgData, 0, 0);
      callback(canvas.toDataURL("image/png"));
    };
    img.onerror = () => callback(src);
    img.src = src;
  },
  createExteriorCutoutImage(src, threshold, callback, maxDim = 420) {
    if (this._cutoutCache[src]) {
      callback(this._cutoutCache[src]);
      return;
    }
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const { w, h } = this.getResizedSize(img.width, img.height, maxDim);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;
      const pushIfWhite = (idx) => {
        if (visited[idx]) return;
        const p = idx * 4;
        if (data[p] > threshold && data[p + 1] > threshold && data[p + 2] > threshold) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };
      for (let x = 0; x < w; x++) {
        pushIfWhite(x);
        pushIfWhite((h - 1) * w + x);
      }
      for (let y = 0; y < h; y++) {
        pushIfWhite(y * w);
        pushIfWhite(y * w + (w - 1));
      }
      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur / w) | 0;
        data[cur * 4 + 3] = 0;
        if (cx > 0) pushIfWhite(cur - 1);
        if (cx + 1 < w) pushIfWhite(cur + 1);
        if (cy > 0) pushIfWhite(cur - w);
        if (cy + 1 < h) pushIfWhite(cur + w);
      }
      ctx.putImageData(imgData, 0, 0);
      const url = canvas.toDataURL("image/png");
      this._cutoutCache[src] = url;
      callback(url);
    };
    img.onerror = () => callback(src);
    img.src = src;
  },

  createButtonWithHoleMask(src, threshold, callback, maxDim = 260) {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const { w, h } = this.getResizedSize(img.width, img.height, maxDim);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const totalPx = w * h;
      const isWhite = new Uint8Array(totalPx);
      for (let i = 0; i < totalPx; i++) {
        const p = i * 4;
        if (data[p] > threshold && data[p + 1] > threshold && data[p + 2] > threshold) {
          isWhite[i] = 1;
        }
      }
      const isExterior = new Uint8Array(totalPx);
      const queue = new Int32Array(totalPx);
      let head = 0;
      let tail = 0;
      const pushIfWhite = (idx) => {
        if (isWhite[idx] && !isExterior[idx]) {
          isExterior[idx] = 1;
          queue[tail++] = idx;
        }
      };
      for (let x = 0; x < w; x++) {
        pushIfWhite(x);
        pushIfWhite((h - 1) * w + x);
      }
      for (let y = 0; y < h; y++) {
        pushIfWhite(y * w);
        pushIfWhite(y * w + (w - 1));
      }
      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur / w) | 0;
        if (cx > 0) pushIfWhite(cur - 1);
        if (cx + 1 < w) pushIfWhite(cur + 1);
        if (cy > 0) pushIfWhite(cur - w);
        if (cy + 1 < h) pushIfWhite(cur + w);
      }
      const dxs = [-1, 1, 0, 0, -1, 1, -1, 1];
      const dys = [0, 0, -1, 1, -1, -1, 1, 1];
      const inDist = new Float32Array(totalPx);
      inDist.fill(1e9);
      const inSrcX = new Int16Array(totalPx);
      const inSrcY = new Int16Array(totalPx);
      const inQ = new Int32Array(totalPx);
      let inHead = 0;
      let inTail = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (!isExterior[idx]) {
            let nearExt = (x === 0 || x === w - 1 || y === 0 || y === h - 1);
            for (let k = 0; k < 8 && !nearExt; k++) {
              const nx = x + dxs[k];
              const ny = y + dys[k];
              if (nx >= 0 && nx < w && ny >= 0 && ny < h && isExterior[ny * w + nx]) {
                nearExt = true;
              }
            }
            if (nearExt) {
              inDist[idx] = 0;
              inSrcX[idx] = x;
              inSrcY[idx] = y;
              inQ[inTail++] = idx;
            }
          }
        }
      }
      let maxInDist = 1;
      while (inHead < inTail) {
        const cur = inQ[inHead++];
        const cx = cur % w;
        const cy = (cur / w) | 0;
        const sx = inSrcX[cur];
        const sy = inSrcY[cur];
        for (let k = 0; k < 8; k++) {
          const nx = cx + dxs[k];
          const ny = cy + dys[k];
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const nIdx = ny * w + nx;
          if (isExterior[nIdx]) continue;
          const nd = Math.hypot(nx - sx, ny - sy);
          if (nd < inDist[nIdx]) {
            inDist[nIdx] = nd;
            if (nd > maxInDist) maxInDist = nd;
            inSrcX[nIdx] = sx;
            inSrcY[nIdx] = sy;
            inQ[inTail++] = nIdx;
          }
        }
      }
      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = w;
      maskCanvas.height = h;
      const mCtx = maskCanvas.getContext("2d");
      const mImgData = mCtx.createImageData(w, h);
      const mData = mImgData.data;
      const edgeRimPx = 1.2;
      const coreSpan = Math.max(4, maxInDist - edgeRimPx);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (isExterior[idx]) continue;
          const p = idx * 4;
          const isHole = isWhite[idx] === 1;
          let nearHole = false;
          if (!isHole) {
            for (let dy = -2; dy <= 2 && !nearHole; dy++) {
              const ny = y + dy;
              if (ny < 0 || ny >= h) continue;
              for (let dx = -2; dx <= 2; dx++) {
                const nx = x + dx;
                if (nx < 0 || nx >= w) continue;
                const nIdx = ny * w + nx;
                if (isWhite[nIdx] && !isExterior[nIdx]) {
                  nearHole = true;
                  break;
                }
              }
            }
          }
          if (isHole) {
            mData[p] = 242;
            mData[p + 1] = 252;
            mData[p + 2] = 255;
            mData[p + 3] = 255;
          } else if (nearHole) {
            mData[p] = 0;
            mData[p + 1] = 95;
            mData[p + 2] = 175;
            mData[p + 3] = 235;
          } else {
            const dIn = inDist[idx];
            if (dIn > edgeRimPx) {
              const t = Math.min(1, (dIn - edgeRimPx) / coreSpan);
              const glow = Math.pow(t, 0.58);
              mData[p] = Math.round(90 * Math.pow(t, 1.4));
              mData[p + 1] = Math.round(135 + 95 * glow);
              mData[p + 2] = 255;
              mData[p + 3] = Math.round(130 + 105 * glow);
            }
          }
        }
      }
      mCtx.putImageData(mImgData, 0, 0);
      const solidPx = 3;
      const maxAuraR = Math.max(22, Math.round(Math.max(w, h) * 0.135));
      const pad = maxAuraR + 4;
      const aw = w + pad * 2;
      const ah = h + pad * 2;
      const aTotal = aw * ah;
      const distGrid = new Float32Array(aTotal);
      distGrid.fill(1e9);
      const srcX = new Int16Array(aTotal);
      const srcY = new Int16Array(aTotal);
      const bfsQ = new Int32Array(aTotal);
      let bHead = 0;
      let bTail = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!isExterior[y * w + x]) {
            const ax = x + pad;
            const ay = y + pad;
            const aIdx = ay * aw + ax;
            distGrid[aIdx] = 0;
            srcX[aIdx] = ax;
            srcY[aIdx] = ay;
            bfsQ[bTail++] = aIdx;
          }
        }
      }
      while (bHead < bTail) {
        const cur = bfsQ[bHead++];
        const cx = cur % aw;
        const cy = (cur / aw) | 0;
        const sx = srcX[cur];
        const sy = srcY[cur];
        for (let k = 0; k < 8; k++) {
          const nx = cx + dxs[k];
          const ny = cy + dys[k];
          if (nx < 0 || nx >= aw || ny < 0 || ny >= ah) continue;
          const nIdx = ny * aw + nx;
          const nd = Math.hypot(nx - sx, ny - sy);
          if (nd <= maxAuraR && nd < distGrid[nIdx]) {
            distGrid[nIdx] = nd;
            srcX[nIdx] = sx;
            srcY[nIdx] = sy;
            bfsQ[bTail++] = nIdx;
          }
        }
      }

      const auraCanvas = document.createElement("canvas");
      auraCanvas.width = aw;
      auraCanvas.height = ah;
      const aCtx = auraCanvas.getContext("2d");
      const aImgData = aCtx.createImageData(aw, ah);
      const aData = aImgData.data;
      const gradSpan = Math.max(1, maxAuraR - solidPx);
      for (let i = 0; i < aTotal; i++) {
        const d = distGrid[i];
        if (d > 0 && d <= maxAuraR) {
          const ratio = Math.max(0, 1 - (d - solidPx) / gradSpan);
          const alpha = d <= solidPx
            ? 255
            : Math.round(240 * Math.pow(ratio, 1.45));
          const p = i * 4;
          aData[p] = 0;
          aData[p + 1] = 168;
          aData[p + 2] = 255;
          aData[p + 3] = alpha;
        }
      }
      aCtx.putImageData(aImgData, 0, 0);

      const falloff = 255 / Math.max(1, 255 - threshold);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > threshold && data[i + 1] > threshold && data[i + 2] > threshold) {
          const br = (data[i] + data[i + 1] + data[i + 2]) / 3;
          data[i + 3] = Math.max(0, 255 - (br - threshold) * falloff);
        }
      }
      ctx.putImageData(imgData, 0, 0);
      callback(
        canvas.toDataURL("image/png"),
        maskCanvas.toDataURL("image/png"),
        {
          url: auraCanvas.toDataURL("image/png"),
          padRatioX: pad / w,
          padRatioY: pad / h
        }
      );
    };
    img.onerror = () => callback(src, "", null);
    img.src = src;
  },

  resetSettings() {
    this._memorySettings = {};
    try { localStorage.removeItem("tanago_settings"); } catch (e) {}
    try { sessionStorage.removeItem("tanago_settings"); } catch (e) {}
  },

  restoreTackleChangeSettings() {
    let saved = {};
    try {
      const raw = sessionStorage.getItem("tanago_settings");
      if (raw) saved = JSON.parse(raw) || {};
    } catch (e) {}
    this._memorySettings = {
      gender: saved.gender || "male",
      costume: saved.costume || "kinari_tee"
    };
    try {
      sessionStorage.setItem("tanago_settings", JSON.stringify(this._memorySettings));
    } catch (e) {}
  },

  getSettings() {
    return Object.assign({}, this._memorySettings);
  },

  saveSetting(key, value) {
    this._memorySettings[key] = value;
    try {
      sessionStorage.setItem("tanago_settings", JSON.stringify(this._memorySettings));
    } catch (e) {}
    return this.getSettings();
  },

  isAllRequiredSettingsComplete() {
    const s = this._memorySettings;
    return Boolean(s && s.gender && s.costume && s.rod && s.rig && s.hook);
  }
};

document.addEventListener("DOMContentLoaded", () => {
  const isTackleChangeMode = (() => {
    try {
      const q = new URLSearchParams(window.location.search).get("mode") === "tackle";
      const s = sessionStorage.getItem("tanago_change_tackle") === "1";
      return q || s;
    } catch (e) {
      return false;
    }
  })();

  if (isTackleChangeMode) {
    window.TanaGoMenuUtils.restoreTackleChangeSettings();
  } else {
    window.TanaGoMenuUtils.resetSettings();
  }
  window.TanaGoMenuLoader.start();

  const menuBgImg = document.getElementById("menuBgImg");
  if (!menuBgImg || menuBgImg.complete) {
    window.TanaGoMenuLoader.waitImgDecode(menuBgImg, () => window.TanaGoMenuLoader.step());
  } else {
    menuBgImg.onload = () => window.TanaGoMenuLoader.waitImgDecode(menuBgImg, () => window.TanaGoMenuLoader.step());
    menuBgImg.onerror = () => window.TanaGoMenuLoader.step();
  }

  const viewport = document.getElementById("carouselViewport");
  const ring = document.getElementById("carouselRing");
  const stageEl = document.querySelector(".stage");
  const backHit = document.getElementById("backTitleHit");
  const backVisual = document.getElementById("backTitleVisual");
  const goFishingHit = document.getElementById("goFishingHit");
  const goFishingVisual = document.getElementById("goFishingVisual");
  const goFishingImg = document.getElementById("goFishingImg");
  const goFishingMask = document.getElementById("goFishingMask");
  const menuDetailOverlay = document.getElementById("menuDetailOverlay");
  const menuDetailTitle = document.getElementById("menuDetailTitle");
  const menuDetailBody = document.getElementById("menuDetailBody");
  const menuDetailX = document.getElementById("menuDetailX");
  const menuDetailClose = document.getElementById("menuDetailClose");
  const settingAlertOverlay = document.getElementById("settingAlertOverlay");
  const settingAlertClose = document.getElementById("settingAlertClose");
  const tsunukeroImg = document.getElementById("tsunukeroImg");
  const land10Img = document.getElementById("land10Img");

  const escapeHtml = (str) => String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "'");

  const syncGoFishingReadyState = () => {
    const isComplete = window.TanaGoMenuUtils.isAllRequiredSettingsComplete();
    if (goFishingVisual) goFishingVisual.classList.toggle("is-all-set", isComplete);
  };

  const navigateNextFromMenu = () => {
    if (isTackleChangeMode) {
      try { sessionStorage.removeItem("tanago_change_tackle"); } catch (e) {}
      window.location.href = "08game.html?v=20270102a";
      return;
    }
    window.dispatchEvent(new CustomEvent("tanago:openSpotSelect"));
    window.location.href = "09spot.html";
  };

  const menuItemsData = [
    { key: "rules", label: "Rules【ゲームルール】", icon: "okite.jpg" },
    { key: "about", label: "About Tanago【タナゴ釣りとは】", icon: "tanago01.jpg" },
    { key: "gender", label: "Gender【性別】", icon: "human.jpg" },
    { key: "costume", label: "Costume【風貌】", icon: "koromo01.jpg" },
    { key: "rod", label: "Rod【竿】", icon: "sao.jpg" },
    { key: "rig", label: "Rig Style【仕掛け】", icon: "shikake.jpg" },
    { key: "hook", label: "Hook【釣針】", icon: "hari.jpg" },
    { key: "ranking", label: "Ranking", icon: "jun.jpg" }
  ];

  const WIZARD_KEYS = isTackleChangeMode
    ? ["rod", "rig", "hook"]
    : ["gender", "costume", "rod", "rig", "hook"];
  let wizardTimer = null;

  const EQUIP_CATALOG = {
    gender: [
      { id: "male", name: "男性", desc: "札幌の水辺へ挑むタナゴ釣り師。", img: "09men.jpg", cutout: true, locked: false },
      { id: "female", name: "女性", desc: "近日追加予定", img: "09women.jpg", cutout: true, locked: true }
    ],
    costume: [
      { id: "kinari_tee", name: "生成Tシャツ", desc: "鱮GO!ロゴ入りキャップ＆生成Tシャツの基本装備。", img: "09cos.jpg", cutout: true, locked: false }
    ],
    rod: [
      { id: "susuki_rod", name: "すすき竿", desc: "繊細なアタリを捉える和竿調のべ竿（0.9m）。", img: "090susuki-r.jpg", cutout: false, locked: false }
    ],
    rig: [
      { id: "ren_shimo", name: "連動シモリ仕掛け", desc: "親ウキと連動シモリで微細なアタリを伝えるタナゴ仕掛け。", img: "090renshimo.jpg", cutout: false, locked: false }
    ],
    hook: [
      { id: "shinhan", name: "新半月", desc: "極小タナゴの口に吸い込まれる専用細軸鈎。", img: "090shinhan.jpg", cutout: false, locked: false }
    ]
  };

  const itemCount = menuItemsData.length;
  const stepAngle = 360 / itemCount;
  let currentAngle = 0;
  let targetAngle = 0;
  let isDragging = false;
  let startCoord = 0;
  let startAngle = 0;
  let movedDistance = 0;

  function rotateCarouselToKey(key) {
    const idx = menuItemsData.findIndex((it) => it.key === key);
    if (idx < 0) return;
    const currentIndex = Math.round(-targetAngle / stepAngle);
    let diff = idx - (((currentIndex % itemCount) + itemCount) % itemCount);
    if (diff > itemCount / 2) diff -= itemCount;
    if (diff < -itemCount / 2) diff += itemCount;
    targetAngle -= diff * stepAngle;
  }

  function updateWizardBackButton(activeKey) {
    if (!menuDetailClose || !menuDetailClose.parentElement) return;
    const footer = menuDetailClose.parentElement;
    let backBtn = document.getElementById("menuDetailBack");
    if (!backBtn) {
      backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.id = "menuDetailBack";
      backBtn.className = "menu-detail-back";
      backBtn.textContent = "◀ 戻る";
      footer.insertBefore(backBtn, menuDetailClose);
    }
    const wIdx = WIZARD_KEYS.indexOf(activeKey);
    if (wIdx > 0) {
      backBtn.style.display = "inline-block";
      backBtn.onclick = () => {
        if (wizardTimer) { clearTimeout(wizardTimer); wizardTimer = null; }
        const prevKey = WIZARD_KEYS[wIdx - 1];
        const prevData = menuItemsData.find((it) => it.key === prevKey);
        if (prevData) {
          rotateCarouselToKey(prevKey);
          openDetailModal(prevData);
        }
      };
    } else {
      backBtn.style.display = "none";
      backBtn.onclick = null;
    }
  }

  if (tsunukeroImg) {
    window.TanaGoMenuUtils.createTransparentImage("tsunukero2.jpg", 225, (url) => {
      tsunukeroImg.src = url;
      window.TanaGoMenuLoader.waitImgDecode(tsunukeroImg, () => {
        tsunukeroImg.classList.add("is-ready");
        window.TanaGoMenuLoader.step();
      });
    }, 520);
  } else {
    window.TanaGoMenuLoader.step();
  }

  if (land10Img) {
    window.TanaGoMenuUtils.createTransparentImage("land10q.jpg", 220, (url) => {
      land10Img.src = url;
      window.TanaGoMenuLoader.waitImgDecode(land10Img, () => {
        land10Img.classList.add("is-ready");
        window.TanaGoMenuLoader.step();
      });
    }, 380);
  } else {
    window.TanaGoMenuLoader.step();
  }

  if (goFishingImg && goFishingVisual) {
    window.TanaGoMenuUtils.createButtonWithHoleMask("gofishing02.jpg", 220, (btnUrl, maskUrl, auraInfo) => {
      goFishingImg.src = btnUrl;
      if (goFishingMask && maskUrl) goFishingMask.src = maskUrl;
      let auraEl = document.getElementById("goFishingAura");
      if (!auraEl && auraInfo && auraInfo.url) {
        auraEl = document.createElement("img");
        auraEl.id = "goFishingAura";
        auraEl.className = "go-fishing-aura";
        auraEl.alt = "";
        auraEl.src = auraInfo.url;
        auraEl.style.width = ((1 + auraInfo.padRatioX * 2) * 100).toFixed(3) + "%";
        auraEl.style.left = (-auraInfo.padRatioX * 100).toFixed(3) + "%";
        auraEl.style.top = (-auraInfo.padRatioY * 100).toFixed(3) + "%";
        goFishingVisual.insertBefore(auraEl, goFishingVisual.firstChild);
      }
      syncGoFishingReadyState();
      window.TanaGoMenuLoader.waitImgDecode(goFishingImg, () => {
        goFishingVisual.classList.add("is-ready");
        window.TanaGoMenuLoader.step();
      });
    }, 260);
  } else {
    window.TanaGoMenuLoader.step();
  }

  function bindPressEffect(hitEl, visualEl) {
    if (!hitEl || !visualEl) return;
    const setPressed = (p) => visualEl.classList.toggle("is-pressed", p);
    hitEl.addEventListener("touchstart", () => setPressed(true), { passive: true });
    hitEl.addEventListener("touchend", () => setPressed(false));
    hitEl.addEventListener("touchcancel", () => setPressed(false));
    hitEl.addEventListener("mousedown", () => setPressed(true));
    window.addEventListener("mouseup", () => setPressed(false));
  }
  bindPressEffect(backHit, backVisual);
  bindPressEffect(goFishingHit, goFishingVisual);

  function renderEquipSelector(categoryKey) {
    const list = EQUIP_CATALOG[categoryKey] || [];
    const settings = window.TanaGoMenuUtils.getSettings();
    const selectedId = settings[categoryKey] || "";
    const selectedItem = list.find((it) => it.id === selectedId);
    const wIdx = WIZARD_KEYS.indexOf(categoryKey);
    const statusText = selectedItem
      ? "現在の選択：【 " + selectedItem.name + " 】（タップで次へ）"
      : "未選択です。カードをタップして選択してください。";

    menuDetailBody.innerHTML =
      '<p class="equip-status-note" id="equipStatusNote">' + statusText + "</p>" +
      '<div class="equip-scroll-row" id="equipScrollRow"></div>';

    const row = document.getElementById("equipScrollRow");
    list.forEach((item) => {
      const card = document.createElement("div");
      card.className = "equip-card" +
        (item.id === selectedId ? " is-selected" : "") +
        (item.locked ? " is-locked" : "");
      const badge = document.createElement("span");
      badge.className = "equip-badge";
      badge.textContent = item.locked ? "Coming soon" : (item.id === selectedId ? "選択中" : "選択可");
      card.appendChild(badge);

      const thumbWrap = document.createElement("div");
      thumbWrap.className = "equip-thumb-wrap" + (item.cutout ? "" : " is-rect-frame");
      const imgEl = document.createElement("img");
      imgEl.className = "equip-thumb";
      imgEl.alt = item.name;
      if (item.cutout) {
        window.TanaGoMenuUtils.createExteriorCutoutImage(item.img, 236, (url) => { imgEl.src = url; }, 380);
      } else {
        imgEl.src = item.img;
      }
      thumbWrap.appendChild(imgEl);
      card.appendChild(thumbWrap);

      const nameEl = document.createElement("div");
      nameEl.className = "equip-name";
      nameEl.textContent = item.name;
      card.appendChild(nameEl);

      const descEl = document.createElement("div");
      descEl.className = "equip-desc";
      descEl.textContent = item.desc;
      card.appendChild(descEl);

      if (!item.locked) {
        card.addEventListener("click", () => {
          if (wizardTimer) { clearTimeout(wizardTimer); wizardTimer = null; }
          window.TanaGoMenuUtils.saveSetting(categoryKey, item.id);
          syncGoFishingReadyState();
          renderEquipSelector(categoryKey);
          wizardTimer = setTimeout(() => {
            wizardTimer = null;
            if (!menuDetailOverlay || !menuDetailOverlay.classList.contains("is-open")) return;
            if (wIdx >= 0 && wIdx < WIZARD_KEYS.length - 1) {
              const nextKey = WIZARD_KEYS[wIdx + 1];
              const nextData = menuItemsData.find((it) => it.key === nextKey);
              if (nextData) {
                rotateCarouselToKey(nextKey);
                openDetailModal(nextData);
              }
            } else if (wIdx === WIZARD_KEYS.length - 1) {
              closeDetailModal();
              if (isTackleChangeMode) {
                navigateNextFromMenu();
              }
            }
          }, 350);
        });
      }
      row.appendChild(card);
    });
  }
  function renderRankingView() {
    let savedName = "";
    let myBest = 0;
    try {
      savedName = localStorage.getItem("tanago_handle_name") || "";
      myBest = Number(localStorage.getItem("tanago_best_sec") || 0);
    } catch (e) {}

    const dummyRanks = [
      { name: "札幌のタナゴ師", sec: 185, isMe: false },
      { name: "茨戸マスター", sec: 230, isMe: false },
      { name: "和竿職人K", sec: 295, isMe: false },
      { name: "ホソ釣り少年", sec: 360, isMe: false }
    ];
    if (savedName || myBest > 0) {
      dummyRanks.push({
        name: savedName || "名無しの釣り人",
        sec: myBest > 0 ? myBest : 999999,
        isMe: true
      });
    }
    dummyRanks.sort((a, b) => a.sec - b.sec);

    const fmtSec = (s) => {
      if (s >= 999999) return "未達成（記録なし）";
      return String(Math.floor(s / 60)).padStart(2, "0") + "分" + String(s % 60).padStart(2, "0") + "秒";
    };
    const rowsHtml = dummyRanks.map((r, idx) =>
      '<div class="rank-row' + (r.isMe ? " is-me" : "") + '"><span>' +
      (idx + 1) + "位　" + escapeHtml(r.name) +
      "</span><span>つ抜け達成：" + fmtSec(r.sec) + "</span></div>"
    ).join("");

    const safeSaved = escapeHtml(savedName);
    menuDetailBody.innerHTML =
      '<div class="rank-reg-box">' +
      '<input type="text" id="handleNameInput" class="rank-input" maxlength="12" autocomplete="off" placeholder="ハンドルネーム（最大12文字）" value="' + safeSaved + '">' +
      '<button type="button" id="handleNameSaveBtn" class="rank-save-btn">登録・更新</button>' +
      '<p class="rank-msg" id="handleNameMsg">' +
      (savedName ? "現在の登録名：【 " + safeSaved + " 】" : "※ハンドルネームを登録するとランキングに反映されます。") +
      "</p></div>" +
      '<div class="rank-list">' + rowsHtml + "</div>";

    const inputEl = document.getElementById("handleNameInput");
    const saveBtn = document.getElementById("handleNameSaveBtn");
    const msgEl = document.getElementById("handleNameMsg");

    const doSave = () => {
      if (!inputEl) return;
      const val = inputEl.value.trim();
      if (!val) {
        if (msgEl) msgEl.textContent = "※1文字以上入力してください。";
        return;
      }
      inputEl.blur();
      try {
        localStorage.setItem("tanago_handle_name", val);
        renderRankingView();
      } catch (e) {
        if (msgEl) msgEl.textContent = "※保存に失敗しました（ブラウザ設定を確認してください）。";
      }
    };

    if (saveBtn && inputEl) {
      ["touchstart", "mousedown", "click"].forEach((ev) => {
        inputEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
      });
      saveBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        doSave();
      });
      inputEl.addEventListener("keydown", (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === "Enter") {
          e.preventDefault();
          doSave();
        }
      });
    }
  }

  const openDetailModal = (itemData) => {
    if (!menuDetailOverlay || !menuDetailTitle || !menuDetailBody) return;
    if (wizardTimer) { clearTimeout(wizardTimer); wizardTimer = null; }
    menuDetailTitle.textContent = itemData.label;
    updateWizardBackButton(itemData.key);
    if (itemData.key === "rules") {
      menuDetailBody.innerHTML =
        '<div class="rule-block"><p class="rule-heading">・ランキングモード</p>' +
        '<p class="rule-text">各釣場で「つ抜け(10匹釣り)」をどれだけ早く釣れるかを競う、時間との勝負！ゲーム内の時間進行は10倍速だからタイムアップにならないように気をつけよう！【最長3時間(リアル時間にして18分)】</p></div>' +
        '<div class="rule-block"><p class="rule-heading">・無限釣りモード</p>' +
        '<p class="rule-text">お好みの釣場で徹底的に釣果を上げよう！<br>こちらは通常の時間の流れだからのんびり楽しもう！</p></div>';
    } else if (itemData.key === "about") {
      menuDetailBody.innerHTML =
        '<div class="rule-block"><p class="rule-text" style="padding-left:0;">江戸時代、大名や侍が精神を研ぎ澄ます修養として親しんだ日本古来のタナゴ釣り。極小の淡水魚を繊細な和竿とウキで狙う、静寂の「水辺の禅」ともいえる伝統文化です。</p></div>' +
        '<div class="rule-block"><p class="rule-text" style="padding-left:0;">現在、札幌周辺では移入種のタイリクバラタナゴが釣りの対象として親しまれています。繁殖期のオスがまとう宝石のような婚姻色と、微かなアタリに集中するひとときは、マナーや生態への配慮とともに、現代の訪日客にも深い日本の美意識を伝えてくれます。</p></div>';
    } else if (EQUIP_CATALOG[itemData.key]) {
      renderEquipSelector(itemData.key);
    } else if (itemData.key === "ranking") {
      renderRankingView();
    }
    menuDetailBody.scrollTop = 0;
    menuDetailOverlay.classList.add("is-open");
    menuDetailOverlay.setAttribute("aria-hidden", "false");
  };

  const closeDetailModal = () => {
    if (wizardTimer) { clearTimeout(wizardTimer); wizardTimer = null; }
    if (!menuDetailOverlay) return;
    menuDetailOverlay.classList.remove("is-open");
    menuDetailOverlay.setAttribute("aria-hidden", "true");
  };

  if (menuDetailX) menuDetailX.addEventListener("click", closeDetailModal);
  if (menuDetailClose) menuDetailClose.addEventListener("click", closeDetailModal);
  if (menuDetailOverlay) {
    menuDetailOverlay.addEventListener("click", (e) => {
      if (e.target === menuDetailOverlay) closeDetailModal();
    });
  }

  const openAlert = () => {
    if (settingAlertOverlay) {
      settingAlertOverlay.classList.add("is-open");
      settingAlertOverlay.setAttribute("aria-hidden", "false");
    }
  };
  const closeAlert = () => {
    if (settingAlertOverlay) {
      settingAlertOverlay.classList.remove("is-open");
      settingAlertOverlay.setAttribute("aria-hidden", "true");
    }
  };
  if (goFishingHit) {
    goFishingHit.addEventListener("click", () => {
      if (!window.TanaGoMenuUtils.isAllRequiredSettingsComplete()) { openAlert(); return; }
      navigateNextFromMenu();
    });
  }
  if (settingAlertClose) settingAlertClose.addEventListener("click", closeAlert);
  if (settingAlertOverlay) {
    settingAlertOverlay.addEventListener("click", (e) => {
      if (e.target === settingAlertOverlay) closeAlert();
    });
  }

  let cachedStageWidth = stageEl ? stageEl.clientWidth : window.innerWidth;
  let lastRenderedAngle = NaN;
  const lockViewport = () => {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (window.scrollY !== 0) window.scrollTo(0, 0);
    cachedStageWidth = stageEl ? stageEl.clientWidth : window.innerWidth;
    lastRenderedAngle = NaN;
  };
  window.addEventListener("load", () => setTimeout(lockViewport, 50));
  window.addEventListener("resize", lockViewport);
  window.addEventListener("orientationchange", () => setTimeout(lockViewport, 120));
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
  function isUiHitTarget(e) {
    return (backHit && (e.target === backHit || backHit.contains(e.target))) ||
           (goFishingHit && (e.target === goFishingHit || goFishingHit.contains(e.target))) ||
           (menuDetailOverlay && menuDetailOverlay.classList.contains("is-open")) ||
           (settingAlertOverlay && settingAlertOverlay.classList.contains("is-open"));
  }

  function getPointerAxis(e) {
    const touchList = e.touches;
    const pt = (touchList && touchList.length > 0) ? touchList.item(0) : e;
    return window.matchMedia("(orientation: portrait)").matches ? pt.clientY : pt.clientX;
  }

  function initCarousel(frameDataUrl, iconDataUrls) {
    const items = new Array(itemCount);
    const decodeTargets = new Array(itemCount * 2);
    for (let i = 0; i < itemCount; i++) {
      const item = document.createElement("div");
      item.className = "carousel-item";
      item.dataset.index = i;
      const frameImg = document.createElement("img");
      frameImg.src = frameDataUrl;
      frameImg.alt = "";
      frameImg.className = "o-frame";
      item.appendChild(frameImg);
      decodeTargets[i * 2] = frameImg;
      const iconImg = document.createElement("img");
      iconImg.src = iconDataUrls[i];
      iconImg.alt = menuItemsData[i].label;
      iconImg.className = "menu-icon";
      item.appendChild(iconImg);
      decodeTargets[i * 2 + 1] = iconImg;
      const label = document.createElement("div");
      label.className = "item-label";
      label.textContent = menuItemsData[i].label;
      item.appendChild(label);
      item.addEventListener("click", () => {
        if (movedDistance > 8) return;
        const currentIndex = Math.round(-targetAngle / stepAngle);
        let diff = i - (((currentIndex % itemCount) + itemCount) % itemCount);
        if (diff > itemCount / 2) diff -= itemCount;
        if (diff < -itemCount / 2) diff += itemCount;
        if (diff === 0) { openDetailModal(menuItemsData[i]); return; }
        targetAngle -= diff * stepAngle;
      });
      ring.appendChild(item);
      items[i] = item;
    }

    function updateLayout(force) {
      if (!force && Math.abs(currentAngle - lastRenderedAngle) < 0.01) return;
      lastRenderedAngle = currentAngle;
      const radius = cachedStageWidth * 0.56;
      viewport.style.perspective = `\${cachedStageWidth * 1.38}px`;
      ring.style.transform = `translateZ(-radiuspx) rotateY({currentAngle}deg)`;
      for (let i = 0; i < itemCount; i++) {
        const angle = i * stepAngle;
        const cosVal = Math.cos(((angle + currentAngle) * Math.PI) / 180);
        const item = items[i];
        item.style.transform = `rotateY(angledeg) translateZ({radius}px)`;
        item.classList.toggle("is-active", cosVal > 0.85);
        item.classList.toggle("is-side", cosVal <= 0.85 && cosVal > -0.2);
        item.classList.toggle("is-back", cosVal <= -0.2);
      }
    }

    function animate() {
      currentAngle += (targetAngle - currentAngle) * 0.14;
      updateLayout(false);
      requestAnimationFrame(animate);
    }

    const onStart = (e) => {
      if (!isUiHitTarget(e)) {
        isDragging = true;
        movedDistance = 0;
        startCoord = getPointerAxis(e);
        startAngle = currentAngle;
      }
    };
    const onMove = (e) => {
      if (!isDragging) return;
      if (e.cancelable) e.preventDefault();
      const d = getPointerAxis(e) - startCoord;
      movedDistance = Math.abs(d);
      currentAngle = startAngle + d * 0.35;
      targetAngle = currentAngle;
    };
    const onEnd = () => {
      if (!isDragging) return;
      isDragging = false;
      targetAngle = Math.round(currentAngle / stepAngle) * stepAngle;
      lockViewport();
    };

    viewport.addEventListener("mousedown", onStart);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onEnd);
    viewport.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);

    updateLayout(true);
    Promise.all(decodeTargets.map((el) => typeof el.decode === "function" ? el.decode().catch(() => {}) : Promise.resolve()))
      .finally(() => window.TanaGoMenuLoader.step());
    animate();
  }

  let loadedCount = 0;
  const totalToLoad = itemCount + 1;
  let frameUrl = "image_f20a7730.jpg";
  const iconUrls = new Array(itemCount);
  const checkAllLoaded = () => {
    loadedCount += 1;
    window.TanaGoMenuLoader.step();
    if (loadedCount >= totalToLoad) initCarousel(frameUrl, iconUrls);
  };

  window.TanaGoMenuUtils.createTransparentImage("image_f20a7730.jpg", 220, (url) => {
    frameUrl = url;
    checkAllLoaded();
  }, 420);

  menuItemsData.forEach((item, idx) => {
    window.TanaGoMenuUtils.createTransparentImage(item.icon, 225, (url) => {
      iconUrls[idx] = url;
      checkAllLoaded();
    }, 240);
  });
});
