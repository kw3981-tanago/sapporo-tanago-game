/* 08game.js - 画像軽量透過読込＆上部HUD制御 */
(function () {
  'use strict';

  // Google Fonts 動的読込（プロトコル重複防止）
  const fontLink = document.createElement('link');
  fontLink.rel = 'stylesheet';
  fontLink.href = 'https://' + 'https://googleapis.com' + '/css2?family=Noto+Sans+JP:wght@500;700&display=swap';
  document.head.appendChild(fontLink);

  const stage = document.getElementById('game-stage');
  const loader = document.getElementById('game-loader');
  const loaderText = document.getElementById('loader-text');
  const loaderFill = document.getElementById('loader-bar-fill');
  const timerEl = document.getElementById('hud-timer');
  const counterEl = document.getElementById('hud-counter');
  const backBtn = document.getElementById('btn-back-menu');

  const ASSETS = [
    { id: 'layer-bg', src: '00barato.jpg', maxSide: 1280, cutout: false },
    { id: 'layer-man', src: '00basemen.jpg', maxSide: 520, cutout: true },
    { id: 'layer-hand', src: '00hand.jpg', maxSide: 560, cutout: true }
  ];

  let progress = 0;
  let isRevealed = false;
  const startTime = performance.now();

  function updateProgress(pct) {
    progress = Math.max(progress, Math.min(100, Math.round(pct)));
    if (loaderText) loaderText.textContent = 'LOADING... ' + progress + '%';
    if (loaderFill) loaderFill.style.width = progress + '%';
  }

  // 外周からのフラッドフィルで外側白背景のみを安全に透過（内部の白目・白文字を保護）
  function processImageToDataURL(img, maxSide, cutout) {
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    if (!cutout) return canvas.toDataURL('image/jpeg', 0.88);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const visited = new Uint8Array(w * h);
    const stack = [];

    const isWhite = (idx) => {
      const p = idx * 4;
      return data[p] > 236 && data[p + 1] > 236 && data[p + 2] > 236;
    };

    for (let x = 0; x < w; x++) {
      if (isWhite(x)) { visited[x] = 1; stack.push(x); }
      const b = (h - 1) * w + x;
      if (isWhite(b)) { visited[b] = 1; stack.push(b); }
    }
    for (let y = 0; y < h; y++) {
      const l = y * w;
      if (isWhite(l)) { visited[l] = 1; stack.push(l); }
      const r = y * w + (w - 1);
      if (isWhite(r)) { visited[r] = 1; stack.push(r); }
    }

    while (stack.length > 0) {
      const idx = stack.pop();
      const x = idx % w;
      const y = (idx - x) / w;
      const p = idx * 4;
      data[p + 3] = 0;

      if (x > 0 && !visited[idx - 1] && isWhite(idx - 1)) { visited[idx - 1] = 1; stack.push(idx - 1); }
      if (x < w - 1 && !visited[idx + 1] && isWhite(idx + 1)) { visited[idx + 1] = 1; stack.push(idx + 1); }
      if (y > 0 && !visited[idx - w] && isWhite(idx - w)) { visited[idx - w] = 1; stack.push(idx - w); }
      if (y < h - 1 && !visited[idx + w] && isWhite(idx + w)) { visited[idx + w] = 1; stack.push(idx + w); }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function revealStage() {
    if (isRevealed) return;
    isRevealed = true;
    updateProgress(100);
    const elapsed = performance.now() - startTime;
    const wait = Math.max(0, 650 - elapsed);
    setTimeout(() => {
      stage.classList.remove('is-loading');
      if (loader) loader.style.display = 'none';
      startTimerDemo();
    }, wait);
  }

  // 10倍速カウントダウンタイマー（ゲーム内3時間 = 03:00:00 から10倍速減算）
  function startTimerDemo() {
    let gameSeconds = 3 * 3600;
    const pad = (n) => String(n).padStart(2, '0');
    const renderTime = () => {
      const h = Math.floor(gameSeconds / 3600);
      const m = Math.floor((gameSeconds % 3600) / 60);
      const s = gameSeconds % 60;
      timerEl.textContent = '残り時間 ' + pad(h) + ':' + pad(m) + ':' + pad(s);
    };
    renderTime();
    setInterval(() => {
      if (gameSeconds > 0) {
        gameSeconds = Math.max(0, gameSeconds - 1);
        renderTime();
      }
    }, 100); // 100msごとにゲーム内1秒進行（10倍速）
  }

  backBtn.addEventListener('click', () => {
    window.location.href = 'menu.html';
  });

  // 全アセット読込＆decode完了待機
  let doneCount = 0;
  const totalSteps = ASSETS.length * 2;
  const safetyTimer = setTimeout(revealStage, 4000);

  ASSETS.forEach((item) => {
    const raw = new Image();
    raw.onload = async () => {
      doneCount++;
      updateProgress((doneCount / totalSteps) * 100);
      const dataUrl = processImageToDataURL(raw, item.maxSide, item.cutout);
      const targetImg = document.getElementById(item.id);
      targetImg.src = dataUrl;
      try {
        await targetImg.decode();
      } catch (e) {}
      doneCount++;
      updateProgress((doneCount / totalSteps) * 100);
      if (doneCount >= totalSteps) {
        clearTimeout(safetyTimer);
        revealStage();
      }
    };
    raw.onerror = () => {
      doneCount += 2;
      updateProgress((doneCount / totalSteps) * 100);
      if (doneCount >= totalSteps) {
        clearTimeout(safetyTimer);
        revealStage();
      }
    };
    raw.src = item.src;
  });
})();
