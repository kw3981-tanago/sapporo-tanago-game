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

// 前景マスク画像を1280x720上限へ自動リサイズ＆丸O周辺のみ極小Canvasへ切り出し
const bgImg = new Image();
bgImg.onload = () => {
  const maxW = 1280;
  const scale = Math.min(1, maxW / bgImg.naturalWidth);
  const w = Math.max(1, Math.round(bgImg.naturalWidth * scale));
  const h = Math.max(1, Math.round(bgImg.naturalHeight * scale));

  // 丸O周辺（center: 72.8%, 54.5% / size: 32.6%, 58.0%）を極小Canvasへ1回だけ描画
  const ripCanvas = document.getElementById('rippleSrcCanvas');
  if (ripCanvas) {
    const sx = Math.max(0, Math.round(bgImg.naturalWidth * (0.728 - 0.163)));
    const sy = Math.max(0, Math.round(bgImg.naturalHeight * (0.545 - 0.290)));
    const sw = Math.max(1, Math.round(bgImg.naturalWidth * 0.326));
    const sh = Math.max(1, Math.round(bgImg.naturalHeight * 0.580));
    ripCanvas.width = Math.max(1, Math.round(w * 0.326));
    ripCanvas.height = Math.max(1, Math.round(h * 0.580));
    ripCanvas.getContext('2d').drawImage(bgImg, sx, sy, sw, sh, 0, 0, ripCanvas.width, ripCanvas.height);
  }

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
