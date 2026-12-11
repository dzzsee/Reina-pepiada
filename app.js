(function () {
  "use strict";

  // El audio es un clip de 33.7 s: el trozo 0:37.8–1:11.5 de «Reina Pepiada»,
  // de «'Toy ahorrando» a «…en la alcancía», cortado justo antes del coro.
  const AUDIO_SRC = "Assets/Musica/reina-pepiada-clip.mp3";

  // «reina pepiada» no se canta en el clip: va de portada antes de la música.
  const COVER = { image: "Assets/Collage/1.jpg", text: "Tú, mi reina pepiada" };
  const COVER_MS = 2000;

  // Segundo del clip en que empieza cada frase (medido sobre la voz del audio).
  const TIMELINE = [
    { time: 0.00, image: "Assets/Collage/2.jpg", text: "'Toy ahorrando" },
    { time: 1.05, image: "Assets/Collage/3.jpg", text: "pa' comprarte el sol" },
    { time: 2.70, image: "Assets/Collage/4.jpg", text: "días grises" },
    { time: 3.25, image: "Assets/Collage/5.jpg", text: "cambian con tu voz" },
    { time: 4.25, image: "Assets/Collage/6.jpg", text: "Veo las nubes color tornasol" },
    { time: 6.15, image: "Assets/Collage/7.jpg", text: "te acurruco dentro un girasol" },
    { time: 8.50, image: "Assets/Collage/8.jpg", text: "Tú me endulzas con tu pelo" },
    { time: 10.30, image: "Assets/Collage/9.jpg", text: "y me despego del suelo" },
    { time: 12.45, image: "Assets/Collage/10.jpg", text: "Si tus labios están más buenos" },
    { time: 14.55, image: "Assets/Collage/11.jpg", text: "que los jugos que hace mi abuelo" },
    { time: 16.50, image: "Assets/Collage/12.jpg", text: "Hey, tu cuerpo es poesía" },
    { time: 18.45, image: "Assets/Collage/13.jpg", text: "por tus besos mataría" },
    { time: 20.50, image: "Assets/Collage/14.jpg", text: "Cuéntame tus fantasías" },
    { time: 22.50, image: "Assets/Collage/15.jpg", text: "y practiquemos hacer hijos to' el día" },
    { time: 25.75, image: "Assets/Collage/16.jpg", text: "Confía" },
    { time: 26.90, image: "Assets/Collage/17.jpg", text: "más nunca tu nevera estará vacía" },
    { time: 29.45, image: "Assets/Collage/18.jpg", text: "Contigo me siento rico" },
    { time: 31.15, image: "Assets/Collage/19.jpg", text: "aunque no haya na' en la alcancía" }
  ];
  const CLIP_S = 33.7; // duración del clip, hasta que el audio diga la suya

  // La foto empieza a entrar un poco antes de la palabra, para estar completa cuando suena.
  const LEAD = 0.15;

  // Deben coincidir con las clases .trans-* y con --trans-dur de style.css.
  const TRANSITIONS = ["fade", "slide-right", "slide-left", "zoom", "rotate", "flip", "blur", "pulse", "lift"];
  const TRANS_MS = 450;

  // Los colores de las letras de «REINA PEPIADA» (foto 1), para la barra de progreso.
  const RAINBOW = ["#1173C6", "#6BCB4A", "#F9D21A", "#E8291C", "#F39317", "#A64CA6", "#5BCBEA"];

  const audio = new Audio(encodeURI(AUDIO_SRC));
  audio.preload = "auto";
  const imgs = [document.getElementById("imgA"), document.getElementById("imgB")];
  const timeDisplay = document.getElementById("time-display");
  const progress = document.getElementById("progress");
  const btnToggle = document.getElementById("btn-toggle");
  const finale = document.getElementById("finale");
  const finaleTitle = finale.querySelector(".finale-title");
  const btnReplay = document.getElementById("btn-replay");
  const giftScreen = document.getElementById("gift-screen");

  let front = 0;          // índice de la <img> que está delante
  let shown = null;       // entrada (portada o frase) que se está mostrando
  let transIdx = 0;
  let hideTimer = null;
  let coverTimer = null;  // espera de la portada antes de la música
  let started = false;    // false mientras se ve la portada
  let opened = false;
  let usingKeyboard = false; // el foco solo se mueve solo si se navega con teclado

  [COVER].concat(TIMELINE).forEach((e) => { new Image().src = encodeURI(e.image); });

  // Un tramo por frase, de ancho proporcional a lo que dura.
  const segments = TIMELINE.map((e, i) => {
    const li = document.createElement("li");
    li.style.setProperty("--c", RAINBOW[i % RAINBOW.length]);
    progress.appendChild(li);
    return li;
  });
  function sizeSegments() {
    const total = audio.duration || CLIP_S;
    segments.forEach((li, i) => {
      const end = i + 1 < TIMELINE.length ? TIMELINE[i + 1].time : total;
      li.style.flexGrow = String(Math.max(0.1, end - TIMELINE[i].time));
    });
  }
  sizeSegments();

  // Cada letra del final en su <span> para escribirse una a una; las palabras no se parten.
  (function splitFinale() {
    const text = finaleTitle.textContent;
    finaleTitle.setAttribute("aria-label", text);
    finaleTitle.textContent = "";
    let n = 0;
    text.split(" ").forEach((word, w) => {
      const wordEl = document.createElement("span");
      wordEl.className = "word";
      wordEl.setAttribute("aria-hidden", "true");
      [...word].forEach((ch) => {
        const l = document.createElement("span");
        l.className = "letter";
        l.textContent = ch;
        l.style.setProperty("--i", String(n));
        n += 1;
        wordEl.appendChild(l);
      });
      if (w > 0) finaleTitle.appendChild(document.createTextNode(" "));
      finaleTitle.appendChild(wordEl);
    });
  })();

  function fmtTime(t) {
    t = Math.max(0, Math.floor(t || 0));
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function photoAt(t) {
    let current = TIMELINE[0];
    TIMELINE.forEach((e) => { if (e.time - LEAD <= t) current = e; });
    return current;
  }

  // La foto nueva entra encima de la anterior; la anterior se oculta al acabar la transición.
  function show(entry, transition) {
    if (entry === shown) return;
    shown = entry;
    const prev = imgs[front];
    front = 1 - front;
    const next = imgs[front];
    clearTimeout(hideTimer);
    next.src = encodeURI(entry.image);
    next.alt = entry.text;
    prev.style.zIndex = "1";
    next.style.zIndex = "2";
    next.className = "";
    void next.offsetWidth; // reinicia la animación aunque se repita la clase
    next.className = transition ? "trans-" + transition : "kb";
    next.style.display = "block";
    hideTimer = setTimeout(() => {
      prev.style.display = "none";
      if (shown === entry) next.className = "kb";
    }, transition ? TRANS_MS : 0);
  }

  function updateProgress(t) {
    const total = audio.duration || CLIP_S;
    segments.forEach((li, i) => {
      const startT = TIMELINE[i].time;
      const end = i + 1 < TIMELINE.length ? TIMELINE[i + 1].time : total;
      const fill = started ? Math.min(1, Math.max(0, (t - startT) / (end - startT))) : 0;
      const value = fill.toFixed(3);
      if (li.style.getPropertyValue("--fill") !== value) li.style.setProperty("--fill", value);
    });
  }

  // La portada cuenta como "sonando": el espectáculo ya empezó.
  function isPlaying() {
    return (opened && !started && coverTimer !== null) || (started && !audio.paused);
  }

  function updateToggle() {
    const playing = isPlaying();
    btnToggle.dataset.playing = playing ? "true" : "false";
    btnToggle.setAttribute("aria-label", playing ? "Pausar" : "Reproducir");
  }

  function frame() {
    const t = audio.currentTime;
    if (started) {
      const entry = photoAt(t);
      if (entry !== shown) show(entry, TRANSITIONS[transIdx++ % TRANSITIONS.length]);
    }
    updateProgress(t);
    const label = fmtTime(t) + " / " + fmtTime(audio.duration || CLIP_S);
    if (timeDisplay.textContent !== label) timeDisplay.textContent = label;
    requestAnimationFrame(frame);
  }

  function start() {
    clearTimeout(coverTimer);
    coverTimer = null;
    started = true;
    audio.play().catch(() => {});
    updateToggle();
  }

  function playCover() {
    started = false;
    transIdx = 0;
    show(COVER, shown ? "fade" : null);
    clearTimeout(coverTimer);
    coverTimer = setTimeout(start, COVER_MS);
    updateToggle();
  }

  function openGift(fromKeyboard) {
    if (opened) return;
    opened = true;
    giftScreen.classList.add("gone");
    setTimeout(() => {
      giftScreen.hidden = true;
      if (fromKeyboard === true || usingKeyboard) btnToggle.focus({ preventScroll: true });
    }, 900);
    // iOS solo deja sonar el audio si play() se llama dentro del clic: se desbloquea
    // en silencio ahora y suena de verdad al acabar la portada.
    audio.muted = true;
    audio.play().catch(() => {}).finally(() => {
      audio.muted = false;
      if (started) return; // ya se pulsó reproducir
      audio.pause();
      audio.currentTime = 0;
      playCover();
    });
  }

  function toggle() {
    if (!started && coverTimer !== null) { // pausa durante la portada
      clearTimeout(coverTimer);
      coverTimer = null;
      updateToggle();
    } else if (!started) start();
    else if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  }

  function showFinale() {
    finale.hidden = false;
    finale.classList.remove("shown");
    void finale.offsetWidth;
    finale.classList.add("shown");
    if (usingKeyboard) btnReplay.focus({ preventScroll: true });
  }

  function replay() {
    finale.hidden = true;
    audio.pause();
    audio.currentTime = 0;
    playCover();
    if (usingKeyboard) btnToggle.focus({ preventScroll: true });
  }

  // Sin tocar nada 2.5 s mientras suena, el reproductor se oculta para dejar ver la foto.
  let idleTimer = null;
  function wake() {
    document.body.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (isPlaying()) document.body.classList.add("idle");
    }, 2500);
  }
  ["pointermove", "pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, wake, { passive: true }));
  document.addEventListener("keydown", () => { usingKeyboard = true; });
  document.addEventListener("pointerdown", () => { usingKeyboard = false; });

  giftScreen.addEventListener("click", () => openGift(false));
  giftScreen.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openGift(true); }
  });
  btnToggle.addEventListener("click", toggle);
  btnReplay.addEventListener("click", replay);
  ["play", "pause"].forEach((ev) => audio.addEventListener(ev, () => { updateToggle(); wake(); }));
  audio.addEventListener("loadedmetadata", sizeSegments);
  audio.addEventListener("ended", () => { updateToggle(); showFinale(); });

  show(COVER, null);
  updateToggle();
  giftScreen.focus();
  requestAnimationFrame(frame);
})();
