/* タックル変更モード（?mode=tackle / sessionStorage）専用自動ウィザード制御 */
document.addEventListener("DOMContentLoaded", () => {
  const isTackleMode = (() => {
    try {
      const q = new URLSearchParams(window.location.search).get("mode") === "tackle";
      const s = sessionStorage.getItem("tanago_change_tackle") === "1";
      return q || s;
    } catch (e) {
      return false;
    }
  })();

  if (!isTackleMode) return;

  try {
    sessionStorage.setItem("tanago_change_tackle", "1");
    const raw = sessionStorage.getItem("tanago_settings");
    const saved = raw ? JSON.parse(raw) || {} : {};
    if (window.TanaGoMenuUtils) {
      window.TanaGoMenuUtils.saveSetting("gender", saved.gender || "male");
      window.TanaGoMenuUtils.saveSetting("costume", saved.costume || "kinari_tee");
    }
  } catch (e) {}

  const STEPS = [
    { key: "rod", label: "Rod【竿】", stepText: "（1 / 3）", defaultId: "susuki_rod" },
    { key: "rig", label: "Rig Style【仕掛け】", stepText: "（2 / 3）", defaultId: "ren_shimo" },
    { key: "hook", label: "Hook【釣針】", stepText: "（3 / 3）", defaultId: "shinhan" }
  ];

  let currentStep = 0;

  function returnToGame() {
    try {
      sessionStorage.removeItem("tanago_change_tackle");
    } catch (e) {}
    window.location.href = "08game.html?v=20270102a";
  }

  function clickCarouselItemByLabel(labelPrefix) {
    const items = document.querySelectorAll(".carousel-item");
    for (let i = 0; i < items.length; i++) {
      const lbl = items[i].querySelector(".item-label");
      if (lbl && lbl.textContent.indexOf(labelPrefix) === 0) {
        items[i].click();
        setTimeout(() => items[i].click(), 60);
        return true;
      }
    }
    return false;
  }

  function enhanceModalForStep(stepIdx) {
    const overlay = document.getElementById("menuDetailOverlay");
    const titleEl = document.getElementById("menuDetailTitle");
    const closeBtn = document.getElementById("menuDetailClose");
    const bodyEl = document.getElementById("menuDetailBody");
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
          if (!cur[info.key]) {
            window.TanaGoMenuUtils.saveSetting(info.key, info.defaultId);
          }
        }
        if (isLast) {
          returnToGame();
        } else {
          goStep(stepIdx + 1);
        }
      };
    }

    if (bodyEl) {
      const cards = bodyEl.querySelectorAll(".equip-card:not(.is-locked)");
      cards.forEach((card) => {
        if (card.dataset.tackleHooked) return;
        card.dataset.tackleHooked = "1";
        card.addEventListener("click", () => {
          setTimeout(() => {
            if (stepIdx >= STEPS.length - 1) {
              returnToGame();
            } else {
              goStep(stepIdx + 1);
            }
          }, 380);
        });
      });
    }
  }

  function goStep(stepIdx) {
    currentStep = stepIdx;
    const info = STEPS[stepIdx];
    if (!info) return;
    clickCarouselItemByLabel(info.label);
    setTimeout(() => enhanceModalForStep(stepIdx), 120);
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

  /* 2. 実釣画面「竿･仕掛け他を変更」からの遷移（?mode=tackle）時：Rod(1/3)→Rig(2/3)→Hook(3/3)自動起動 */
  if (!isTackleMode) return;

  try {
    sessionStorage.setItem("tanago_change_tackle", "1");
    const raw = sessionStorage.getItem("tanago_settings");
    const saved = raw ? JSON.parse(raw) || {} : {};
    if (window.TanaGoMenuUtils) {
      window.TanaGoMenuUtils.saveSetting("gender", saved.gender || "male");
      window.TanaGoMenuUtils.saveSetting("costume", saved.costume || "kinari_tee");
    }
  } catch (e) {}

  const STEPS = [
    { key: "rod", label: "Rod【竿】", stepText: "（1 / 3）", defaultId: "susuki_rod" },
    { key: "rig", label: "Rig Style【仕掛け】", stepText: "（2 / 3）", defaultId: "ren_shimo" },
    { key: "hook", label: "Hook【釣針】", stepText: "（3 / 3）", defaultId: "shinhan" }
  ];

  function returnToGame() {
    try { sessionStorage.removeItem("tanago_change_tackle"); } catch (e) {}
    window.location.href = "08game.html?v=20270102c";
  }

  function enhanceModalForStep(stepIdx) {
    const overlay = document.getElementById("menuDetailOverlay");
    const titleEl = document.getElementById("menuDetailTitle");
    const closeBtn = document.getElementById("menuDetailClose");
    const bodyEl = document.getElementById("menuDetailBody");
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

    if (bodyEl) {
      const cards = bodyEl.querySelectorAll(".equip-card:not(.is-locked)");
      cards.forEach((card) => {
        if (card.dataset.tackleHooked) return;
        card.dataset.tackleHooked = "1";
        card.addEventListener("click", () => {
          setTimeout(() => {
            if (stepIdx >= STEPS.length - 1) returnToGame();
            else goStep(stepIdx + 1);
          }, 380);
        });
      });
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
