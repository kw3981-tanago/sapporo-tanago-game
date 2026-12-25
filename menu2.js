document.addEventListener("DOMContentLoaded", () => {
  const fishLayer = document.getElementById("bgFishLayer");
  const stageEl = document.querySelector(".stage");
  if (!fishLayer || !stageEl || !window.TanaGoMenuUtils) return;

  const fishAssets = {
    male: null,
    female: null
  };

  const activeFishes = [];
  let lastTime = performance.now();
  let singleSpawnTimer = 1500;
  let schoolSpawnTimer = 9000;

  function loadFishAssets(onReady) {
    let loaded = 0;
    const checkDone = () => {
      loaded += 1;
      if (loaded >= 2) onReady();
    };

    window.TanaGoMenuUtils.createTransparentImage("image_a9c32517-1.jpg", 232, (url) => {
      fishAssets.male = url;
      checkDone();
    });

    window.TanaGoMenuUtils.createTransparentImage("tanago_female.jpg", 232, (url) => {
      fishAssets.female = url;
      checkDone();
    });
  }

  function spawnFish(options) {
    const {
      sex,
      dir,
      startX,
      yRatio,
      sizePercent,
      speedRatio,
      wobbleAmp,
      wobbleFreq,
      phaseOffset
    } = options;

    const src = sex === "male" ? fishAssets.male : fishAssets.female;
    if (!src) return;

    const el = document.createElement("img");
    el.src = src;
    el.alt = "";
    el.className = "bg-tanago";
    el.style.width = `${sizePercent}%`;
    fishLayer.appendChild(el);

    activeFishes.push({
      el,
      dir,
      x: startX,
      yRatio,
      speedRatio,
      wobbleAmp,
      wobbleFreq,
      phase: phaseOffset || Math.random() * Math.PI * 2
    });
  }

  function spawnSingleFish() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const sex = Math.random() < 0.45 ? "male" : "female";
    const sizePercent = 4.2 + Math.random() * 1.4;
    const startX = dir === 1 ? -10 : 110;
    const yRatio = 0.14 + Math.random() * 0.72;
    const speedRatio = 4.5 + Math.random() * 2.2;

    spawnFish({
      sex,
      dir,
      startX,
      yRatio,
      sizePercent,
      speedRatio,
      wobbleAmp: 0.008 + Math.random() * 0.006,
      wobbleFreq: 1.8 + Math.random() * 0.8
    });
  }

  function spawnSchool() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const baseY = 0.22 + Math.random() * 0.54;
    const baseSpeed = 5.2 + Math.random() * 1.4;

    const members = [
      { sex: "female", dx: 0, dy: 0, size: 4.3 },
      { sex: "female", dx: -4.5, dy: -0.045, size: 4.1 },
      { sex: "female", dx: -5.2, dy: 0.048, size: 4.2 },
      { sex: "male", dx: -9.5, dy: -0.015, size: 4.8 },
      { sex: "female", dx: -11.0, dy: 0.038, size: 4.0 }
    ];

    members.forEach((m, idx) => {
      const startX = dir === 1 ? -10 + m.dx : 110 - m.dx;
      const yRatio = Math.min(0.88, Math.max(0.12, baseY + m.dy));

      spawnFish({
        sex: m.sex,
        dir,
        startX,
        yRatio,
        sizePercent: m.size,
        speedRatio: baseSpeed + (Math.random() - 0.5) * 0.25,
        wobbleAmp: 0.007,
        wobbleFreq: 2.1,
        phaseOffset: idx * 0.9
      });
    });
  }

  function tick(now) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    singleSpawnTimer -= dt * 1000;
    if (singleSpawnTimer <= 0) {
      if (activeFishes.length < 8) {
        spawnSingleFish();
      }
      singleSpawnTimer = 5500 + Math.random() * 4500;
    }

    schoolSpawnTimer -= dt * 1000;
    if (schoolSpawnTimer <= 0) {
      spawnSchool();
      schoolSpawnTimer = 16000 + Math.random() * 7000;
    }

    const stageW = stageEl.clientWidth || 1280;
    const stageH = stageEl.clientHeight || 720;

    for (let i = activeFishes.length - 1; i >= 0; i--) {
      const f = activeFishes[i];
      f.x += f.dir * f.speedRatio * dt;
      f.phase += f.wobbleFreq * dt;

      const px = (f.x / 100) * stageW;
      const py = (f.yRatio + Math.sin(f.phase) * f.wobbleAmp) * stageH;
      const tiltDeg = Math.cos(f.phase) * 3.5 * f.dir;
      const scaleX = f.dir === 1 ? 1 : -1;

      f.el.style.transform = `translate3d(${px}px, ${py}px, 0) scaleX(${scaleX}) rotate(${tiltDeg}deg)`;

      if ((f.dir === 1 && f.x > 115) || (f.dir === -1 && f.x < -15)) {
        f.el.remove();
        activeFishes.splice(i, 1);
      }
    }

    requestAnimationFrame(tick);
  }

  loadFishAssets(() => {
    spawnSingleFish();
    lastTime = performance.now();
    requestAnimationFrame(tick);
  });
});
