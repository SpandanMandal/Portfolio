(() => {
  const FRAME_COUNT = 121;
  const FRAME_DIR = "dont_add_any_talk_c9059d2f-jpg-frames";
  const CONCURRENCY = 10;
  const DAMPING = 10;

  const canvas = document.getElementById("frame-canvas");
  const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });

  const frames = new Array(FRAME_COUNT).fill(null);

  let targetProgress = 0;
  let currentProgress = 0;
  let renderedFrame = -1;
  let forceRedraw = true;
  let lastTime = performance.now();

  let drawRect = { x: 0, y: 0, w: 0, h: 0 };
  let sourceWidth = 1280;
  let sourceHeight = 720;

  function frameUrl(index) {
    const num = String(index + 1).padStart(3, "0");
    return `${FRAME_DIR}/ezgif-frame-${num}.jpg`;
  }

  function computeCoverRect() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);

    const cw = canvas.width;
    const ch = canvas.height;
    const imgAspect = sourceWidth / sourceHeight;
    const viewAspect = cw / ch;

    let dw, dh, dx, dy;
    if (viewAspect > imgAspect) {
      dw = cw;
      dh = cw / imgAspect;
      dx = 0;
      dy = (ch - dh) * 0.5;
    } else {
      dh = ch;
      dw = ch * imgAspect;
      dx = (cw - dw) * 0.5;
      dy = 0;
    }

    drawRect = { x: dx, y: dy, w: dw, h: dh };
    forceRedraw = true;
  }

  function getNearestLoadedFrame(index) {
    if (frames[index]) return frames[index];
    for (let offset = 1; offset < FRAME_COUNT; offset++) {
      if (index - offset >= 0 && frames[index - offset]) {
        return frames[index - offset];
      }
      if (index + offset < FRAME_COUNT && frames[index + offset]) {
        return frames[index + offset];
      }
    }
    return null;
  }

  function drawBlendedFrame(exactIndex) {
    const idxA = Math.min(FRAME_COUNT - 1, Math.max(0, Math.floor(exactIndex)));
    const idxB = Math.min(FRAME_COUNT - 1, idxA + 1);
    const blend = exactIndex - idxA;

    const imgA = frames[idxA] || getNearestLoadedFrame(idxA);
    if (!imgA) return;

    ctx.globalAlpha = 1;
    ctx.drawImage(imgA, drawRect.x, drawRect.y, drawRect.w, drawRect.h);

    if (blend > 0.01 && idxB !== idxA && frames[idxA] && frames[idxB]) {
      ctx.globalAlpha = blend;
      ctx.drawImage(frames[idxB], drawRect.x, drawRect.y, drawRect.w, drawRect.h);
      ctx.globalAlpha = 1;
    }
  }

  async function loadFrame(index) {
    const img = new Image();
    img.decoding = "async";
    img.src = frameUrl(index);

    try {
      if (img.decode) {
        await img.decode();
      } else {
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
        });
      }

      if (index === 0) {
        sourceWidth = img.naturalWidth || 1280;
        sourceHeight = img.naturalHeight || 720;
        computeCoverRect();
      }

      if (typeof createImageBitmap === "function") {
        frames[index] = await createImageBitmap(img);
      } else {
        frames[index] = img;
      }

      if (index === 0 || Math.abs(currentProgress * (FRAME_COUNT - 1) - index) < 2) {
        forceRedraw = true;
      }
    } catch (_) {
      if (img.complete && img.naturalWidth > 0) {
        frames[index] = img;
        forceRedraw = true;
      }
    }
  }

  function preloadAllFrames() {
    let nextIndex = 0;

    async function worker() {
      while (nextIndex < FRAME_COUNT) {
        const idx = nextIndex++;
        await loadFrame(idx);
      }
    }

    loadFrame(0).then(() => {
      nextIndex = 1;
      for (let i = 0; i < CONCURRENCY; i++) {
        worker();
      }
    });
  }

  function updateTargetProgress() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    targetProgress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    const factor = 1 - Math.exp(-DAMPING * dt);
    currentProgress += (targetProgress - currentProgress) * factor;

    if (Math.abs(targetProgress - currentProgress) < 0.00001) {
      currentProgress = targetProgress;
    }

    const exactFrame = currentProgress * (FRAME_COUNT - 1);

    if (forceRedraw || Math.abs(exactFrame - renderedFrame) > 0.0005) {
      drawBlendedFrame(exactFrame);
      renderedFrame = exactFrame;
      forceRedraw = false;
    }

    requestAnimationFrame(tick);
  }

  // Active Nav Highlighting on Scroll
  const navLinks = Array.from(document.querySelectorAll("#nav-links a"));
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  function updateActiveNav() {
    const scrollPos = window.scrollY + 180;
    let currentId = sections[0]?.id || "home";
    for (const sec of sections) {
      if (sec.offsetTop <= scrollPos) {
        currentId = sec.id;
      }
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 20) {
      currentId = "contact";
    }
    for (const link of navLinks) {
      const match = link.getAttribute("href") === `#${currentId}`;
      link.classList.toggle("active", match);
    }
  }

  // Contact Form Submission Feedback
  const form = document.getElementById("contact-form");
  const statusEl = document.getElementById("form-status");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const subject = String(data.get("subject") || "").trim();
    const message = String(data.get("message") || "").trim();

    const body = `Name: ${name}\nEmail: ${email}\n\n${message}`;
    const mailtoUrl = `mailto:spandansm2018@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoUrl;

    statusEl.textContent = "Opening your email client to send the message to spandansm2018@gmail.com.";
    form.reset();
  });

  // Coverflow Skills Carousel
  const carouselEl = document.getElementById("skills-carousel");
  const slides = Array.from(document.querySelectorAll("#carousel-stage .skill-slide"));
  const catButtons = Array.from(document.querySelectorAll("#skill-cats .skill-cat"));
  const counterEl = document.getElementById("carousel-counter");
  const trackFillEl = document.getElementById("carousel-track-fill");
  const prevBtn = document.getElementById("carousel-prev");
  const nextBtn = document.getElementById("carousel-next");

  let activeSlide = 0;
  let autoplayId = null;

  function renderCarousel() {
    const total = slides.length;
    if (!total) return;

    const compact = window.innerWidth < 680;
    const step1 = compact ? 168 : 232;
    const step2 = compact ? 292 : 422;

    slides.forEach((slide, idx) => {
      let offset = idx - activeSlide;
      if (offset > total / 2) offset -= total;
      if (offset < -total / 2) offset += total;

      const abs = Math.abs(offset);
      const sign = offset < 0 ? -1 : 1;

      let x = 0;
      let scale = 1;
      let opacity = 1;
      let z = 5;
      let pointer = "auto";

      if (abs === 0) {
        x = 0;
        scale = 1;
        opacity = 1;
        z = 5;
      } else if (abs === 1) {
        x = sign * step1;
        scale = 0.84;
        opacity = 0.82;
        z = 4;
      } else if (abs === 2) {
        x = sign * step2;
        scale = 0.7;
        opacity = compact ? 0 : 0.48;
        z = 3;
        pointer = compact ? "none" : "auto";
      } else {
        x = sign * (step2 + 120);
        scale = 0.56;
        opacity = 0;
        z = 1;
        pointer = "none";
      }

      slide.style.transform = `translate3d(calc(-50% + ${x}px), 0, 0) scale(${scale})`;
      slide.style.opacity = String(opacity);
      slide.style.zIndex = String(z);
      slide.style.pointerEvents = pointer;
      slide.classList.toggle("is-active", abs === 0);
    });

    if (counterEl) {
      const curr = String(activeSlide + 1).padStart(2, "0");
      const tot = String(total).padStart(2, "0");
      counterEl.textContent = `${curr} / ${tot}`;
    }

    if (trackFillEl) {
      trackFillEl.style.width = `${((activeSlide + 1) / total) * 100}%`;
    }

    const activeCat = slides[activeSlide]?.dataset.cat;
    catButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.cat === activeCat);
    });
  }

  function goToSlide(index) {
    const total = slides.length;
    if (!total) return;
    activeSlide = ((index % total) + total) % total;
    renderCarousel();
  }

  function startAutoplay() {
    stopAutoplay();
    autoplayId = window.setInterval(() => goToSlide(activeSlide + 1), 3000);
  }

  function stopAutoplay() {
    if (autoplayId !== null) {
      window.clearInterval(autoplayId);
      autoplayId = null;
    }
  }

  if (slides.length) {
    slides.forEach((slide, idx) => {
      slide.addEventListener("click", () => {
        goToSlide(idx);
        startAutoplay();
      });
    });

    catButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetIdx = slides.findIndex((s) => s.dataset.cat === btn.dataset.cat);
        if (targetIdx !== -1) {
          goToSlide(targetIdx);
          startAutoplay();
        }
      });
    });

    prevBtn?.addEventListener("click", () => {
      goToSlide(activeSlide - 1);
      startAutoplay();
    });

    nextBtn?.addEventListener("click", () => {
      goToSlide(activeSlide + 1);
      startAutoplay();
    });

    let dragStartX = null;
    carouselEl?.addEventListener("pointerdown", (e) => {
      dragStartX = e.clientX;
    });
    carouselEl?.addEventListener("pointerup", (e) => {
      if (dragStartX === null) return;
      const dx = e.clientX - dragStartX;
      dragStartX = null;
      if (Math.abs(dx) > 40) {
        goToSlide(activeSlide + (dx < 0 ? 1 : -1));
        startAutoplay();
      }
    });

    carouselEl?.addEventListener("mouseenter", stopAutoplay);
    carouselEl?.addEventListener("mouseleave", startAutoplay);

    renderCarousel();
    startAutoplay();
  }

  window.addEventListener("scroll", () => {
    updateTargetProgress();
    updateActiveNav();
  }, { passive: true });

  window.addEventListener("resize", () => {
    computeCoverRect();
    updateTargetProgress();
    renderCarousel();
  });

  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => updateTargetProgress()).observe(document.body);
  }

  // Embedded Photo Beat Sync Edit inside #about left box (synced to beat-audio.mp4)
  const beatCanvas = document.getElementById("about-beat-canvas");
  const beatBox = document.getElementById("about-beat-box");
  const beatSoundBtn = document.getElementById("about-beat-sound");
  const beatExportBtn = document.getElementById("about-beat-export");

  if (beatCanvas) {
    const bctx = beatCanvas.getContext("2d");
    const BW = 1080;
    const BH = 900;
    const FRAME_BORDER = 26;
    const CYCLE_SEC = 7.0;

    // Exact timestamps observed from uploaded reference video (30fps)
    const SEGMENTS = [
      { imgIdx: 0, start: 0.0,   revealStart: 0.0,   snap: 0.02,  end: 1.133, rot: -4.5, introDirect: true },
      { imgIdx: 1, start: 1.133, revealStart: 1.24,  snap: 1.933, end: 3.0,   rot:  4.5, introDirect: false },
      { imgIdx: 2, start: 3.0,   revealStart: 3.1,   snap: 3.8,   end: 4.933, rot: -4.5, introDirect: false },
      { imgIdx: 0, start: 4.933, revealStart: 5.033, snap: 5.7,   end: 7.0,   rot:  4.5, introDirect: false }
    ];

    const BEAT_PATHS = [
      "beat-sync-photos/photo-1.jpg",
      "beat-sync-photos/photo-2.jpg",
      "beat-sync-photos/photo-3.jpg"
    ];

    const beatImgs = [];
    let beatLoaded = 0;
    let beatElapsedSec = 0;
    let beatLastNow = performance.now();

    let beatSoundOn = true;
    let bAudioCtx = null;
    let bMaster = null;
    let bMediaDest = null;
    let beatBuffer = null;
    let beatLoadingAudio = null;
    let beatSource = null;
    let audioStartCtxTime = 0;

    async function ensureBeatBuffer() {
      if (!bAudioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        bAudioCtx = new AC();
        bMaster = bAudioCtx.createGain();
        bMaster.gain.value = 0.9;
        bMaster.connect(bAudioCtx.destination);
        if (bAudioCtx.createMediaStreamDestination) {
          bMediaDest = bAudioCtx.createMediaStreamDestination();
          bMaster.connect(bMediaDest);
        }
      }
      if (bAudioCtx.state === "suspended") {
        bAudioCtx.resume().catch(() => {});
      }
      if (beatBuffer) return beatBuffer;
      if (!beatLoadingAudio) {
        beatLoadingAudio = fetch("beat-sync-photos/beat-audio.mp4")
          .then((r) => r.arrayBuffer())
          .then((buf) => bAudioCtx.decodeAudioData(buf))
          .then((decoded) => {
            beatBuffer = decoded;
            return decoded;
          })
          .catch(() => null);
      }
      return beatLoadingAudio;
    }

    function startBeatAudioAt(offsetSec) {
      if (!bAudioCtx || !beatBuffer) return;
      stopBeatAudio();
      const dur = beatBuffer.duration || CYCLE_SEC;
      const offset = ((offsetSec % dur) + dur) % dur;
      beatSource = bAudioCtx.createBufferSource();
      beatSource.buffer = beatBuffer;
      beatSource.loop = true;
      beatSource.loopStart = 0;
      beatSource.loopEnd = dur;
      beatSource.connect(bMaster);
      beatSource.start(0, offset);
      audioStartCtxTime = bAudioCtx.currentTime - offset;
    }

    function stopBeatAudio() {
      if (beatSource) {
        try {
          beatSource.stop();
          beatSource.disconnect();
        } catch (_) {}
        beatSource = null;
      }
    }

    function easeOutC(t) {
      const c = Math.max(0, Math.min(1, t));
      return 1 - Math.pow(1 - c, 3);
    }

    function easeInOutC(t) {
      const c = Math.max(0, Math.min(1, t));
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    }

    function drawFlare(cx, cy, intensity) {
      if (intensity <= 0.01) return;
      bctx.save();
      bctx.globalCompositeOperation = "screen";
      bctx.globalAlpha = intensity;
      const streak = bctx.createLinearGradient(cx - 460, cy, cx + 460, cy);
      streak.addColorStop(0, "rgba(255,255,255,0)");
      streak.addColorStop(0.35, "rgba(255,245,230,0.45)");
      streak.addColorStop(0.5, "rgba(255,255,255,0.95)");
      streak.addColorStop(0.65, "rgba(255,245,230,0.45)");
      streak.addColorStop(1, "rgba(255,255,255,0)");
      bctx.fillStyle = streak;
      bctx.fillRect(cx - 460, cy - 6, 920, 12);

      const core = bctx.createRadialGradient(cx, cy, 4, cx, cy, 240);
      core.addColorStop(0, "rgba(255,255,255,0.95)");
      core.addColorStop(0.35, "rgba(255,236,205,0.4)");
      core.addColorStop(1, "rgba(255,255,255,0)");
      bctx.fillStyle = core;
      bctx.fillRect(cx - 240, cy - 240, 480, 480);
      bctx.restore();
    }

    function drawRecOverlay(timeSec, snapPulse) {
      bctx.save();
      const m = 44;
      const len = 36;
      bctx.strokeStyle = "rgba(255, 255, 255, 0.58)";
      bctx.lineWidth = 3;
      for (const [x, y, sx, sy] of [[m, m, 1, 1], [BW - m, m, -1, 1], [m, BH - m, 1, -1], [BW - m, BH - m, -1, -1]]) {
        bctx.beginPath();
        bctx.moveTo(x, y + sy * len);
        bctx.lineTo(x, y);
        bctx.lineTo(x + sx * len, y);
        bctx.stroke();
      }
      const pulse = 1 + 0.08 * snapPulse;
      const rw = 52 * pulse;
      const rh = 38 * pulse;
      const rx = BW / 2;
      const ry = BH / 2;
      bctx.strokeStyle = "rgba(255, 255, 255, 0.36)";
      bctx.lineWidth = 2;
      bctx.beginPath();
      bctx.moveTo(rx - rw, ry - 12); bctx.lineTo(rx - rw, ry - rh); bctx.lineTo(rx - rw + 14, ry - rh);
      bctx.moveTo(rx - rw, ry + 12); bctx.lineTo(rx - rw, ry + rh); bctx.lineTo(rx - rw + 14, ry + rh);
      bctx.moveTo(rx + rw, ry - 12); bctx.lineTo(rx + rw, ry - rh); bctx.lineTo(rx + rw - 14, ry - rh);
      bctx.moveTo(rx + rw, ry + 12); bctx.lineTo(rx + rw, ry + rh); bctx.lineTo(rx + rw - 14, ry + rh);
      bctx.moveTo(rx - 8, ry); bctx.lineTo(rx + 8, ry);
      bctx.moveTo(rx, ry - 8); bctx.lineTo(rx, ry + 8);
      bctx.stroke();

      bctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      bctx.font = "600 18px ui-monospace, SFMono-Regular, monospace";
      bctx.fillText("REC", m + 16, m + 36);

      const mm = String(Math.floor(timeSec / 60)).padStart(2, "0");
      const ss = String(Math.floor(timeSec % 60)).padStart(2, "0");
      const ff = String(Math.floor((timeSec * 30) % 30)).padStart(2, "0");
      bctx.font = "500 16px ui-monospace, SFMono-Regular, monospace";
      bctx.fillStyle = "rgba(255, 255, 255, 0.68)";
      bctx.fillText(`00:${mm}:${ss}:${ff}`, m + 14, BH - m - 18);
      bctx.restore();
    }

    function renderBeatBox(now) {
      const dtSec = Math.min(0.05, (now - beatLastNow) / 1000);
      beatLastNow = now;

      const cycleDur = beatBuffer?.duration || CYCLE_SEC;
      if (beatSoundOn && beatSource && bAudioCtx) {
        beatElapsedSec = (bAudioCtx.currentTime - audioStartCtxTime) % cycleDur;
      } else {
        beatElapsedSec = (beatElapsedSec + dtSec) % cycleDur;
      }

      if (beatLoaded >= BEAT_PATHS.length) {
        const t = beatElapsedSec;
        const seg = SEGMENTS.find((s) => t >= s.start && t < s.end) || SEGMENTS[SEGMENTS.length - 1];
        const img = beatImgs[seg.imgIdx];

        const shutterHold = !seg.introDirect && t < seg.revealStart;
        const blackoutEnd = t > seg.end - 0.1;

        if (shutterHold) {
          bctx.fillStyle = "#040506";
          bctx.fillRect(0, 0, BW, BH);
        } else {
          const isSnapPhase = t >= seg.snap;
          const snapAge = isSnapPhase ? t - seg.snap : 0;
          const blurProg = isSnapPhase ? easeOutC(Math.min(1, snapAge / 0.25)) : 0;

          // Base photo: darkened/blurred during Rectangle-Out strip and during white-frame snap
          bctx.save();
          const baseBlur = seg.introDirect ? 16 * blurProg : 8 + 12 * blurProg;
          const baseBright = seg.introDirect ? 1 - 0.44 * blurProg : 0.45 + 0.12 * (1 - blurProg);
          const baseContrast = 1.15;
          const bgScale = 1.0 + 0.03 * ((t - seg.start) / (seg.end - seg.start));
          bctx.filter = `blur(${baseBlur.toFixed(1)}px) brightness(${baseBright.toFixed(2)}) contrast(${baseContrast})`;
          const bw = BW * bgScale;
          const bh = BH * bgScale;
          bctx.drawImage(img, (BW - bw) / 2, (BH - bh) / 2, bw, bh);
          bctx.filter = "none";
          bctx.restore();

          // Phase 1: Horizontal "Rectangle Out" strip reveal before the flash snap
          if (!seg.introDirect && !isSnapPhase) {
            const revP = easeOutC((t - seg.revealStart) / Math.max(0.01, seg.snap - seg.revealStart));
            const stripH = BH * (0.28 + 0.24 * revP);
            const stripW = BW * (0.72 + 0.28 * revP);
            bctx.save();
            bctx.beginPath();
            bctx.rect((BW - stripW) / 2, (BH - stripH) / 2, stripW, stripH);
            bctx.clip();
            bctx.filter = "contrast(1.06) saturate(1.06)";
            bctx.drawImage(img, 0, 0, BW, BH);
            bctx.filter = "none";
            bctx.restore();
          }

          // Phase 2: White-framed freeze overlay shrinking to ~58% + rotating ±4.5deg + flash
          if (isSnapPhase) {
            const moveP = easeInOutC(Math.min(1, snapAge / 0.36));
            const scale = (seg.introDirect ? 1.0 : 0.96) - 0.38 * moveP;
            const rotDeg = seg.rot * moveP;
            const yShift = 18 * moveP;

            bctx.save();
            bctx.translate(BW / 2, BH / 2 + yShift);
            bctx.rotate((rotDeg * Math.PI) / 180);
            bctx.scale(scale, scale);
            bctx.shadowColor = "rgba(0, 0, 0, 0.72)";
            bctx.shadowBlur = 42;
            bctx.shadowOffsetY = 18;
            bctx.fillStyle = "#f7f7f7";
            bctx.fillRect(-BW / 2 - FRAME_BORDER, -BH / 2 - FRAME_BORDER, BW + FRAME_BORDER * 2, BH + FRAME_BORDER * 2);
            bctx.shadowColor = "transparent";
            bctx.filter = "contrast(1.06) saturate(1.06)";
            bctx.drawImage(img, -BW / 2, -BH / 2, BW, BH);
            bctx.filter = "none";
            drawFlare(-50 + snapAge * 140, -35, Math.exp(-snapAge * 4.5) * 0.95);
            bctx.restore();

            const flashAlpha = Math.max(0, 0.78 * Math.exp(-snapAge * 12));
            if (flashAlpha > 0.01) {
              bctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
              bctx.fillRect(0, 0, BW, BH);
            }
          }

          if (blackoutEnd) {
            const closeP = (t - (seg.end - 0.1)) / 0.1;
            bctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, closeP) * 0.92})`;
            bctx.fillRect(0, 0, BW, BH);
          }
        }

        const snapPulse = t >= seg.snap ? Math.exp(-(t - seg.snap) * 10) : 0;
        drawRecOverlay(t, snapPulse);
      }

      requestAnimationFrame(renderBeatBox);
    }

    async function toggleBeatBoxSound(forceState) {
      const nextState = typeof forceState === "boolean" ? forceState : !beatSoundOn;
      beatSoundOn = nextState;
      if (beatSoundBtn) {
        beatSoundBtn.textContent = beatSoundOn ? "Sound: On" : "Sound: Off";
        beatSoundBtn.classList.toggle("is-on", beatSoundOn);
      }

      if (beatSoundOn) {
        const buf = await ensureBeatBuffer();
        if (bAudioCtx && bAudioCtx.state === "suspended") {
          try { await bAudioCtx.resume(); } catch (_) {}
        }
        if (buf && beatSoundOn && bAudioCtx?.state === "running") {
          startBeatAudioAt(beatElapsedSec);
        }
      } else {
        stopBeatAudio();
      }
    }

    async function unlockDefaultAudio() {
      if (!beatSoundOn) return;
      const buf = await ensureBeatBuffer();
      if (bAudioCtx && bAudioCtx.state === "suspended") {
        try { await bAudioCtx.resume(); } catch (_) {}
      }
      if (buf && beatSoundOn && bAudioCtx?.state === "running" && !beatSource) {
        startBeatAudioAt(beatElapsedSec);
      }
    }

    ["pointerdown", "keydown", "touchstart"].forEach((evt) => {
      window.addEventListener(evt, (e) => {
        if (e.target && e.target.closest && e.target.closest("#about-beat-sound")) return;
        unlockDefaultAudio();
      }, { passive: true });
    });

    beatBox?.addEventListener("click", (e) => {
      if (e.target && e.target.closest("#about-beat-export")) return;
      if (!e.target?.closest("#about-beat-sound") && beatSoundOn && (!beatSource || bAudioCtx?.state !== "running")) {
        unlockDefaultAudio();
        return;
      }
      toggleBeatBoxSound();
    });

    // Preload and attempt immediate default audio start
    unlockDefaultAudio();

    beatExportBtn?.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (typeof MediaRecorder === "undefined" || !beatCanvas.captureStream) return;

      beatExportBtn.disabled = true;
      beatExportBtn.textContent = "Preparing...";
      const buf = await ensureBeatBuffer();
      const cycleDur = buf?.duration || CYCLE_SEC;

      const prevSound = beatSoundOn;
      beatSoundOn = true;
      if (beatSoundBtn) {
        beatSoundBtn.textContent = "Sound: On";
        beatSoundBtn.classList.add("is-on");
      }

      const stream = beatCanvas.captureStream(60);
      if (bMediaDest && bMediaDest.stream.getAudioTracks().length) {
        for (const t of bMediaDest.stream.getAudioTracks()) {
          stream.addTrack(t);
        }
      }

      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : "video/webm";

      const chunks = [];
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 7000000 });
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "spandan-photo-beat-sync.webm";
        a.click();
        URL.revokeObjectURL(url);
        beatExportBtn.disabled = false;
        beatExportBtn.textContent = "Export .webm";
        beatSoundOn = prevSound;
        if (!beatSoundOn) stopBeatAudio();
        if (beatSoundBtn) {
          beatSoundBtn.textContent = beatSoundOn ? "Sound: On" : "Sound: Off";
          beatSoundBtn.classList.toggle("is-on", beatSoundOn);
        }
      };

      beatElapsedSec = 0;
      if (buf) startBeatAudioAt(0);
      beatExportBtn.textContent = "Recording...";
      recorder.start();
      window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, cycleDur * 1000);
    });

    BEAT_PATHS.forEach((src, i) => {
      const img = new Image();
      img.onload = () => {
        beatImgs[i] = img;
        beatLoaded++;
      };
      img.src = src;
    });

    requestAnimationFrame(renderBeatBox);
  }

  // Integrated One-Page CV Modal
  const cvModal = document.getElementById("cv-modal");
  const openCvBtn = document.getElementById("open-cv-btn");
  const closeCvBtn = document.getElementById("close-cv-btn");
  const printCvBtn = document.getElementById("print-cv-btn");

  function closeCvModal() {
    if (!cvModal || cvModal.hidden) return;
    cvModal.hidden = true;
    document.body.style.overflow = "";
  }

  openCvBtn?.addEventListener("click", () => {
    if (!cvModal) return;
    cvModal.hidden = false;
    cvModal.scrollTop = 0;
    document.body.style.overflow = "hidden";
  });

  closeCvBtn?.addEventListener("click", closeCvModal);
  printCvBtn?.addEventListener("click", () => window.print());
  cvModal?.addEventListener("click", (e) => {
    if (e.target === cvModal) closeCvModal();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCvModal();
  });

  computeCoverRect();
  updateTargetProgress();
  updateActiveNav();
  preloadAllFrames();
  requestAnimationFrame(tick);
})();
