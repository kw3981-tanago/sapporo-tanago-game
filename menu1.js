(function loadNotoSansJP() {
  const host = "https://googleapis.com";
  const path = "/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap";
  if (!document.querySelector('link[href*="Noto+Sans+JP"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://" + host + path;
    document.head.appendChild(link);
  }
})();

window.TanaGoMenuUtils = {
  createTransparentImage(src, threshold, callback, maxDim) {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const limit = maxDim || 480;
      const maxSide = Math.max(img.width, img.height);
      const scale = maxSide > limit ? limit / maxSide : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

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
          const brightness = (r + g + b) / 3;
          data[i + 3] = Math.max(0, 255 - (brightness - threshold) * falloff);
        }
      }
      ctx.putImageData(imgData, 0, 0);
      callback(canvas.toDataURL("image/png"));
    };
    img.onerror = () => callback(src);
    img.src = src;
  },

  createGoFishingAssets(src, threshold, callback) {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      // 軽量化のため幅440pxへ自動縮小して処理
      const maxDim = 440;
      const scale = img.width > maxDim ? maxDim / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const total = w * h;

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;

      const isBright = new Uint8Array(total);
      for (let idx = 0; idx < total; idx++) {
        const p = idx * 4;
        if (data[p] > threshold && data[p + 1] > threshold && data[p + 2] > threshold) {
          isBright[idx] = 1;
        }
      }

      // 1. 外側の白背景をフラッドフィルで特定
      const outerBg = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const pushIfOuter = (x, y) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const idx = y * w + x;
        if (isBright[idx] && !outerBg[idx]) {
          outerBg[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < w; x++) {
        pushIfOuter(x, 0);
        pushIfOuter(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        pushIfOuter(0, y);
        pushIfOuter(w - 1, y);
      }

      while (head < tail) {
        const curr = queue[head++];
        const cx = curr % w;
        const cy = (curr - cx) / w;
        if (cx > 0) pushIfOuter(cx - 1, cy);
        if (cx + 1 < w) pushIfOuter(cx + 1, cy);
        if (cy > 0) pushIfOuter(cx, cy - 1);
        if (cy + 1 < h) pushIfOuter(cx, cy + 1);
      }

      // 2. 本体画像の白透過処理
      const falloff = 255 / Math.max(1, 255 - threshold);
      for (let idx = 0; idx < total; idx++) {
        const p = idx * 4;
        if (isBright[idx]) {
          const brightness = (data[p] + data[p + 1] + data[p + 2]) / 3;
          data[p + 3] = Math.max(0, 255 - (brightness - threshold) * falloff);
        }
      }
      ctx.putImageData(imgData, 0, 0);
      const bodyUrl = canvas.toDataURL("image/png");

      // 3. 魚内部の白抜き文字だけを抽出し、外側ガード付きで2px膨張マスク生成
      const headCutX = Math.floor(w * 0.24);
      const textCore = new Uint8Array(total);
      for (let y = 0; y < h; y++) {
        for (let x = headCutX; x < w; x++) {
          const idx = y * w + x;
          if (isBright[idx] && !outerBg[idx]) {
            textCore[idx] = 1;
          }
        }
      }

      const dilateRadius = 2;
      const dilatedMask = new Uint8Array(total);
      for (let y = 0; y < h; y++) {
        for (let x = headCutX; x < w; x++) {
          if (!textCore[y * w + x]) continue;
          const yMin = Math.max(0, y - dilateRadius);
          const yMax = Math.min(h - 1, y + dilateRadius);
          const xMin = Math.max(headCutX, x - dilateRadius);
          const xMax = Math.min(w - 1, x + dilateRadius);
          for (let ny = yMin; ny <= yMax; ny++) {
            for (let nx = xMin; nx <= xMax; nx++) {
              const nIdx = ny * w + nx;
              if (!outerBg[nIdx]) {
                dilatedMask[nIdx] = 1;
              }
            }
          }
        }
      }

      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = w;
      maskCanvas.height = h;
      const maskCtx = maskCanvas.getContext("2d");
      const maskData = maskCtx.createImageData(w, h);
      const mOut = maskData.data;

      for (let idx = 0; idx < total; idx++) {
        if (dilatedMask[idx]) {
          const p = idx * 4;
          mOut[p] = 17;
          mOut[p + 1] = 17;
          mOut[p + 2] = 17;
          mOut[p + 3] = 255;
        }
      }
      maskCtx.putImageData(maskData, 0, 0);
      callback(bodyUrl, maskCanvas.toDataURL("image/png"));
    };
    img.onerror = () => callback(src, "");
    img.src = src;
  },
  isAllRequiredSettingsComplete() {
    try {
      const raw = localStorage.getItem("tanago_settings");
      if (!raw) return false;
      const s = JSON.parse(raw);
      return Boolean(s && s.gender && s.costume && s.rod && s.rig && s.hook);
    } catch (e) {
      return false;
    }
  }
};

document.addEventListener("DOMContentLoaded", () => {
  const viewport = document.getElementById("carouselViewport");
  const ring = document.getElementById("carouselRing");
  const stageEl = document.querySelector(".stage");
  const backHit = document.getElementById("backTitleHit");
  const backVisual = document.getElementById("backTitleVisual");
  const goFishingHit = document.getElementById("goFishingHit");
  const goFishingVisual = document.getElementById("goFishingVisual");
  const goFishingImg = document.getElementById("goFishingImg");
  const goFishingMaskImg = document.getElementById("goFishingMaskImg");
  const settingAlertOverlay = document.getElementById("settingAlertOverlay");
  const settingAlertClose = document.getElementById("settingAlertClose");
  const tsunukeroImg = document.getElementById("tsunukeroImg");

  const menuItemsData = [
    { label: "Rules【ゲームルール】", icon: "okite.jpg" },
    { label: "About Tanago【タナゴ釣りとは】", icon: "tanago01.jpg" },
    { label: "Gender【性別】", icon: "human.jpg" },
    { label: "Costume【風貌】", icon: "koromo01.jpg" },
    { label: "Rod【竿】", icon: "sao.jpg" },
    { label: "Rig Style【仕掛け】", icon: "shikake.jpg" },
    { label: "Hook【釣針】", icon: "hari.jpg" },
    { label: "Ranking", icon: "jun.jpg" }
  ];

  const itemCount = menuItemsData.length;
  const stepAngle = 360 / itemCount;

  if (tsunukeroImg) {
    window.TanaGoMenuUtils.createTransparentImage("tsunukero2.jpg", 225, (url) => {
      tsunukeroImg.src = url;
      tsunukeroImg.classList.add("is-ready");
    }, 640);
  }

  if (goFishingImg && goFishingVisual) {
    window.TanaGoMenuUtils.createGoFishingAssets("gofishing02.jpg", 220, (bodyUrl, maskUrl) => {
      goFishingImg.src = bodyUrl;
      if (goFishingMaskImg && maskUrl) goFishingMaskImg.src = maskUrl;
      goFishingVisual.classList.add("is-ready");
    });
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

  const openAlert = () => {
    if (!settingAlertOverlay) return;
    settingAlertOverlay.classList.add("is-open");
    settingAlertOverlay.setAttribute("aria-hidden", "false");
  };

  const closeAlert = () => {
    if (!settingAlertOverlay) return;
    settingAlertOverlay.classList.remove("is-open");
    settingAlertOverlay.setAttribute("aria-hidden", "true");
  };

  if (goFishingHit) {
    goFishingHit.addEventListener("click", () => {
      if (!window.TanaGoMenuUtils.isAllRequiredSettingsComplete()) {
        openAlert();
        return;
      }
      window.dispatchEvent(new CustomEvent("tanago:openSpotSelect"));
    });
  }

  if (settingAlertClose) settingAlertClose.addEventListener("click", closeAlert);
  if (settingAlertOverlay) {
    settingAlertOverlay.addEventListener("click", (e) => {
      if (e.target === settingAlertOverlay) closeAlert();
    });
  }

  let currentAngle = 0;
  let targetAngle = 0;
  let isDragging = false;
  let startCoord = 0;
  let startAngle = 0;
  let movedDistance = 0;

  const lockViewport = () => {
    if (window.scrollY !== 0) window.scrollTo(0, 0);
  };

  window.addEventListener("load", () => setTimeout(lockViewport, 50));
  window.addEventListener("resize", lockViewport);
  window.addEventListener("orientationchange", () => setTimeout(lockViewport, 120));
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });

  function isUiHitTarget(e) {
    const inBack = backHit && (e.target === backHit || backHit.contains(e.target));
    const inGo = goFishingHit && (e.target === goFishingHit || goFishingHit.contains(e.target));
    const inAlert = settingAlertOverlay && settingAlertOverlay.classList.contains("is-open");
    return inBack || inGo || inAlert;
  }

  function initCarousel(frameDataUrl, iconDataUrls) {
    const items = [];
    for (let i = 0; i < itemCount; i++) {
      const item = document.createElement("div");
      item.className = "carousel-item";
      item.dataset.index = i;

      const frameImg = document.createElement("img");
      frameImg.src = frameDataUrl;
      frameImg.alt = "";
      frameImg.className = "o-frame";
      item.appendChild(frameImg);

      const iconImg = document.createElement("img");
      iconImg.src = iconDataUrls[i];
      iconImg.alt = menuItemsData[i].label;
      iconImg.className = "menu-icon";
      item.appendChild(iconImg);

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
        targetAngle -= diff * stepAngle;
      });

      ring.appendChild(item);
      items.push(item);
    }

    function updateLayout() {
      const stageWidth = stageEl ? stageEl.clientWidth : window.innerWidth;
      const radius = stageWidth * 0.56;
      const perspective = stageWidth * 1.38;

      viewport.style.perspective = `${perspective}px`;
      ring.style.transform = `translateZ(${-radius}px) rotateY(${currentAngle}deg)`;

      items.forEach((item, idx) => {
        const itemAngle = idx * stepAngle;
        item.style.transform = `rotateY(${itemAngle}deg) translateZ(${radius}px)`;

        let relAngle = ((itemAngle + currentAngle) % 360 + 360) % 360;
        if (relAngle > 180) relAngle -= 360;
        const absAngle = Math.abs(relAngle);

        item.classList.remove("is-active", "is-side", "is-back");
        if (absAngle < 22.5) item.classList.add("is-active");
        else if (absAngle < 105) item.classList.add("is-side");
        else item.classList.add("is-back");
      });
    }

    function animate() {
      if (!isDragging) currentAngle += (targetAngle - currentAngle) * 0.14;
      updateLayout();
      requestAnimationFrame(animate);
    }

    const getPointerAxis = (e) => {
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      return window.matchMedia("(orientation: portrait)").matches ? cy : cx;
    };

    const onStart = (e) => {
      if (isUiHitTarget(e)) return;
      isDragging = true;
      movedDistance = 0;
      startCoord = getPointerAxis(e);
      startAngle = currentAngle;
    };

    const onMove = (e) => {
      if (!isDragging) return;
      if (e.cancelable) e.preventDefault();
      const delta = getPointerAxis(e) - startCoord;
      movedDistance = Math.abs(delta);
      currentAngle = startAngle + delta * 0.35;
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

    animate();
  }

  let loadedCount = 0;
  const totalToLoad = itemCount + 1;
  let frameUrl = "image_f20a7730.jpg";
  const iconUrls = new Array(itemCount);

  const checkAllLoaded = () => {
    loadedCount += 1;
    if (loadedCount >= totalToLoad) initCarousel(frameUrl, iconUrls);
  };

  window.TanaGoMenuUtils.createTransparentImage("image_f20a7730.jpg", 220, (url) => {
    frameUrl = url;
    checkAllLoaded();
  }, 640);

  menuItemsData.forEach((item, idx) => {
    window.TanaGoMenuUtils.createTransparentImage(item.icon, 225, (url) => {
      iconUrls[idx] = url;
      checkAllLoaded();
    }, 440);
  });
});
