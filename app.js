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

const bgImg = new Image();
bgImg.onload = () => {
  const canvas = document.getElementById('fgInkCanvas');
  const w = canvas.width = bgImg.naturalWidth;
  const h = canvas.height = bgImg.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bgImg, 0, 0);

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

const fishImg = new Image();
fishImg.onload = () => {
  const tempCanvas = document.createElement('canvas');
  const w = tempCanvas.width = fishImg.naturalWidth;
  const h = tempCanvas.height = fishImg.naturalHeight;
  const tCtx = tempCanvas.getContext('2d');
  tCtx.drawImage(fishImg, 0, 0);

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
