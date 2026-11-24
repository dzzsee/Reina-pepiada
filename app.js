(function () {
  "use strict";

  // ===== data =====
  const lyrics = parseLyrics(document.getElementById("lyrics-raw").textContent);

  const IMAGE_PATHS = [
    "Assets/Collage/1.jpg",
    "Assets/Collage/2.jpg",
    "Assets/Collage/3.jpg",
    "Assets/Collage/4.jpg",
    "Assets/Collage/5.jpg",
    "Assets/Collage/6.jpg",
    "Assets/Collage/7.jpg",
    "Assets/Collage/8.jpg",
    "Assets/Collage/9.jpg",
    "Assets/Collage/10.jpg",
    "Assets/Collage/11.jpg"
  ].filter(isImagePath);

  const IMAGE_LABELS = [
    "reina pepiada",
    "estoy ahorrando",
    "pa comprarte el sol",
    "dias grises",
    "cambian con tu voz",
    "veo las nubes color tornasol",
    "te acurruco dentro un girasol",
    "tu me endulzas con tu pelo",
    "y me despego del suelo",
    "si tus labios estan mas buenos",
    "los jugos que hace mi abuelo"
  ];

  const AUDIO_SRC = encodeURI("Assets/Musica/alvaro-diaz-reina-pepiada-official-video_UKeBseB3.mp3");

  // ===== helpers =====
  function isImagePath(path) {
    return /\.(jpg|jpeg|png|webp|gif|bmp|tiff?)$/i.test(path);
  }

  function parseLyrics(raw) {
    const out = [];
    const re = /\[(\d{1,3}):([\d.]+)\](.*)/;
    String(raw || "")
      .split(/\r?\n/)
      .forEach((line) => {
        const text = line.trim();
        if (!text) return;
        const m = text.match(re);
        if (!m) return;
        const start = Number(m[1]) * 60 + Number(m[2]);
        const lyricText = m[3].trim();
        if (lyricText) out.push({ start, text: lyricText });
      });
    out.sort((a, b) => a.start - b.start);
    return out;
  }

  function normalize(text) {
    const map = {
      á: "a", é: "e", í: "i", ó: "o", ú: "u", ü: "u", ñ: "n",
      Á: "a", É: "e", Í: "i", Ó: "o", Ú: "u", Ü: "u", Ñ: "n",
      ä: "a", ë: "i", ï: "i", ö: "o", à: "a", è: "e", ò: "o", ù: "u",
      â: "a", ê: "e", î: "i", ô: "o", û: "u", Å: "a", å: "a", Ø: "o", ø: "o",
      Ä: "a", Ë: "e", Ï: "i", Ö: "o"
    };
    let s = String(text || "").toLowerCase();
    s = s.split("").map((c) => (map[c] || c)).join("");
    return s.replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  }

  function imageScore(imageName, lineText) {
    const words = normalize(imageName).split(/\s+/).filter((w) => w.length >= 3);
    const line = normalize(lineText);
    if (!line || words.length === 0) return 0;
    let score = 0;
    words.forEach((w) => { if (line.includes(w)) score += w.length * 2; });
    if (line.includes(normalize(imageName))) score += 60;
    return score;
  }

  function buildTimeline(lyrics, imagePaths) {
    // Use the phrase displayed in each numbered collage to find its lyric line.
    const entries = imagePaths
      .map((path, index) => {
        const base = path.split("/").pop().replace(/\.[a-z]+$/i, "");
        const name = normalize(IMAGE_LABELS[index] || base);
        let line = null;
        lyrics.forEach((l) => {
          if (line === null && name && normalize(l.text).includes(name)) {
            line = l.start;
          }
        });
        if (line === null) {
          // Si la frase no está exacta, la mejor coincidencia por palabras.
          let best = null;
          lyrics.forEach((l) => {
            const s = imageScore(base, l.text);
            if (!best || s > best.score) best = { start: l.start, score: s };
          });
          line = best ? best.start : Number.MAX_SAFE_INTEGER;
        }
        return { path, line, index };
      })
      .sort((a, b) => a.line - b.line || a.index - b.index);

    const timeline = [];
    // Empieza donde empieza la letra: la primera línea de la letra.
    let t = lyrics.length > 0 ? lyrics[0].start : 0;
    entries.forEach((e) => {
      timeline.push({ time: t, image: encodeURI(e.path) });
      t += 2.5; // una tras otra
    });
    return timeline;
  }

  function getActiveImage(t) {
    let last = null;
    timeline.forEach((e) => { if (e.time <= t) last = e.image; });
    if (!last && timeline.length > 0) last = timeline[0].image;
    return last;
  }

  const timeline = buildTimeline(lyrics, IMAGE_PATHS);
  window.reinaPepiadaTimeline = timeline;

  // ===== transitions =====
  const TRANSITIONS = [
    "t-fade",
    "t-slide-right",
    "t-slide-left",
    "t-zoom",
    "t-rotate",
    "t-flip",
    "t-blur",
    "t-pulse",
    "t-lift"
  ];

  const TRANSITION_DUR = {
    "t-fade": 0.9,
    "t-slide-right": 0.8,
    "t-slide-left": 0.8,
    "t-zoom": 0.9,
    "t-rotate": 1.0,
    "t-flip": 1.0,
    "t-blur": 0.9,
    "t-pulse": 0.8,
    "t-lift": 0.8
  };

  // ===== dom =====
  const audio = new Audio(AUDIO_SRC);
  const imgA = document.getElementById("imgA");
  const imgB = document.getElementById("imgB");
  const timeDisplay = document.getElementById("time-display");
  const finale = document.getElementById("finale");
  const btnPlay = document.getElementById("btn-play");
  const btnPause = document.getElementById("btn-pause");
  const giftScreen = document.getElementById("gift-screen");

  let currentImg = imgA;
  let currentSrc = null;
  let transIdx = 0;
  let swapTimer = null;
  let finaleShown = false;

  // Preload timeline images so switches are immediate.
  timeline.forEach((e) => {
    const im = new Image();
    im.src = e.image;
  });

  function pickTransition() {
    const t = TRANSITIONS[transIdx % TRANSITIONS.length];
    transIdx += 1;
    return t;
  }

  function fmtTime(t) {
    t = Math.max(0, Math.floor(t || 0));
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function switchImage(src, transitionClass) {
    if (!src || src === currentSrc) return;
    currentSrc = src;
    const next = currentImg === imgA ? imgB : imgA;
    if (swapTimer) { clearTimeout(swapTimer); swapTimer = null; }
    next.style.display = "block";
    next.className = "trans-" + transitionClass;
    next.src = src;
    next.alt = src.split("/").pop();
    const finish = () => {
      if (next !== currentImg && currentSrc === src) {
        currentImg.style.display = "none";
        currentImg = next;
        // Gentle Ken Burns on the new current image.
        currentImg.className = "kb";
      }
    };
    next.addEventListener("animationend", finish, { once: true });
    const dur = TRANSITION_DUR[transitionClass] || 0.9;
    swapTimer = setTimeout(finish, Math.max(300, dur * 1000 + 250));
  }

  function showFinale() {
    if (finaleShown) return;
    finaleShown = true;
    finale.classList.add("shown");
  }

  function onTick() {
    const t = audio.currentTime || 0;
    const img = getActiveImage(t);
    if (img) switchImage(img, pickTransition());
    const dur = audio.duration || 0;
    timeDisplay.textContent = fmtTime(t) + " / " + (dur ? fmtTime(dur) : "--:--");
    if (lyrics.length && t >= lyrics[lyrics.length - 1].start + 2) showFinale();
  }

  function init() {
    if (timeline.length > 0) {
      switchImage(timeline[0].image, "t-fade");
    } else if (IMAGE_PATHS.length > 0) {
      imgA.src = IMAGE_PATHS[0];
      imgA.alt = IMAGE_PATHS[0].split("/").pop();
      imgA.style.display = "block";
      currentSrc = imgA.src;
    }
    timeDisplay.textContent = fmtTime(0) + " / " + fmtTime(audio.duration || 0);
    // El navegador pone la música en cuenta al cargar (play se mantiene en los
    // botones en caso de que la política del navegador lo bloquee).
    audio.play().catch(() => {});
  }

  // Gift: first click opens it and the song starts.
  function openGift() {
    giftScreen.classList.add("gone");
    setTimeout(() => { giftScreen.style.display = "none"; }, 800);
    audio.play().catch(() => {});
  }

  giftScreen.addEventListener("click", openGift);
  btnPlay.addEventListener("click", () => { audio.play().catch(() => {}); });
  btnPause.addEventListener("click", () => { audio.pause(); });

  audio.addEventListener("timeupdate", onTick);
  audio.addEventListener("ended", showFinale);
  audio.addEventListener("loadedmetadata", () => {
    timeDisplay.textContent =
      fmtTime(audio.currentTime || 0) + " / " + fmtTime(audio.duration || 0);
  });

  init();
  setInterval(onTick, 500);
})();
