document.addEventListener("DOMContentLoaded", function () {
  var roundSubWindow = document.getElementById("roundSubWindow");
  var roundSubWindowBody = document.getElementById("roundSubWindowBody");
  var baitBtn = document.getElementById("baitBtn");
  var castRigBtn = document.getElementById("castRigBtn");
  var castRigLabel = document.getElementById("castRigLabel");
  var handRodCanvas = document.getElementById("handRodCanvas");
  if (!roundSubWindow || !roundSubWindowBody || !baitBtn) return;

  var BG_COLORS = { pool: "#7d8084", default: "#7a7d80" };
  var ZONES = [
    { key: "xl", label: "特大", rRatio: 0.0155 },
    { key: "lg", label: "大", rRatio: 0.0095 },
    { key: "md", label: "中", rRatio: 0.0068 },
    { key: "sm", label: "小", rRatio: 0.0044 }
  ];

  var styleEl = document.createElement("style");
  styleEl.textContent =
    "#roundSubWindow.is-bait-mode,#roundSubWindow.is-bait-mode #roundSubWindowBody{overflow:visible !important;}" +
    "#roundSubWindowBody{position:relative;user-select:none;-webkit-user-select:none;}" +
    ".bait-stage{position:relative;width:100%;height:100%;border-radius:50%;overflow:visible;touch-action:none;cursor:ew-resize;}" +
    ".bait-canvas{width:100%;height:100%;border-radius:50%;display:block;}" +
    ".bait-guide-lines{position:absolute;top:0;bottom:0;left:7%;right:7%;pointer-events:none;display:grid;grid-template-columns:repeat(4,1fr);}" +
    ".bait-guide-col{position:relative;height:100%;}" +
    ".bait-guide-col:not(:last-child)::after{content:'';position:absolute;top:8%;bottom:8%;right:-1px;width:2px;background:repeating-linear-gradient(to bottom,#ffffff 0px,#ffffff 4px,transparent 4px,transparent 10px);box-shadow:0 0 2px rgba(0,0,0,0.55);}" +
    ".bait-zone-label{position:absolute;top:29%;left:50%;transform:translateX(-50%);font-family:'Noto Sans JP',sans-serif;font-weight:700;font-size:clamp(20px,3.3vw,29px);color:#161412;background:rgba(255,255,255,0.92);padding:2px 7px;white-space:nowrap;box-shadow:0 2px 5px rgba(0,0,0,0.35);}" +
    ".bait-zone-col.is-hover .bait-zone-label{background:#161412;color:#ffffff;}" +
    ".bait-hint{position:absolute;top:-2%;left:50%;transform:translateX(-50%);text-align:center;line-height:1.28;font-family:'Noto Sans JP',sans-serif;font-weight:700;font-size:clamp(18px,2.8vw,25px);color:#ffffff;background:rgba(22,20,18,0.88);padding:6px 14px;white-space:nowrap;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,0.45);z-index:5;}" +
    "@keyframes tanagoCastBlink{0%,100%{box-shadow:0 0 0 0 rgba(255,95,20,0),0 5px 12px rgba(0,0,0,0.45);filter:brightness(1);}50%{box-shadow:0 0 0 8px rgba(255,110,25,0.85),0 5px 16px rgba(255,90,0,0.9);filter:brightness(1.38);}}" +
    ".is-cast-blink{animation:tanagoCastBlink 0.72s ease-in-out infinite !important;}";
  document.head.appendChild(styleEl);

  var state = {
    hasBait: false, sizeKey: "sm", rRatio: 0.0044, amount: 0, hoverIdx: 3,
    isAnimating: false, holdRod75: false, handOffsetX: 0, handOffsetY: 0,
    closeTimer: null, animId: null, rodLockId: null
  };

  window.TanagoBait = {
    getState: function () { return { hasBait: state.hasBait, sizeKey: state.sizeKey, amount: state.amount }; },
    consume: function (val) {
      if (!state.hasBait) return;
      state.amount = Math.max(0, state.amount - (typeof val === "number" ? val : 25));
      if (state.amount <= 0) state.hasBait = false;
    }
  };
  var rodCache = { ready: false, cvs: null, drawW: 0, drawH: 0, pivotX: 0, pivotY: 0 };
  (function initRodCache() {
    var STAGE_W = 960, STAGE_H = 540;
    var aImg = new Image();
    aImg.onload = function () {
      var aScale = (STAGE_H * 0.448) / Math.max(1, aImg.naturalHeight);
      var aW = Math.max(1, Math.round(aImg.naturalWidth * aScale)), aH = Math.max(1, Math.round(STAGE_H * 0.448));
      var drawX = STAGE_W * 0.165, drawY = STAGE_H - STAGE_H * 0.072 - aH;
      rodCache.pivotX = drawX + aW * 0.822;
      rodCache.pivotY = drawY + aH * 0.432;
      var hImg = new Image();
      hImg.onload = function () {
        var s = STAGE_H / Math.max(1, hImg.naturalHeight), w = Math.max(1, Math.round(hImg.naturalWidth * s)), h = STAGE_H;
        var c = document.createElement("canvas"); c.width = w; c.height = h;
        var cx = c.getContext("2d"); cx.drawImage(hImg, 0, 0, w, h);
        var id = cx.getImageData(0, 0, w, h), dt = id.data, minX = w, minY = h, maxX = 0, maxY = 0, found = false;
        for (var i = 0; i < w * h; i++) {
          var p = i * 4, r = dt[p], g = dt[p + 1], b = dt[p + 2], diff = Math.max(r, g, b) - Math.min(r, g, b), minC = Math.min(r, g, b);
          if (minC >= 236 && diff <= 14) dt[p + 3] = 0;
          else if (minC >= 215 && diff <= 18) dt[p + 3] = Math.round(255 * Math.max(0, Math.min(1, (236 - minC) / 21)));
          if (dt[p + 3] > 20) { var ix = i % w, iy = (i - ix) / w; if (ix < minX) minX = ix; if (ix > maxX) maxX = ix; if (iy < minY) minY = iy; if (iy > maxY) maxY = iy; found = true; }
        }
        cx.putImageData(id, 0, 0);
        if (found && maxX > minX && maxY > minY) {
          var tx = Math.max(0, minX - 2), ty = Math.max(0, minY - 2), tw = Math.min(w - tx, maxX - minX + 5), th = Math.min(h - ty, maxY - minY + 5);
          var tc = document.createElement("canvas"); tc.width = tw; tc.height = th; tc.getContext("2d").drawImage(c, tx, ty, tw, th, 0, 0, tw, th);
          rodCache.cvs = tc; rodCache.drawW = STAGE_W * 0.20; rodCache.drawH = rodCache.drawW * (th / Math.max(1, tw)); rodCache.ready = true;
        }
      };
      hImg.src = "08hand01.jpg?v=20270102a";
    };
    aImg.src = "00basemen.jpg?v=20270102a";
  })();

  function drawHandRodAngle(deg) {
    if (!handRodCanvas || !rodCache.ready) return;
    handRodCanvas.width = 960; handRodCanvas.height = 540;
    var ctx = handRodCanvas.getContext("2d");
    ctx.clearRect(0, 0, 960, 540);
    ctx.save();
    ctx.translate(rodCache.pivotX, rodCache.pivotY);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.drawImage(rodCache.cvs, -rodCache.drawW * 0.012, -rodCache.drawH * 0.155, rodCache.drawW, rodCache.drawH);
    ctx.restore();
  }

  function startRod75Loop() {
    if (state.rodLockId) return;
    function loop() {
      var isBaitOpen = roundSubWindow.classList.contains("is-open") && baitBtn.classList.contains("is-active");
      if (isBaitOpen || state.holdRod75) {
        drawHandRodAngle(-75);
        state.rodLockId = requestAnimationFrame(loop);
      } else {
        state.rodLockId = null;
        drawHandRodAngle(0);
      }
    }
    state.rodLockId = requestAnimationFrame(loop);
  }

  var sprites = { ready: false, leftCvs: null, rightCvs: null, w: 0, h: 0, splitX: 0 };

  function buildMaskedSprites(img) {
    var w = img.naturalWidth || 720, h = img.naturalHeight || 540;
    var srcCvs = document.createElement("canvas");
    srcCvs.width = w; srcCvs.height = h;
    var ctx = srcCvs.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    var imgData = ctx.getImageData(0, 0, w, h), d = imgData.data;

    var visited = new Uint8Array(w * h), queue = new Int32Array(w * h), head = 0, tail = 0;
    function pushIfBg(x, y) {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      var idx = y * w + x;
      if (visited[idx]) return;
      var p = idx * 4;
      if (d[p] >= 244 && d[p + 1] >= 244 && d[p + 2] >= 244) { visited[idx] = 1; queue[tail++] = idx; }
    }
    for (var x = 0; x < w; x++) { pushIfBg(x, 0); pushIfBg(x, h - 1); }
    for (var y = 0; y < h; y++) { pushIfBg(0, y); pushIfBg(w - 1, y); }
    while (head < tail) {
      var cur = queue[head++], cx = cur % w, cy = (cur - cx) / w;
      pushIfBg(cx - 1, cy); pushIfBg(cx + 1, cy); pushIfBg(cx, cy - 1); pushIfBg(cx, cy + 1);
    }

    for (var i = 0; i < w * h; i++) {
      if (visited[i]) {
        d[i * 4 + 3] = 0;
      } else {
        var ix = i % w, iy = (i - ix) / w;
        var nearBg = (ix > 0 && visited[i - 1]) || (ix < w - 1 && visited[i + 1]) || (iy > 0 && visited[i - w]) || (iy < h - 1 && visited[i + w]);
        if (nearBg) {
          var p = i * 4, lum = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
          var a = Math.max(0.18, Math.min(1, (255 - lum) / 72));
          d[p] = Math.max(0, Math.min(255, Math.round((d[p] - 255 * (1 - a)) / a)));
          d[p + 1] = Math.max(0, Math.min(255, Math.round((d[p + 1] - 255 * (1 - a)) / a)));
          d[p + 2] = Math.max(0, Math.min(255, Math.round((d[p + 2] - 255 * (1 - a)) / a)));
          d[p + 3] = Math.round(a * 255);
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);

    var splitX = Math.round(w * 0.392);
    var lCvs = document.createElement("canvas");
    lCvs.width = splitX; lCvs.height = h;
    lCvs.getContext("2d").drawImage(srcCvs, 0, 0, splitX, h, 0, 0, splitX, h);

    var rW = w - splitX;
    var rCvs = document.createElement("canvas");
    rCvs.width = rW; rCvs.height = h;
    rCvs.getContext("2d").drawImage(srcCvs, splitX, 0, rW, h, 0, 0, rW, h);

    sprites = { ready: true, leftCvs: lCvs, rightCvs: rCvs, w: w, h: h, splitX: splitX };
    renderBaitCanvas();
  }

  var esaImg = new Image();
  esaImg.onload = function () { buildMaskedSprites(esaImg); };
  esaImg.src = "08esa.jpg?v=20270102a";
  var stageEl = null, canvasEl = null, colEls = new Array(), hintEl = null;

  function renderBaitCanvas() {
    if (!canvasEl || !stageEl) return;
    var rect = stageEl.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    var cw = Math.max(200, Math.round((rect.width || 320) * dpr)), ch = Math.max(200, Math.round((rect.height || 320) * dpr));
    if (canvasEl.width !== cw || canvasEl.height !== ch) { canvasEl.width = cw; canvasEl.height = ch; }
    var ctx = canvasEl.getContext("2d");
    ctx.clearRect(0, 0, cw, ch);

    var pType = "pool";
    try { pType = sessionStorage.getItem("tanago_point_type") || "pool"; } catch (e) {}
    ctx.fillStyle = BG_COLORS[pType] || BG_COLORS.default;
    ctx.fillRect(0, 0, cw, ch);

    if (!sprites.ready) return;
    var drawW = cw * 0.96, drawH = drawW * (sprites.h / sprites.w);
    var baseX = (cw - drawW) * 0.5, baseY = ch - drawH * 0.94;
    var splitDrawX = baseX + drawW * (sprites.splitX / sprites.w);
    var rightDrawW = drawW - drawW * (sprites.splitX / sprites.w);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(sprites.leftCvs, baseX, baseY, splitDrawX - baseX, drawH);

    var rx = splitDrawX + state.handOffsetX * drawW, ry = baseY + state.handOffsetY * drawH;
    ctx.drawImage(sprites.rightCvs, rx, ry, rightDrawW, drawH);

    if (state.hasBait) {
      var tipX = rx + rightDrawW * 0.032, tipY = ry + drawH * 0.312;
      var rad = Math.max(1.6 * dpr, drawW * state.rRatio);
      ctx.save();
      ctx.beginPath();
      ctx.arc(tipX, tipY, rad, 0, Math.PI * 2);
      ctx.fillStyle = "#f7f1df";
      ctx.fill();
      ctx.lineWidth = Math.max(0.8 * dpr, rad * 0.22);
      ctx.strokeStyle = "#cfc3a5";
      ctx.stroke();
      ctx.restore();
    }
  }

  function updateZoneHighlight(idx) {
    state.hoverIdx = Math.max(0, Math.min(3, idx));
    for (var i = 0; i < colEls.length; i++) colEls[i].classList.toggle("is-hover", i === state.hoverIdx);
  }

  function getNormalizedX(clientX, clientY) {
    var rect = stageEl.getBoundingClientRect();
    if (window.innerHeight > window.innerWidth) {
      return Math.max(0, Math.min(0.999, (clientY - rect.top) / Math.max(1, rect.height)));
    }
    return Math.max(0, Math.min(0.999, (clientX - rect.left) / Math.max(1, rect.width)));
  }

  function startBaitAttachSequence(zoneIdx) {
    if (state.isAnimating) return;
    state.isAnimating = true;
    state.hasBait = false;
    var z = ZONES[zoneIdx] || ZONES[3];
    state.sizeKey = z.key; state.rRatio = z.rRatio;
    if (hintEl) hintEl.textContent = z.label + "サイズを付けています…";

    var t0 = performance.now(), durLeft = 220, durArc = 260, durBack = 240, total = durLeft + durArc + durBack;
    function step(now) {
      var el = now - t0;
      if (el < durLeft) {
        var e1 = 1 - Math.pow(1 - el / durLeft, 2);
        state.handOffsetX = -0.0375 * e1; state.handOffsetY = -0.01 * e1;
      } else if (el < durLeft + durArc) {
        var p2 = (el - durLeft) / durArc, ang = p2 * Math.PI;
        state.handOffsetX = -0.0375 - Math.sin(ang) * 0.018;
        state.handOffsetY = -0.01 + Math.sin(ang * 2) * 0.018;
        if (p2 >= 0.55 && !state.hasBait) { state.hasBait = true; state.amount = 100; }
      } else if (el < total) {
        var p3 = (el - durLeft - durArc) / durBack;
        var e3 = p3 < 0.5 ? 2 * p3 * p3 : 1 - Math.pow(-2 * p3 + 2, 2) / 2;
        state.handOffsetX = -0.0375 * (1 - e3); state.handOffsetY = -0.01 * (1 - e3);
      } else {
        state.handOffsetX = 0; state.handOffsetY = 0; state.hasBait = true; state.amount = 100;
        state.holdRod75 = true;
        renderBaitCanvas();
        if (hintEl) hintEl.textContent = z.label + "サイズ完了！";
        state.closeTimer = setTimeout(function () {
          state.isAnimating = false;
          if (baitBtn.classList.contains("is-active")) baitBtn.click();
          if (castRigBtn) {
            if (castRigLabel) castRigLabel.textContent = "仕掛け振込み";
            castRigBtn.classList.add("is-cast-blink");
          }
        }, 1000);
        return;
      }
      renderBaitCanvas();
      state.animId = requestAnimationFrame(step);
    }
    state.animId = requestAnimationFrame(step);
  }

  function mountBaitUI() {
    if (state.closeTimer) { clearTimeout(state.closeTimer); state.closeTimer = null; }
    if (state.animId) { cancelAnimationFrame(state.animId); state.animId = null; }
    state.isAnimating = false; state.handOffsetX = 0; state.handOffsetY = 0;
    roundSubWindow.classList.add("is-bait-mode");

    roundSubWindowBody.innerHTML = "";
    stageEl = document.createElement("div");
    stageEl.className = "bait-stage";
    canvasEl = document.createElement("canvas");
    canvasEl.className = "bait-canvas";
    stageEl.appendChild(canvasEl);

    var guideEl = document.createElement("div");
    guideEl.className = "bait-guide-lines";
    colEls = new Array();
    for (var i = 0; i < ZONES.length; i++) {
      var col = document.createElement("div");
      col.className = "bait-guide-col bait-zone-col" + (i === state.hoverIdx ? " is-hover" : "");
      var lbl = document.createElement("span");
      lbl.className = "bait-zone-label";
      lbl.textContent = ZONES[i].label;
      col.appendChild(lbl);
      guideEl.appendChild(col);
      colEls.push(col);
    }
    stageEl.appendChild(guideEl);

    hintEl = document.createElement("div");
    hintEl.className = "bait-hint";
    hintEl.innerHTML = "特大･大･中･小から選び、<br />縦にスライドしよう！";
    stageEl.appendChild(hintEl);

    var isSliding = false;
    stageEl.addEventListener("pointerdown", function (e) {
      if (state.isAnimating) return;
      isSliding = true;
      var nx = getNormalizedX(e.clientX, e.clientY);
      updateZoneHighlight(Math.floor(nx * 4));
      state.handOffsetX = (nx - 0.75) * 0.03;
      renderBaitCanvas();
    });
    stageEl.addEventListener("pointermove", function (e) {
      if (!isSliding || state.isAnimating) return;
      var nx = getNormalizedX(e.clientX, e.clientY);
      updateZoneHighlight(Math.floor(nx * 4));
      state.handOffsetX = (nx - 0.75) * 0.03;
      renderBaitCanvas();
    });
    stageEl.addEventListener("pointerup", function (e) {
      if (!isSliding || state.isAnimating) return;
      isSliding = false;
      var nx = getNormalizedX(e.clientX, e.clientY);
      var idx = Math.floor(nx * 4);
      updateZoneHighlight(idx);
      startBaitAttachSequence(idx);
    });
    stageEl.addEventListener("pointercancel", function () { isSliding = false; });

    roundSubWindowBody.appendChild(stageEl);
    requestAnimationFrame(renderBaitCanvas);
  }

  function syncWindowState() {
    var isBaitOpen = roundSubWindow.classList.contains("is-open") && baitBtn.classList.contains("is-active");
    if (isBaitOpen) {
      startRod75Loop();
      mountBaitUI();
    } else {
      roundSubWindow.classList.remove("is-bait-mode");
      if (state.closeTimer) { clearTimeout(state.closeTimer); state.closeTimer = null; }
      if (state.animId) { cancelAnimationFrame(state.animId); state.animId = null; }
      state.isAnimating = false;
      if (stageEl && stageEl.parentNode === roundSubWindowBody) roundSubWindowBody.innerHTML = "";
    }
  }

  var observer = new MutationObserver(syncWindowState);
  observer.observe(roundSubWindow, { attributes: true, attributeFilter: ["class"] });
  observer.observe(baitBtn, { attributes: true, attributeFilter: ["class"] });

  if (castRigBtn) {
    castRigBtn.addEventListener("click", function () {
      castRigBtn.classList.remove("is-cast-blink");
      state.holdRod75 = false;
    });
  }
});
