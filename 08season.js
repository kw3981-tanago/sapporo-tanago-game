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
