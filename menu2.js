document.addEventListener("DOMContentLoaded", () => {
  const fishLayer = document.getElementById("bgFishLayer");
  const stageEl = document.querySelector(".stage");
  if (!fishLayer || !stageEl || !window.TanaGoMenuUtils) {
    if (window.TanaGoMenuLoader) {
      window.TanaGoMenuLoader.step();
      window.TanaGoMenuLoader.step();
    }
    return;
  }

  const fishAssets = {
    male: null,
    female: null
  };

  const activeFishes = [];
  let stageW = stageEl.clientWidth || 1280;
  let stageH = stageEl.clientHeight || 720;

  let lastTime = performance.now();
  let singleSpawnTimer = 1400;
  let schoolSpawnTimer = 6500;
  let chaseSpawnTimer = 8500;

  function updateStageSize() {
    stageW = stageEl.clientWidth || 1280;
    stageH = stageEl.clientHeight || 720;
  }

  window.addEventListener("resize", updateStageSize);
  window.addEventListener("orientationchange", () => {
    setTimeout(updateStageSize, 150);
  });

  function loadFishAssets(onReady) {
    let loaded = 0;
    const checkDone = () => {
      loaded += 1;
      if (window.TanaGoMenuLoader) window.TanaGoMenuLoader.step();
      if (loaded >= 2) onReady();
    };

    window.TanaGoMenuUtils.createTransparentImage("image_a9c32517-1.jpg", 232, (url) => {
      fishAssets.male = url;
      checkDone();
    }, 110);

    window.TanaGoMenuUtils.createTransparentImage("tanago_female.jpg", 232, (url) => {
      fishAssets.female = url;
      checkDone();
    }, 110);
  }

  function pickSwimYRatio() {
    const zoneRoll = Math.random();
    if (zoneRoll < 0.25) {
      return 0.03 + Math.random() * 0.075;
    }
    if (zoneRoll < 0.50) {
      return 0.88 + Math.random() * 0.065;
    }
    return 0.14 + Math.random() * 0.70;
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
      hirauchiTimer: 1.5 + Math.random() * 3.5,
      hirauchiProgress: 0,
      isHirauchi: false,
      hasFilter: false,
      isChase: Boolean(isChase),
      chaseBurstX: chaseBurstX || 45,
      hasBursted: false
    });
  }

  function spawnSingleFish(initialX = null) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const sex = Math.random() < 0.48 ? "male" : "female";
    const sizePercent = 4.0 + Math.random() * 1.4;
    const startX = initialX !== null ? initialX : (dir === 1 ? -10 : 110);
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
/* === ここまで 1/2（この直後に 2/2 を貼り付け） === */

/* === ここから 2/2 === */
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

  function spawnSchool(initialBaseX = null) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const baseY = 0.2 + Math.random() * 0.58;
    const baseSpeed = 5.1 + Math.random() * 1.4;
    const originX = initialBaseX !== null ? initialBaseX : (dir === 1 ? -10 : 110);

    const members = [
      { sex: "female", dx: 0, dy: 0, size: 4.2 },
      { sex: "female", dx: -4.5, dy: -0.042, size: 4.0 },
      { sex: "female", dx: -5.2, dy: 0.045, size: 4.1 },
      { sex: "male", dx: -9.5, dy: -0.015, size: 4.7 },
      { sex: "female", dx: -11.0, dy: 0.036, size: 3.9 }
    ];

    members.forEach((m, idx) => {
      const startX = dir === 1 ? originX + m.dx : originX - m.dx;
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
      if (activeFishes.length < 13) spawnSingleFish();
      singleSpawnTimer = 3200 + Math.random() * 2800;
    }

    chaseSpawnTimer -= dt * 1000;
    if (chaseSpawnTimer <= 0) {
      if (activeFishes.length < 14) spawnMaleChase();
      chaseSpawnTimer = 11500 + Math.random() * 6000;
    }

    schoolSpawnTimer -= dt * 1000;
    if (schoolSpawnTimer <= 0) {
      if (activeFishes.length < 12) spawnSchool();
      schoolSpawnTimer = 14000 + Math.random() * 6000;
    }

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
        if (f.hirauchiTimer <= 0 && f.x > 10 && f.x < 90) {
          f.isHirauchi = true;
          f.hirauchiProgress = 0;
          f.hirauchiTimer = 2.6 + Math.random() * 4.0;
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
          flashScaleY = 1 - pulse * 0.54;
          flashTilt = pulse * 26 * f.dir;
          flashBrightness = 1 + pulse * 1.35;
        }
      }

      f.x += f.dir * f.speedRatio * dt;
      f.phase += f.wobbleFreq * dt;

      const px = (f.x / 100) * stageW;
      const py = (f.yRatio + Math.sin(f.phase) * f.wobbleAmp) * stageH;
      const tiltDeg = Math.cos(f.phase) * 3.5 * f.dir + flashTilt;
      const scaleX = f.dir === 1 ? 1 : -1;

      f.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${scaleX}, ${flashScaleY.toFixed(2)}) rotate(${tiltDeg.toFixed(1)}deg)`;

      if (flashBrightness > 1.03) {
        f.el.style.filter = `brightness(${flashBrightness.toFixed(2)}) contrast(1.25)`;
        f.hasFilter = true;
      } else if (f.hasFilter) {
        f.el.style.filter = "none";
        f.hasFilter = false;
      }

      if ((f.dir === 1 && f.x > 118) || (f.dir === -1 && f.x < -18)) {
        f.el.remove();
        activeFishes.splice(i, 1);
      }
    }

    requestAnimationFrame(tick);
  }

  loadFishAssets(() => {
    updateStageSize();
    spawnSchool(38);
    spawnSingleFish(22);
    spawnSingleFish(64);
    spawnSingleFish(80);
    lastTime = performance.now();
    requestAnimationFrame(tick);
  });
});

