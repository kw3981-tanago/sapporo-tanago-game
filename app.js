const TOTAL_TASKS = 3;
let readyTasks = 0;
let started = false;
let displayPct = 0;

const loaderOverlay = document.getElementById('loadingOverlay');
const loaderText = document.getElementById('loadingText');
const loaderBar = document.getElementById('loadingBar');

function updateLoaderView(pct) {
  const rounded = Math.min(100, Math.max(0, Math.round(pct)));
  if (loaderText) loaderText.textContent = 'LOADING... ' + rounded + '%';
  if (loaderBar) loaderBar.style.transform = 'scaleX(' + (rounded / 100) + ')';
}

function finishLoading() {
  if (started) return;
  started = true;
  displayPct = 100;
  updateLoaderView(100);
  document.body.classList.add('is-ready');
  if (loaderOverlay) {
    setTimeout(() => {
      loaderOverlay.classList.add('is-hidden');
      setTimeout(() => { loaderOverlay.style.display = 'none'; }, 300);
    }, 100);
  }
}

function animateLoader() {
  if (started) return;
  const targetPct = (readyTasks / TOTAL_TASKS) * 100;
  if (readyTasks >= TOTAL_TASKS) {
    displayPct += (100 - displayPct) * 0.42;
    if (displayPct >= 99.2) {
      finishLoading();
      return;
    }
  } else {
    const cap = Math.min(92, targetPct + 18);
    displayPct += (cap - displayPct) * 0.14;
  }
  updateLoaderView(displayPct);
  requestAnimationFrame(animateLoader);
}
requestAnimationFrame(animateLoader);

function markTaskDone() {
  readyTasks++;
}

setTimeout(finishLoading, 3000);

const baseBgEl = document.getElementById('baseBgImg');
if (baseBgEl.complete) {
  markTaskDone();
} else {
  baseBgEl.onload = markTaskDone;
  baseBgEl.onerror = markTaskDone;
}

// 第3層：極小ウキ微細水紋（初動60%抑制・干渉範囲135%拡大・2.5秒波動→2秒休止）
function startInkPlateRipple(canvas, ctx, srcData, w, h) {
  const cx = w * 0.728;
  const cy = h * 0.545;
  const maxR = h * 0.621;
  const minR = h * 0.085;

  const boxX0 = Math.max(0, Math.floor(cx - maxR));
  const boxY0 = Math.max(0, Math.floor(cy - maxR));
  const boxX1 = Math.min(w - 1, Math.ceil(cx + maxR));
  const boxY1 = Math.min(h - 1, Math.ceil(cy + maxR));
  const bw = boxX1 - boxX0 + 1;
  const bh = boxY1 - boxY0 + 1;

  const activeIdx = [];
  const activeNr = [];
  const activeUx = [];
  const activeUy = [];
  const activeAmp = [];

  for (let y = boxY0; y <= boxY1; y++) {
    const dy = y - cy;
    for (let x = boxX0; x <= boxX1; x++) {
      const dx = x - cx;
      const r = Math.hypot(dx, dy);
      if (r > minR && r < maxR) {
        const nr = (r - minR) / (maxR - minR);
        const fadeIn = Math.min(1, nr / 0.14);
        const fadeOut = Math.pow(1 - nr, 1.05);
        activeIdx.push(y * w + x);
        activeNr.push(nr);
        activeUx.push(dx / r);
        activeUy.push(dy / r);
        activeAmp.push(fadeIn * fadeOut * (w * 0.0045));
      }
    }
  }
  const outImg = ctx.createImageData(w, h);
  const outData = outImg.data;
  outData.set(srcData);
  const count = activeIdx.length;
  let lastTime = 0;
  let isResting = false;
  const waveDur = 2.5;
  const restDur = 2.0;
  const totalDur = waveDur + restDur;

  function tick(now) {
    if (now - lastTime >= 33) {
      lastTime = now;
      const cycleSec = (now * 0.001) % totalDur;

      if (cycleSec >= waveDur) {
        if (!isResting) {
          isResting = true;
          outData.set(srcData);
          ctx.putImageData(outImg, 0, 0, boxX0, boxY0, bw, bh);
        }
      } else {
        isResting = false;
        const p = cycleSec / waveDur;
        const timeDecay = Math.pow(1 - p, 0.72);
        const front = p * 1.16;

        for (let k = 0; k < count; k++) {
          const nr = activeNr[k];
          const d = (nr - front) * 42.0;
          const wave = (d > -11.0 && d < 2.8) ? Math.sin(d) * Math.exp(-d * d * 0.04) : 0;
          const shift = wave * activeAmp[k] * timeDecay;

          const idx = activeIdx[k];
          const x = idx % w;
          const y = (idx - x) / w;
          const sx = Math.max(0, Math.min(w - 1, (x - activeUx[k] * shift + 0.5) | 0));
          const sy = Math.max(0, Math.min(h - 1, (y - activeUy[k] * shift + 0.5) | 0));
          const sp = (sy * w + sx) << 2;
          const dp = idx << 2;
          outData[dp] = srcData[sp];
          outData[dp + 1] = srcData[sp + 1];
          outData[dp + 2] = srcData[sp + 2];
          outData[dp + 3] = srcData[sp + 3];
        }
        ctx.putImageData(outImg, 0, 0, boxX0, boxY0, bw, bh);
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// 墨版画像（1280x720上限リサイズ＋和紙透過＋右端切れ端カット）
const bgImg = new Image();
bgImg.onload = () => {
  const maxW = 1280;
  const scale = Math.min(1, maxW / bgImg.naturalWidth);
  const w = Math.max(1, Math.round(bgImg.naturalWidth * scale));
  const h = Math.max(1, Math.round(bgImg.naturalHeight * scale));

  const canvas = document.getElementById('inkRippleCanvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bgImg, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const cutX = Math.floor(w * 0.96);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) << 2;
      if (x >= cutX) {
        data[i + 3] = 0;
        continue;
      }
      const minC = Math.min(data[i], data[i + 1], data[i + 2]);
      const maxC = Math.max(data[i], data[i + 1], data[i + 2]);
      if (minC > 175 && (maxC - minC) < 35) {
        data[i + 3] = Math.max(0, Math.min(255, (205 - minC) * 8.5));
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  startInkPlateRipple(canvas, ctx, new Uint8ClampedArray(data), w, h);
  markTaskDone();
};
bgImg.onerror = markTaskDone;
bgImg.src = 'image_8a6eff35.jpg';

// タナゴ画像（長辺280px上限リサイズ＋透過＆余白クロップ）
const fishImg = new Image();
fishImg.onload = () => {
  const maxEdge = 280;
  const natMax = Math.max(fishImg.naturalWidth, fishImg.naturalHeight);
  const scale = Math.min(1, maxEdge / natMax);
  const w = Math.max(1, Math.round(fishImg.naturalWidth * scale));
  const h = Math.max(1, Math.round(fishImg.naturalHeight * scale));

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = w;
  tempCanvas.height = h;
  const tCtx = tempCanvas.getContext('2d');
  tCtx.drawImage(fishImg, 0, 0, w, h);

  const imgData = tCtx.getImageData(0, 0, w, h);
  const data = imgData.data;
  let top = h, bottom = 0, left = w, right = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const minChannel = Math.min(data[p], data[p + 1], data[p + 2]);
      if (minChannel > 235) {
        data[p + 3] = 0;
      } else if (minChannel > 210) {
        data[p + 3] = Math.floor(((235 - minChannel) / 25) * 255);
      }
      if (data[p + 3] > 20) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
  }
  tCtx.putImageData(imgData, 0, 0);

  const cropW = Math.max(1, right - left + 1);
  const cropH = Math.max(1, bottom - top + 1);
  const fishCanvas = document.getElementById('tanagoCanvas');
  fishCanvas.width = cropW;
  fishCanvas.height = cropH;
  fishCanvas.getContext('2d').drawImage(tempCanvas, left, top, cropW, cropH, 0, 0, cropW, cropH);
  markTaskDone();
};
fishImg.onerror = markTaskDone;
fishImg.src = 'image_a9c32517-1.jpg';
