let readyTasks = 0;
let started = false;

function markTaskDone() {
  readyTasks++;
  if (readyTasks >= 3 && !started) {
    started = true;
    document.body.classList.add('is-ready');
  }
}

setTimeout(() => {
  if (!started) {
    started = true;
    document.body.classList.add('is-ready');
  }
}, 2500);

const baseBgEl = document.getElementById('baseBgImg');
if (baseBgEl.complete) {
  markTaskDone();
} else {
  baseBgEl.onload = markTaskDone;
  baseBgEl.onerror = markTaskDone;
}

// 事前計算LUT方式による極小Canvas(260x260)純粋ピクセル屈折水紋（影響範囲75%・白モヤゼロ）
function initWaterRipple(img) {
  const ripCanvas = document.getElementById('rippleCanvas');
  if (!ripCanvas) return;
  const S = 260;
  const half = S * 0.5;
  ripCanvas.width = S;
  ripCanvas.height = S;
  const rCtx = ripCanvas.getContext('2d', { willReadFrequently: true });

  const sx = Math.max(0, Math.round(img.naturalWidth * (0.728 - 0.21095)));
  const sy = Math.max(0, Math.round(img.naturalHeight * (0.545 - 0.375)));
  const sw = Math.max(1, Math.round(img.naturalWidth * 0.4219));
  const sh = Math.max(1, Math.round(img.naturalHeight * 0.750));
  rCtx.drawImage(img, sx, sy, sw, sh, 0, 0, S, S);

  const srcData = rCtx.getImageData(0, 0, S, S).data;
  const outImg = rCtx.createImageData(S, S);
  const outData = outImg.data;
  outData.set(srcData);

  const total = S * S;
  const distLut = new Float32Array(total);
  const uxLut = new Float32Array(total);
  const uyLut = new Float32Array(total);
  const envLut = new Float32Array(total);

  for (let y = 0; y < S; y++) {
    const dy = y - half;
    for (let x = 0; x < S; x++) {
      const dx = x - half;
      const idx = y * S + x;
      const r = Math.hypot(dx, dy);
      const nr = r / half;
      if (nr > 0.14 && nr < 0.99) {
        distLut[idx] = nr;
        uxLut[idx] = dx / r;
        uyLut[idx] = dy / r;
        const fadeIn = Math.min(1, (nr - 0.14) / 0.18);
        const fadeOut = Math.pow(1 - (nr - 0.14) / 0.85, 1.35);
        envLut[idx] = fadeIn * fadeOut * 4.6;
      }
    }
  }

  let lastTime = 0;
  function renderRipple(now) {
    if (now - lastTime >= 33) {
      lastTime = now;
      const phase = ((now * 0.001) % 4.0) / 4.0;
      const waveCenter1 = 0.14 + phase * 0.86;
      const waveCenter2 = 0.14 + ((phase + 0.5) % 1.0) * 0.86;

      for (let i = 0; i < total; i++) {
        const amp = envLut[i];
        if (amp === 0) continue;
        const nr = distLut[i];
        const d1 = (nr - waveCenter1) * 14.0;
        const d2 = (nr - waveCenter2) * 14.0;
        const w1 = Math.abs(d1) < 3.1416 ? Math.sin(d1) * Math.exp(-d1 * d1 * 0.35) : 0;
        const w2 = Math.abs(d2) < 3.1416 ? Math.sin(d2) * Math.exp(-d2 * d2 * 0.35) : 0;
        const shift = (w1 + w2) * amp;

        const x = i % S;
        const y = (i - x) / S;
        const srcX = Math.max(0, Math.min(S - 1, (x - uxLut[i] * shift + 0.5) | 0));
        const srcY = Math.max(0, Math.min(S - 1, (y - uyLut[i] * shift + 0.5) | 0));
        const sp = (srcY * S + srcX) << 2;
        const dp = i << 2;
        outData[dp] = srcData[sp];
        outData[dp + 1] = srcData[sp + 1];
        outData[dp + 2] = srcData[sp + 2];
      }
      rCtx.putImageData(outImg, 0, 0);
    }
    requestAnimationFrame(renderRipple);
  }
  requestAnimationFrame(renderRipple);
}

// 前景マスク画像を1280x720上限へ自動リサイズして透過処理（軽量化）
const bgImg = new Image();
bgImg.onload = () => {
  initWaterRipple(bgImg);

  const maxW = 1280;
  const scale = Math.min(1, maxW / bgImg.naturalWidth);
  const w = Math.max(1, Math.round(bgImg.naturalWidth * scale));
  const h = Math.max(1, Math.round(bgImg.naturalHeight * scale));

  const canvas = document.getElementById('fgInkCanvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bgImg, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const minC = Math.min(data[i], data[i + 1], data[i + 2]);
    const maxC = Math.max(data[i], data[i + 1], data[i + 2]);
    if (minC > 175 && (maxC - minC) < 35) {
      data[i + 3] = Math.max(0, Math.min(255, (205 - minC) * 8.5));
    }
  }
  ctx.putImageData(imgData, 0, 0);
  markTaskDone();
};
bgImg.onerror = markTaskDone;
bgImg.src = 'image_8a6eff35.jpg';

// タナゴ画像を長辺280px上限へ自動リサイズして透過＆余白クロップ（軽量化）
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
