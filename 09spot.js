(function loadNotoSansJP() {
  const sub = "fonts";
  const dom = "googleapis.com";
  const path = "/css2?family=Noto+Sans+JP:wght@400;700&display=swap";
  if (!document.querySelector('link[href*="Noto+Sans+JP"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://" + sub + "." + dom + path;
    document.head.appendChild(link);
  }
})();

document.addEventListener("DOMContentLoaded", () => {
  const spotGrid = document.getElementById("spotGrid");
  const spotBackBtn = document.getElementById("spotBackBtn");
  const modalOverlay = document.getElementById("spotModalOverlay");
  const modalTitle = document.getElementById("spotModalTitle");
  const modalClose = document.getElementById("spotModalClose");
  const modeButtons = document.querySelectorAll(".spot-mode-btn");

  let isNavigating = false;
  let selectedSpotId = "barato";

  const SPOTS = [
    { id: "barato", name: "茨戸川", tag: "実釣テスト開放中", img: "barato.jpg", active: true },
    { id: "empty_2", name: "", tag: "", img: "", active: false },
    { id: "empty_3", name: "", tag: "", img: "", active: false },
    { id: "empty_4", name: "", tag: "", img: "", active: false },
    { id: "empty_5", name: "", tag: "", img: "", active: false },
    { id: "empty_6", name: "", tag: "", img: "", active: false }
  ];

  function openSpotModal(spot) {
    if (!modalOverlay || isNavigating) return;
    selectedSpotId = spot.id;
    if (modalTitle) {
      modalTitle.textContent = spot.name + "（ポイントマップ・モード選択）";
    }
    modalOverlay.classList.add("is-open");
    modalOverlay.setAttribute("aria-hidden", "false");
  }

  function closeSpotModal() {
    if (!modalOverlay) return;
    modalOverlay.classList.remove("is-open");
    modalOverlay.setAttribute("aria-hidden", "true");
  }

  if (spotGrid) {
    SPOTS.forEach((spot) => {
      const card = document.createElement("div");
      card.className = "spot-card" + (spot.active ? "" : " is-empty");
      if (spot.active) {
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");

        const thumbWrap = document.createElement("div");
        thumbWrap.className = "spot-card-thumb-wrap";
        const img = document.createElement("img");
        img.className = "spot-card-thumb";
        img.src = spot.img;
        img.alt = spot.name;
        thumbWrap.appendChild(img);
        card.appendChild(thumbWrap);

        const footer = document.createElement("div");
        footer.className = "spot-card-footer";
        const nameEl = document.createElement("span");
        nameEl.className = "spot-card-name";
        nameEl.textContent = spot.name;
        const tagEl = document.createElement("span");
        tagEl.className = "spot-card-tag";
        tagEl.textContent = spot.tag;
        footer.appendChild(nameEl);
        footer.appendChild(tagEl);
        card.appendChild(footer);

        card.addEventListener("click", () => openSpotModal(spot));
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openSpotModal(spot);
          }
        });
      }
      spotGrid.appendChild(card);
    });
  }

  if (spotBackBtn) {
    spotBackBtn.addEventListener("click", () => {
      if (isNavigating) return;
      isNavigating = true;
      window.location.href = "menu.html";
    });
  }

  if (modalClose) {
    modalClose.addEventListener("click", closeSpotModal);
  }

  if (modalOverlay) {
    modalOverlay.addEventListener("click", (e) => {
      if (e.target === modalOverlay) closeSpotModal();
    });
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isNavigating) return;
      isNavigating = true;
      const mode = btn.getAttribute("data-mode") || "infinite";
      try {
        sessionStorage.setItem("tanago_spot", selectedSpotId);
        sessionStorage.setItem("tanago_mode", mode);
      } catch (e) {}
      window.location.href = "08game.html";
    });
  });

  const lockViewport = () => {
    if (window.scrollY !== 0) window.scrollTo(0, 0);
  };
  window.addEventListener("load", () => setTimeout(lockViewport, 50));
  window.addEventListener("resize", lockViewport);
  window.addEventListener("orientationchange", () => setTimeout(lockViewport, 120));
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
});
