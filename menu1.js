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

window.TanaGoMenuLoader = (() => {
  const TOTAL = 16;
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
        imgEl.decode().then(() => {
          if (onDone) onDone();
        }).catch(() => {
          if (onDone) onDone();
        });
      } else {
        requestAnimationFrame(() => {
          if (onDone) onDone();
        });
      }
    }
  };
})();

window.TanaGoMenuUtils = {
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
/* === ここまで 1/4（この直後に 2/4 を貼り付け） === */
/* === ここから 2/4 === */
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
      const isWhite = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        if (data[p] > threshold && data[p + 1] > threshold && data[p + 2] > threshold) {
          isWhite[i] = 1;
        }
      }

      const isExterior = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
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
      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = w;
      maskCanvas.height = h;
      const mCtx = maskCanvas.getContext("2d");
      const mImgData = mCtx.createImageData(w, h);
      const mData = mImgData.data;
      const rPx = 2;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          let hitHole = false;
          for (let dy = -rPx; dy <= rPx && !hitHole; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -rPx; dx <= rPx; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= w) continue;
              const nIdx = ny * w + nx;
              if (isWhite[nIdx] && !isExterior[nIdx]) {
                hitHole = true;
                break;
              }
            }
          }
          if (hitHole) {
            const p = idx * 4;
            mData[p] = 18;
            mData[p + 1] = 16;
            mData[p + 2] = 14;
            mData[p + 3] = 245;
          }
        }
      }
      mCtx.putImageData(mImgData, 0, 0);

      const falloff = 255 / Math.max(1, 255 - threshold);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > threshold && data[i + 1] > threshold && data[i + 2] > threshold) {
          const br = (data[i] + data[i + 1] + data[i + 2]) / 3;
          data[i + 3] = Math.max(0, 255 - (br - threshold) * falloff);
        }
      }
      ctx.putImageData(imgData, 0, 0);
      callback(canvas.toDataURL("image/png"), maskCanvas.toDataURL("image/png"));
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
  window.TanaGoMenuLoader.start();

  const menuBgImg = document.getElementById("menuBgImg");
  if (!menuBgImg || menuBgImg.complete) {
    window.TanaGoMenuLoader.waitImgDecode(menuBgImg, () => window.TanaGoMenuLoader.step());
  } else {
    menuBgImg.onload = () => window.TanaGoMenuLoader.waitImgDecode(menuBgImg, () => window.TanaGoMenuLoader.step());
    menuBgImg.onerror = () => window.TanaGoMenuLoader.step();
  }
/* === ここまで 2/4（この直後に 3/4 を貼り付け） === */
/* === ここから 3/4 === */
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

  const itemCount = menuItemsData.length;
  const stepAngle = 360 / itemCount;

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
    window.TanaGoMenuUtils.createButtonWithHoleMask("gofishing02.jpg", 220, (btnUrl, maskUrl) => {
      goFishingImg.src = btnUrl;
      if (goFishingMask && maskUrl) goFishingMask.src = maskUrl;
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

  const openDetailModal = (itemData) => {
    if (!menuDetailOverlay || !menuDetailTitle || !menuDetailBody) return;
    menuDetailTitle.textContent = itemData.label;

    if (itemData.key === "rules") {
      menuDetailBody.innerHTML = `
        <div class="rule-block">
          <p class="rule-heading">・ランキングモード</p>
          <p class="rule-text">各釣場で「つ抜け(10匹釣り)」をどれだけ早く釣れるかを競う、時間との勝負！ゲーム内の時間進行は10倍速だからタイムアップにならないように気をつけよう！【最長3時間(リアル時間にして18分)】</p>
        </div>
        <div class="rule-block">
          <p class="rule-heading">・無限釣りモード</p>
          <p class="rule-text">お好みの釣場で徹底的に釣果を上げよう！<br>こちらは通常の時間の流れだからのんびり楽しもう！</p>
        </div>
      `;
    } else if (itemData.key === "about") {
      menuDetailBody.innerHTML = `
        <div class="rule-block">
          <p class="rule-text" style="padding-left:0;">江戸時代、大名や侍が精神を研ぎ澄ます修養として親しんだ日本古来のタナゴ釣り。極小の淡水魚を繊細な和竿とウキで狙う、静寂の「水辺の禅」ともいえる伝統文化です。</p>
        </div>
        <div class="rule-block">
          <p class="rule-text" style="padding-left:0;">現在、札幌周辺では移入種のタイリクバラタナゴが釣りの対象として親しまれています。繁殖期のオスがまとう宝石のような婚姻色と、微かなアタリに集中するひとときは、マナーや生態への配慮とともに、現代の訪日客にも深い日本の美意識を伝えてくれます。</p>
        </div>
      `;
    } else {
      menuDetailBody.innerHTML = `
        <div class="rule-block" style="text-align:center; padding:6% 0;">
          <p class="rule-heading" style="margin:0;">Coming soon...</p>
        </div>
      `;
    }

    menuDetailBody.scrollTop = 0;
    menuDetailOverlay.classList.add("is-open");
    menuDetailOverlay.setAttribute("aria-hidden", "false");
  };
/* === ここまで 3/4（この直後に 4/4 を貼り付け） === */
/* === ここから 4/4 === */
  const closeDetailModal = () => {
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
    const inDetail = menuDetailOverlay && menuDetailOverlay.classList.contains("is-open");
    const inAlert = settingAlertOverlay && settingAlertOverlay.classList.contains("is-open");
    return inBack || inGo || inDetail || inAlert;
  }

  function initCarousel(frameDataUrl, iconDataUrls) {
    const items = [];
    const decodeTargets = [];

    for (let i = 0; i < itemCount; i++) {
      const item = document.createElement("div");
      item.className = "carousel-item";
      item.dataset.index = i;

      const frameImg = document.createElement("img");
      frameImg.src = frameDataUrl;
      frameImg.alt = "";
      frameImg.className = "o-frame";
      item.appendChild(frameImg);
      decodeTargets.push(frameImg);

      const iconImg = document.createElement("img");
      iconImg.src = iconDataUrls[i];
      iconImg.alt = menuItemsData[i].label;
      iconImg.className = "menu-icon";
      item.appendChild(iconImg);
      decodeTargets.push(iconImg);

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

        if (diff === 0) {
          openDetailModal(menuItemsData[i]);
          return;
        }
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

    updateLayout();
    Promise.all(
      decodeTargets.map((el) =>
        typeof el.decode === "function" ? el.decode().catch(() => {}) : Promise.resolve()
      )
    ).finally(() => {
      window.TanaGoMenuLoader.step();
    });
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
