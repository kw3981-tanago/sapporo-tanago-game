document.addEventListener("DOMContentLoaded", function () {
  var poolStage = document.getElementById("poolStage");
  var bgImage = document.getElementById("bgImage");
  var hudCountText = document.getElementById("hudCountText");
  if (!poolStage) return;

  var SEASON_FILTERS = {
    4: "saturate(0.92) brightness(1.04) hue-rotate(4deg)",
    5: "saturate(1.12) brightness(1.03) hue-rotate(-3deg)",
    6: "saturate(1.18) brightness(1.01) hue-rotate(-5deg)",
    7: "saturate(1.24) contrast(1.04) brightness(0.99) hue-rotate(-6deg)",
    8: "saturate(1.22) contrast(1.05) brightness(0.98) hue-rotate(-2deg)",
    9: "saturate(1.10) brightness(1.00) hue-rotate(-14deg)",
    10: "saturate(1.16) brightness(0.98) hue-rotate(-26deg)",
    11: "saturate(0.76) contrast(1.04) brightness(0.95) hue-rotate(-18deg)"
  };

  var styleEl = document.createElement("style");
  styleEl.textContent =
    ".season-semi-hud{position:absolute;top:0;left:56%;transform:translateX(-50%);width:min(16vw,28.5dvh);height:min(8vw,14.25dvh);border-radius:0 0 999px 999px;background:rgba(255,255,255,0.70);z-index:21;display:flex;align-items:center;justify-content:center;pointer-events:none;}" +
    ".season-semi-text{font-family:'Noto Sans JP',sans-serif;font-weight:700;font-size:min(3.5vw,6.2dvh);color:#161412;mix-blend-mode:multiply;line-height:1;margin-top:-6%;letter-spacing:0.04em;white-space:nowrap;}" +
    ".season-fx-canvas{position:absolute;inset:0;width:100%;height:100%;z-index:32;pointer-events:none;display:none;}" +
    ".season-fx-banner{position:absolute;top:44%;left:50%;transform:translate(-50%,-50%);z-index:33;text-align:center;pointer-events:none;display:none;}" +
    ".season-fx-title{font-family:'Noto Sans JP',sans-serif;font-weight:700;font-size:min(4.8vw,8.5dvh);color:#ffffff;background:#161412;padding:0.24em 0.75em;letter-spacing:0.08em;box-shadow:0 8px 24px rgba(0,0,0,0.45);}" +
    ".season-fx-sub{margin-top:0.5em;font-family:'Noto Sans JP',sans-serif;font-weight:700;font-size:min(2.2vw,3.9dvh);color:#161412;background:rgba(255,255,255,0.92);padding:0.22em 0.8em;letter-spacing:0.06em;}" +
    ".season-blackout{position:absolute;inset:0;background:#000000;opacity:0;z-index:34;pointer-events:none;transition:opacity 0.55s ease;}" +
    ".season-blackout.is-dark{opacity:1;}" +
    "@media (orientation:portrait){.season-semi-hud{width:min(16dvh,28.5vw);height:min(8dvh,14.25vw);}.season-semi-text{font-size:min(3.5dvh,6.2vw);}.season-fx-title{font-size:min(4.8dvh,8.5vw);}.season-fx-sub{font-size:min(2.2dvh,3.9vw);}}";
  document.head.appendChild(styleEl);

  var semiHud = document.createElement("div");
  semiHud.className = "season-semi-hud";
  var semiText = document.createElement("span");
  semiText.className = "season-semi-text";
  semiHud.appendChild(semiText);
  poolStage.appendChild(semiHud);

  var fxCanvas = document.createElement("canvas");
  fxCanvas.className = "season-fx-canvas";
  poolStage.appendChild(fxCanvas);

  var fxBanner = document.createElement("div");
  fxBanner.className = "season-fx-banner";
  var fxTitle = document.createElement("div");
  fxTitle.className = "season-fx-title";
  fxTitle.textContent = "つ抜け達成！";
  var fxSub = document.createElement("div");
  fxSub.className = "season-fx-sub";
  fxBanner.appendChild(fxTitle);
  fxBanner.appendChild(fxSub);
  poolStage.appendChild(fxBanner);

  var blackoutEl = document.createElement("div");
  blackoutEl.className = "season-blackout";
  poolStage.appendChild(blackoutEl);
  var currentMonth = 4;
  try {
    var savedM = parseInt(sessionStorage.getItem("tanago_season_month") || "4", 10);
    if (!Number.isNaN(savedM) && savedM >= 4 && savedM <= 11) currentMonth = savedM;
  } catch (e) {}

  var isTransitioning = false;
  var lastClearedMonth = 0;

  function applySeasonVisuals(month) {
    currentMonth = Math.max(4, Math.min(11, month));
    semiText.textContent = currentMonth + "月";
    if (bgImage) {
      bgImage.style.transition = "filter 0.6s ease";
      bgImage.style.filter = SEASON_FILTERS[currentMonth] || SEASON_FILTERS[4];
    }
    try { sessionStorage.setItem("tanago_season_month", String(currentMonth)); } catch (e) {}
  }

  function runEijinCelebration(nextMonth, onDone) {
    var COLORS = ["#00c2e0", "#ffd400", "#ff3e8a", "#00d084", "#ff7a00", "#ffffff", "#3b82f6"];
    var SHAPES = ["circle", "ring", "triangle", "scurve"];
    var W = 960, H = 540;
    fxCanvas.width = W; fxCanvas.height = H;
    fxCanvas.style.display = "block";
    fxBanner.style.display = "block";
    fxSub.textContent = currentMonth + "月 クリア → " + nextMonth + "月へ";

    var items = new Array();
    for (var i = 0; i < 68; i++) {
      items.push({
        x: Math.random() * W,
        y: H + 30 + Math.random() * 180,
        vx: (Math.random() - 0.5) * 3.4,
        vy: -(2.8 + Math.random() * 4.6),
        size: 10 + Math.random() * 22,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.09,
        color: COLORS[i % COLORS.length],
        shape: SHAPES[i % SHAPES.length]
      });
    }

    var ctx = fxCanvas.getContext("2d");
    var t0 = performance.now(), dur = 2100;
    function frame(now) {
      var el = now - t0;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < items.length; i++) {
        var p = items[i];
        p.x += p.vx; p.y += p.vy; p.rot += p.vrot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.strokeStyle = p.color;
        ctx.fillStyle = p.color;
        ctx.lineWidth = 3.2;
        if (p.shape === "circle") {
          ctx.beginPath(); ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2); ctx.fill();
        } else if (p.shape === "ring") {
          ctx.beginPath(); ctx.arc(0, 0, p.size * 0.52, 0, Math.PI * 2); ctx.stroke();
        } else if (p.shape === "triangle") {
          var r = p.size * 0.62;
          ctx.beginPath();
          ctx.moveTo(0, -r); ctx.lineTo(r * 0.86, r * 0.5); ctx.lineTo(-r * 0.86, r * 0.5);
          ctx.closePath(); ctx.fill();
        } else {
          var s = p.size * 0.7;
          ctx.beginPath();
          ctx.moveTo(-s, -s * 0.5);
          ctx.bezierCurveTo(0, -s * 1.1, 0, s * 0.1, s, -s * 0.4);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (el < dur) {
        requestAnimationFrame(frame);
      } else {
        blackoutEl.classList.add("is-dark");
        setTimeout(function () {
          fxCanvas.style.display = "none";
          fxBanner.style.display = "none";
          applySeasonVisuals(nextMonth);
          if (onDone) onDone();
          setTimeout(function () {
            blackoutEl.classList.remove("is-dark");
            isTransitioning = false;
          }, 260);
        }, 620);
      }
    }
    requestAnimationFrame(frame);
  }

  function triggerTsunuke() {
    if (isTransitioning) return;
    isTransitioning = true;
    lastClearedMonth = currentMonth;
    var nextM = currentMonth < 11 ? currentMonth + 1 : 11;
    runEijinCelebration(nextM, function () {
      try { sessionStorage.setItem("tanago_count", "0"); } catch (e) {}
    });
  }

  window.TanagoSeason = {
    getMonth: function () { return currentMonth; },
    setMonth: function (m) { applySeasonVisuals(m); },
    triggerTsunuke: triggerTsunuke
  };

  applySeasonVisuals(currentMonth);

  if (hudCountText) {
    var countObs = new MutationObserver(function () {
      if (isTransitioning || lastClearedMonth === currentMonth) return;
      var m = (hudCountText.textContent || "").match(/(\d+)/);
      if (m && parseInt(m[1], 10) >= 10) triggerTsunuke();
    });
    countObs.observe(hudCountText, { childList: true, characterData: true, subtree: true });
  }
});
