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
  let singleSpawnTimer = 1200;
  let schoolSpawnTimer = 8500;
  let chaseSpawnTimer = 11000;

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

  function pickSwimYRatio() {
    const zoneRoll = Math.random();
    if (zoneRoll < 0.24) {
      return 0.025 + Math.random() * 0.075;
    }
    if (zoneRoll < 0.48) {
      return 0.89 + Math.random() * 0.065;
    }
    return 0.14 + Math.random() * 0.71;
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
      phaseOffset,
      isChase,
      chaseBurstX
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
      sex,
      dir,
      x: startX,
      yRatio,
      baseSpeed: speedRatio,
      speedRatio,
      wobbleAmp,
      wobbleFreq,
      phase: phaseOffset || Math.random() * Math.PI * 2,
      hirauchiTimer: 2.0 + Math.random() * 4.5,
      hirauchiProgress: 0,
      isHirauchi: false,
      isChase: Boolean(isChase),
      chaseBurstX: chaseBurstX || 45,
      hasBursted: false
    });
  }

  function spawnSingleFish() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const sex = Math.random() < 0.48 ? "male" : "female";
    const sizePercent = 4.1 + Math.random() * 1.4;
    const startX = dir === 1 ? -10 : 110;
    const yRatio = pickSwimYRatio();
    const speedRatio = 4.6 + Math.random() * 2.4;

    spawnFish({
      sex,
      dir,
      startX,
      yRatio,
      sizePercent,
      speedRatio,
      wobbleAmp: 0.006 + Math.random() * 0.005,
      wobbleFreq: 1.9 + Math.random() * 0.8
    });
  }

  function spawnMaleChase() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const yRatio = pickSwimYRatio();
    const baseSpeed = 7.8 + Math.random() * 2.0;
    const burstPoint = dir === 1 ? 28 + Math.random() * 25 : 72 - Math.random() * 25;

    spawnFish({
      sex: "male",
      dir,
      startX: dir === 1 ? -8 : 108,
      yRatio,
      sizePercent: 4.5,
      speedRatio: baseSpeed,
      wobbleAmp: 0.009,
      wobbleFreq: 3.4,
      isChase: true,
      chaseBurstX: burstPoint
    });

    spawnFish({
      sex: "male",
      dir,
      startX: dir === 1 ? -15 : 115,
      yRatio: Math.min(0.95, Math.max(0.025, yRatio + (Math.random() - 0.5) * 0.03)),
      sizePercent: 4.8,
      speedRatio: baseSpeed * 1.08,
      wobbleAmp: 0.01,
      wobbleFreq: 3.8,
      phaseOffset: 1.2,
      isChase: true,
      chaseBurstX: burstPoint
    });
  }

  function spawnSchool() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const baseY = 0.2 + Math.random() * 0.58;
    const baseSpeed = 5.2 + Math.random() * 1.4;

    const members = [
      { sex: "female", dx: 0, dy: 0, size: 4.2 },
      { sex: "female", dx: -4.5, dy: -0.042, size: 4.0 },
      { sex: "female", dx: -5.2, dy: 0.045, size: 4.1 },
      { sex: "male", dx: -9.5, dy: -0.015, size: 4.7 },
      { sex: "female", dx: -11.0, dy: 0.036, size: 3.9 }
    ];

    members.forEach((m, idx) => {
      const startX = dir === 1 ? -10 + m.dx : 110 - m.dx;
      const yRatio = Math.min(0.94, Math.max(0.03, baseY + m.dy));

      spawnFish({
        sex: m.sex,
        dir,
        startX,
        yRatio,
        sizePercent: m.size,
        speedRatio: baseSpeed + (Math.random() - 0.5) * 0.25,
        wobbleAmp: 0.006,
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
      if (activeFishes.length < 10) {
        spawnSingleFish();
      }
      singleSpawnTimer = 4200 + Math.random() * 3600;
    }

    chaseSpawnTimer -= dt * 1000;
    if (chaseSpawnTimer <= 0) {
      if (activeFishes.length < 11) {
        spawnMaleChase();
      }
      chaseSpawnTimer = 13000 + Math.random() * 7000;
    }

    schoolSpawnTimer -= dt * 1000;
    if (schoolSpawnTimer <= 0) {
      spawnSchool();
      schoolSpawnTimer = 17000 + Math.random() * 7000;
    }

    const stageW = stageEl.clientWidth || 1280;
    const stageH = stageEl.clientHeight || 720;

    for (let i = activeFishes.length - 1; i >= 0; i--) {
      const f = activeFishes[i];

      if (f.isChase && !f.hasBursted) {
        if ((f.dir === 1 && f.x >= f.chaseBurstX) || (f.dir === -1 && f.x <= f.chaseBurstX)) {
          f.hasBursted = true;
          f.speedRatio = f.baseSpeed * 2.15;
          f.wobbleFreq *= 1.8;
          f.isHirauchi = true;
          f.hirauchiProgress = 0;
        }
      }

      if (!f.isHirauchi) {
        f.hirauchiTimer -= dt;
        if (f.hirauchiTimer <= 0 && f.x > 12 && f.x < 88) {
          f.isHirauchi = true;
          f.hirauchiProgress = 0;
          f.hirauchiTimer = 3.5 + Math.random() * 5.0;
        }
      }

      let flashScaleY = 1;
      let flashTilt = 0;
      let flashBrightness = 1;

      if (f.isHirauchi) {
        f.hirauchiProgress += dt / 0.34;
        if (f.hirauchiProgress >= 1) {
          f.isHirauchi = false;
          f.hirauchiProgress = 0;
        } else {
          const pulse = Math.sin(f.hirauchiProgress * Math.PI);
          flashScaleY = 1 - pulse * 0.48;
          flashTilt = pulse * 24 * f.dir;
          flashBrightness = 1 + pulse * 0.65;
        }
      }

      f.x += f.dir * f.speedRatio * dt;
      f.phase += f.wobbleFreq * dt;

      const px = (f.x / 100) * stageW;
      const py = (f.yRatio + Math.sin(f.phase) * f.wobbleAmp) * stageH;
      const tiltDeg = Math.cos(f.phase) * 3.5 * f.dir + flashTilt;
      const scaleX = f.dir === 1 ? 1 : -1;

      f.el.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${scaleX}, ${flashScaleY}) rotate(${tiltDeg}deg)`;
      f.el.style.filter =
        flashBrightness > 1.02
          ? `brightness(${flashBrightness.toFixed(2)}) drop-shadow(0 0 4px rgba(255, 255, 255, 0.85))`
          : "drop-shadow(0 2px 3px rgba(0, 0, 0, 0.08))";

      if ((f.dir === 1 && f.x > 118) || (f.dir === -1 && f.x < -18)) {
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
