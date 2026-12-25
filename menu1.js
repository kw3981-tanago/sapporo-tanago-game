(function loadNotoSansJP() {
  const fontUrl =
    "https://" +
    "https://googleapis.com" +
    "/css2?family=Noto+Sans+JP:wght@500;700&display=swap";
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

  createCroppedTransparentTitle(src, threshold, callback) {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const w = img.width;
      const h = img.height;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);

      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const falloff = 255 / Math.max(1, 255 - threshold);

      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;
      let hasPixel = false;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          if (r > threshold && g > threshold && b > threshold) {
            const brightness = (r + g + b) / 3;
            const alpha = Math.max(0, 255 - (brightness - threshold) * falloff);
            data[idx + 3] = alpha;
          }

          if (data[idx + 3] > 20) {
            hasPixel = true;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      if (!hasPixel || maxX <= minX || maxY <= minY) {
        callback(canvas.toDataURL("image/png"));
        return;
      }

      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;
      const outCanvas = document.createElement("canvas");
      outCanvas.width = cropW;
      outCanvas.height = cropH;
      const outCtx = outCanvas.getContext("2d");
      outCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

      callback(outCanvas.toDataURL("image/png"));
    };
    img.onerror = () => callback(src);
    img.src = src;
  }
};

document.addEventListener("DOMContentLoaded", () => {
  const viewport = document.getElementById("carouselViewport");
  const ring = document.getElementById("carouselRing");
  const stageEl = document.querySelector(".stage");
  const backBtn = document.querySelector(".back-to-title-btn");
  const titleImg = document.getElementById("mainMenuTitleImg");
  const itemCount = 8;
  const stepAngle = 360 / itemCount;

  if (titleImg) {
    window.TanaGoMenuUtils.createCroppedTransparentTitle("title_main_menu.jpg", 195, (url) => {
      titleImg.src = url;
    });
  }

  const menuLabels = [
    "コスチューム",
    "コスチューム",
    "コスチューム",
    "コスチューム",
    "コスチューム",
    "コスチューム",
    "コスチューム",
    "コスチューム"
  ];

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

  function isBackButtonTarget(e) {
    return backBtn && (e.target === backBtn || backBtn.contains(e.target));
  }

  function initCarousel(frameDataUrl) {
    const items = [];
    for (let i = 0; i < itemCount; i++) {
      const item = document.createElement("div");
      item.className = "carousel-item";
      item.dataset.index = i;

      const img = document.createElement("img");
      img.src = frameDataUrl;
      img.alt = menuLabels[i];
      img.className = "o-frame";
      item.appendChild(img);

      const label = document.createElement("div");
      label.className = "item-label";
      label.textContent = menuLabels[i];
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
      if (isBackButtonTarget(e)) return;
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

  window.TanaGoMenuUtils.createTransparentImage("image_f20a7730.jpg", 220, initCarousel);
});
