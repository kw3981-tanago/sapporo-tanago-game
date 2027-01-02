/* タックル変更モード（?mode=tackle）専用ウィザード補助 */
document.addEventListener("DOMContentLoaded", () => {
  const isTackleMode = (() => {
    try {
      return new URLSearchParams(window.location.search).get("mode") === "tackle";
    } catch (e) {
      return false;
    }
  })();

  if (!isTackleMode) return;

  const STEPS = [
    { key: "rod", label: "Rod【竿】", stepText: "（1 / 3）", defaultId: "susuki_rod" },
    { key: "rig", label: "Rig Style【仕掛け】", stepText: "（2 / 3）", defaultId: "ren_shimo" },
    { key: "hook", label: "Hook【釣針】", stepText: "（3 / 3）", defaultId: "shinhan" }
  ];

  function returnToGame() {
    try { sessionStorage.removeItem("tanago_change_tackle"); } catch (e) {}
    window.location.href = "08game.html?v=20270102c";
  }

  function openCarouselItemByLabel(labelPrefix, onOpened) {
    const items = document.querySelectorAll(".carousel-item");
    for (let i = 0; i < items.length; i++) {
      const lbl = items[i].querySelector(".item-label");
      if (lbl && lbl.textContent.indexOf(labelPrefix) === 0) {
        items[i].click();
        setTimeout(() => {
          const ov = document.getElementById("menuDetailOverlay");
          if (!ov || !ov.classList.contains("is-open")) items[i].click();
          if (onOpened) setTimeout(onOpened, 80);
        }, 70);
        return true;
      }
    }
    return false;
  }

  function enhanceModalForStep(stepIdx) {
    const overlay = document.getElementById("menuDetailOverlay");
    const titleEl = document.getElementById("menuDetailTitle");
    const closeBtn = document.getElementById("menuDetailClose");
    if (!overlay || !overlay.classList.contains("is-open")) return;

    const info = STEPS[stepIdx];
    if (!info) return;

    if (titleEl && titleEl.textContent.indexOf("（") === -1) {
      titleEl.textContent = info.label + " " + info.stepText;
    }

    if (closeBtn) {
      const isLast = stepIdx >= STEPS.length - 1;
      closeBtn.textContent = isLast ? "決定して釣場へ戻る ▶" : "次へ進む ▶";
      closeBtn.onclick = (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (window.TanaGoMenuUtils) {
          const cur = window.TanaGoMenuUtils.getSettings();
          if (!cur[info.key]) window.TanaGoMenuUtils.saveSetting(info.key, info.defaultId);
        }
        if (isLast) returnToGame();
        else goStep(stepIdx + 1);
      };
    }
  }

  function goStep(stepIdx) {
    const info = STEPS[stepIdx];
    if (!info) return;
    openCarouselItemByLabel(info.label, () => enhanceModalForStep(stepIdx));
  }

  const waitCarousel = setInterval(() => {
    const items = document.querySelectorAll(".carousel-item");
    if (items.length >= 8) {
      clearInterval(waitCarousel);
      setTimeout(() => goStep(0), 220);
    }
  }, 100);

  setTimeout(() => clearInterval(waitCarousel), 5000);
});
