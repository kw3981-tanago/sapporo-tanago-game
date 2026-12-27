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
  createTransparentImage(src, threshold, callback) {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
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
      const w = img.width;
      const h = img.height;
      const total = w * h;

      const srcCanvas = document.createElement("canvas");
      srcCanvas.width = w;
      srcCanvas.height = h;
      const srcCtx = srcCanvas.getContext("2d");
      srcCtx.drawImage(img, 0, 0);

      const srcImgData = srcCtx.getImageData(0, 0, w, h);
      const sData = srcImgData.data;

      const isBright = new Uint8Array(total);
      for (let idx = 0; idx < total; idx++) {
        const p = idx * 4;
        if (sData[p] > threshold && sData[p + 1] > threshold && sData[p + 2] > threshold) {
          isBright[idx] = 1;
        }
      }

      // 1. 外側の白背景をフラッドフィルで特定
      const outerBg = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const enqueueOuter = (x, y) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const idx = y * w + x;
        if (isBright[idx] && !outerBg[idx]) {
          outerBg[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < w; x++) {
        enqueueOuter(x, 0);
        enqueueOuter(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        enqueueOuter(0, y);
        enqueueOuter(w - 1, y);
      }

      while (head < tail) {
        const curr = queue[head++];
        const cx = curr % w;
        const cy = (curr - cx) / w;
        if (cx > 0) enqueueOuter(cx - 1, cy);
        if (cx + 1 < w) enqueueOuter(cx + 1, cy);
        if (cy > 0) enqueueOuter(cx, cy - 1);
        if (cy + 1 < h) enqueueOuter(cx, cy + 1);
      }

      // 2. 魚内部の白領域から「目・口・鰓（エラ）」を除外し「文字パーツ」のみ抽出
      const visited = new Uint8Array(total);
      const isTextPixel = new Uint8Array(total);
      let minX = w, maxX = 0, minY = h, maxY = 0;
      let hasText = false;
      const headLimitX = w * 0.245;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const startIdx = y * w + x;
          if (!isBright[startIdx] || outerBg[startIdx] || visited[startIdx]) continue;

          const comp = [];
          let cHead = 0;
          let sumX = 0;
          let cMinX = w;
          visited[startIdx] = 1;
          comp.push(startIdx);

          while (cHead < comp.length) {
            const cIdx = comp[cHead++];
            const px = cIdx % w;
            const py = (cIdx - px) / w;
            sumX += px;
            if (px < cMinX) cMinX = px;

            const neighbors = [
              px > 0 ? cIdx - 1 : -1,
              px + 1 < w ? cIdx + 1 : -1,
              py > 0 ? cIdx - w : -1,
              py + 1 < h ? cIdx + w : -1
            ];
            for (let k = 0; k < 4; k++) {
              const nIdx = neighbors[k];
              if (nIdx >= 0 && isBright[nIdx] && !outerBg[nIdx] && !visited[nIdx]) {
                visited[nIdx] = 1;
                comp.push(nIdx);
              }
            }
          }

          const avgX = sumX / comp.length;
          // 頭部側（目・口・鰓曲線）は除外し、文字パーツのみ採用
          if (avgX >= headLimitX && cMinX >= w * 0.205) {
            for (let k = 0; k < comp.length; k++) {
              const pIdx = comp[k];
              isTextPixel[pIdx] = 1;
              const px = pIdx % w;
              const py = (pIdx - px) / w;
              if (px < minX) minX = px;
              if (px > maxX) maxX = px;
              if (py < minY) minY = py;
              if (py > maxY) maxY = py;
              hasText = true;
            }
          }
        }
      }

      // 3. 元画像から旧文字を黒埋めし、抽出した文字を90%縮小して再合成
      const rawTextCanvas = document.createElement("canvas");
      rawTextCanvas.width = w;
      rawTextCanvas.height = h;
      const rawTextCtx = rawTextCanvas.getContext("2d");
      const rawTextData = rawTextCtx.createImageData(w, h);

      for (let idx = 0; idx < total; idx++) {
        const p = idx * 4;
        if (isTextPixel[idx]) {
          rawTextData.data[p] = 255;
          rawTextData.data[p + 1] = 255;
          rawTextData.data[p + 2] = 255;
          rawTextData.data[p + 3] = 255;
          // 元画像上の旧文字を魚ボディの黒で塗りつぶす
          sData[p] = 12;
          sData[p + 1] = 12;
          sData[p + 2] = 12;
        }
      }
      rawTextCtx.putImageData(rawTextData, 0, 0);
      srcCtx.putImageData(srcImgData, 0, 0);

      if (hasText) {
        const centerX = (minX + maxX) * 0.5;
        const centerY = (minY + maxY) * 0.5;
        srcCtx.save();
        srcCtx.translate(centerX, centerY);
        srcCtx.scale(0.9, 0.9);
        srcCtx.translate(-centerX, -centerY);
        srcCtx.drawImage(rawTextCanvas, 0, 0);
        srcCtx.restore();
      }

      // 4. 90%縮小文字を合成した画像を白透過し、縮小後の文字から2px膨張マスク生成
      const finalData = srcCtx.getImageData(0, 0, w, h);
      const fData = finalData.data;
      const falloff = 255 / Math.max(1, 255 - threshold);
      const scaledTextCore = new Uint8Array(total);

      for (let idx = 0; idx < total; idx++) {
        const p = idx * 4;
        const r = fData[p];
        const g = fData[p + 1];
        const b = fData[p + 2];
        if (r > threshold && g > threshold && b > threshold) {
          const brightness = (r + g + b) / 3;
          fData[p + 3] = Math.max(0, 255 - (brightness - threshold) * falloff);
          if (!outerBg[idx] && (idx % w) >= w * 0.21) {
            scaledTextCore[idx] = 1;
          }
        }
      }
      srcCtx.putImageData(finalData, 0, 0);
      const bodyUrl = srcCanvas.toDataURL("image/png");

      const dilateRadius = 2;
      const dilatedMask = new Uint8Array(total);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!scaledTextCore[y * w + x]) continue;
          const yMin = Math.max(0, y - dilateRadius);
          const yMax = Math.min(h - 1, y + dilateRadius);
          const xMin = Math.max(0, x - dilateRadius);
          const xMax = Math.min(w - 1, x + dilateRadius);
          for (let ny = yMin; ny <= yMax; ny++) {
            for (let nx = xMin; nx <= xMax; nx++) {
              const nIdx = ny * w + nx;
              if (!outerBg[nIdx]) dilatedMask[nIdx] = 1;
            }
          }
        }
      }

      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = w;
      maskCanvas.height = h;
      const maskCtx = maskCanvas.getContext("2d");
      const maskData = maskCtx.createImageData(w, h);
      for (let idx = 0; idx < total; idx++) {
        if (dilatedMask[idx]) {
          const p = idx * 4;
          maskData.data[p] = 17;
          maskData.data[p + 1] = 17;
          maskData.data[p + 2] = 17;
          maskData.data[p + 3] = 255;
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
    });
  }

  if (goFishingImg && goFishingVisual) {
    window.TanaGoMenuUtils.createGoFishingAssets("gofishing.jpg", 220, (bodyUrl, maskUrl) => {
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
  });

  menuItemsData.forEach((item, idx) => {
    window.TanaGoMenuUtils.createTransparentImage(item.icon, 225, (url) => {
      iconUrls[idx] = url;
      checkAllLoaded();
    });
  });
});
