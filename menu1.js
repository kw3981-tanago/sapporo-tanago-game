(function loadNotoSansJP() {
  const fontUrl =
    "https://" +
    "https://googleapis.com" +
    "/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap";
  if (!document.querySelector('link[href*="Noto+Sans+JP"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = fontUrl;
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
          const alpha = Math.max(0, 255 - (brightness - threshold) * falloff);
          data[i + 3] = alpha;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      callback(canvas.toDataURL("image/png"));
    };
    img.onerror = () => callback(src);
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

  function bindPressEffect(hitEl, visualEl) {
    if (!hitEl || !visualEl) return;
    const setPressed = (pressed) => {
      visualEl.classList.toggle("is-pressed", pressed);
    };
    hitEl.addEventListener("touchstart", () => setPressed(true), { passive: true });
    hitEl.addEventListener("touchend", () => setPressed(false));
    hitEl.addEventListener("touchcancel", () => setPressed(false));
    hitEl.addEventListener("mousedown", () => setPressed(true));
    window.addEventListener("mouseup", () => setPressed(false));
  }

  bindPressEffect(backHit, backVisual);
  bindPressEffect(goFishingHit, goFishingVisual);

  function openSettingAlert() {
    if (!settingAlertOverlay) return;
    settingAlertOverlay.classList.add("is-open");
    settingAlertOverlay.setAttribute("aria-hidden", "false");
  }

  function closeSettingAlert() {
    if (!settingAlertOverlay) return;
    settingAlertOverlay.classList.remove("is-open");
    settingAlertOverlay.setAttribute("aria-hidden", "true");
  }

  if (goFishingHit) {
    goFishingHit.addEventListener("click", () => {
      if (!window.TanaGoMenuUtils.isAllRequiredSettingsComplete()) {
        openSettingAlert();
        return;
      }
      window.dispatchEvent(new CustomEvent("tanago:openSpotSelect"));
    });
  }

  if (settingAlertClose) {
    settingAlertClose.addEventListener("click", closeSettingAlert);
  }

  if (settingAlertOverlay) {
    settingAlertOverlay.addEventListener("click", (e) => {
      if (e.target === settingAlertOverlay) {
        closeSettingAlert();
      }
    });
  }

  let currentAngle = 0;
  let targetAngle = 0;
  let isDragging = false;
  let startCoord = 0;
  let startAngle = 0;
  let movedDistance = 0;

  function lockViewportPosition() {
    if (window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
  }

  window.addEventListener("load", () => {
    setTimeout(lockViewportPosition, 50);
  });
  window.addEventListener("resize", lockViewportPosition);
  window.addEventListener("orientationchange", () => {
    setTimeout(lockViewportPosition, 120);
  });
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
        if (absAngle < 22.5) {
          item.classList.add("is-active");
        } else if (absAngle < 105) {
          item.classList.add("is-side");
        } else {
          item.classList.add("is-back");
        }
      });
    }

    function animate() {
      if (!isDragging) {
        currentAngle += (targetAngle - currentAngle) * 0.14;
      }
      updateLayout();
      requestAnimationFrame(animate);
    }

    function getPointerAxis(e) {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const isPortrait = window.matchMedia("(orientation: portrait)").matches;
      return isPortrait ? clientY : clientX;
    }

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
      const currentCoord = getPointerAxis(e);
      const delta = currentCoord - startCoord;
      movedDistance = Math.abs(delta);
      currentAngle = startAngle + delta * 0.35;
      targetAngle = currentAngle;
    };

    const onEnd = () => {
      if (!isDragging) return;
      isDragging = false;
      targetAngle = Math.round(currentAngle / stepAngle) * stepAngle;
      lockViewportPosition();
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

  function checkAllLoaded() {
    loadedCount += 1;
    if (loadedCount >= totalToLoad) {
      initCarousel(frameUrl, iconUrls);
    }
  }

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
