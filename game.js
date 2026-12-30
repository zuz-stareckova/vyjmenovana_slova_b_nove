/* ==========================================================================
   ZÁHADA ZTRACENÉHO B-KRYSTALU – Herní logika (4. třída + 3. třída)
   ========================================================================== */

const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbwrzH8HhdeTtNlWxYnG4SlunbOXVE0tK2jIbLyiNk7Oc162-MSdju8kFh81Bb7hzPnPnw/exec";

const stationCodes = { 1: "3", 2: "7", 3: "1", 4: "9", 5: "4" };
const FINAL_CODE = "37194";

/* === STAV HRY === */
const state = {
  playerName: "Detektiv",
  classCode: "",
  sessionId: "", // <-- přidat tento řádek
  mode: "standard", // "standard" = 4. třída, "easy" = 3. třída
  startTime: 0,
  completed: { 1: false, 2: false, 3: false, 4: false, 5: false },
  currentStation: 0,
  currentHint:
    "Klikni na kteroukoliv ze 5 komnat na mapě hradu a získej všechny číslice kódu k truhle!",
  soundOn: true,
  mistakes: 0,
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
  hintsUsed: 0,
  hintsByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  resultsSent: false,
};

/* === OPRAVA OBRÁZKŮ === */
function fixImage(imgElement, baseName, fallbackEmoji) {
  if (!imgElement.dataset.step) {
    imgElement.dataset.step = "1";
    imgElement.src = baseName + ".jpg";
  } else if (imgElement.dataset.step === "1") {
    imgElement.dataset.step = "2";
    imgElement.src = baseName + ".jpeg";
  } else if (imgElement.dataset.step === "2") {
    imgElement.dataset.step = "3";
    imgElement.src = baseName + ".png";
  } else {
    imgElement.onerror = null;
    if (!fallbackEmoji) {
      imgElement.style.display = "none";
      return;
    }
    const span = document.createElement("span");
    span.innerText = fallbackEmoji;
    span.style.fontSize = "2.2rem";
    imgElement.replaceWith(span);
  }
}

/* === POČÍTADLO PŘEHRÁNÍ === */
function updatePlayCounterUI(count) {
  const text = `🎮 Odehráno celkem: ${count}×`;
  const loginCounter = document.getElementById("global-play-counter");
  const hubCounter = document.getElementById("hub-play-counter");
  if (loginCounter) loginCounter.textContent = text;
  if (hubCounter) hubCounter.textContent = text;
}

async function loadGlobalPlayCounter() {
  const localFallback = Number(
    localStorage.getItem("bkrystal_play_count") || "0",
  );
  updatePlayCounterUI(localFallback);
  if (!GOOGLE_SHEET_URL) return;

  try {
    const res = await fetch(`${GOOGLE_SHEET_URL}?action=stats`);
    const data = await res.json();
    if (data && typeof data.totalPlays === "number") {
      localStorage.setItem("bkrystal_play_count", String(data.totalPlays));
      updatePlayCounterUI(data.totalPlays);
    }
  } catch (_) {}
}

function trackGamePlay(modeName) {
  const storageKey = "bkrystal_play_count";
  const currentCount = Number(localStorage.getItem(storageKey) || "0") + 1;
  localStorage.setItem(storageKey, String(currentCount));
  updatePlayCounterUI(currentCount);

  if (!GOOGLE_SHEET_URL) return;
  const modeLabel =
    modeName === "easy" ? "Úniková hra (3. třída)" : "Úniková hra (4. třída)";

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      event: "start_game",
      sessionId: state.sessionId, // <-- přidat tento řádek
      code: state.classCode || "Volná hra",
      name: state.playerName,
      game: "Vyjmenovaná slova po B",
      modeLabel: modeLabel,
    }),
  }).catch(() => {});
}

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.18) {
  if (!state.soundOn) return;
  try {
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioCtx.currentTime + duration,
    );
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

function playSuccess() {
  playTone(523.25, "triangle", 0.14);
  setTimeout(() => playTone(659.25, "triangle", 0.14), 120);
  setTimeout(() => playTone(783.99, "triangle", 0.25), 240);
}

function playError() {
  playTone(210, "sawtooth", 0.24);
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = state.soundOn ? "🔊" : "🔇";
}

function recordMistake(stationName, detail) {
  state.mistakes++;
  if (state.currentStation >= 1 && state.currentStation <= 5) {
    state.mistakesByStation[state.currentStation] =
      (state.mistakesByStation[state.currentStation] || 0) + 1;
  }
  const entry = `${stationName}: ${detail}`;
  if (!state.mistakeDetails.includes(entry)) {
    state.mistakeDetails.push(entry);
  }
  sendResultsToGoogleSheet(false); // <-- přidat tento řádek
}

/* === PŘIHLÁŠENÍ KÓDEM A ROZCESTNÍK === */
async function verifyCodeAndOpenHub() {
  const nameInput = document.getElementById("player-name").value.trim();
  const codeInput = document
    .getElementById("class-code")
    .value.trim()
    .toUpperCase();
  const errEl = document.getElementById("login-error");
  const loginBtn = document.getElementById("btn-login");

  if (!codeInput) {
    errEl.textContent = "Zadej prosím přístupový kód od paní učitelky.";
    errEl.classList.remove("hidden");
    return;
  }

  errEl.classList.add("hidden");
  loginBtn.disabled = true;
  const origText = loginBtn.textContent;
  loginBtn.textContent = "⏳ Ověřuji kód...";

  try {
    const res = await fetch(
      `${GOOGLE_SHEET_URL}?action=check&code=${encodeURIComponent(codeInput)}`,
    );
    const data = await res.json();

    if (!data.valid) {
      errEl.textContent = data.message || "Neplatný přístupový kód.";
      errEl.classList.remove("hidden");
      return;
    }

    state.playerName = nameInput || data.name || "Detektiv";
    state.classCode = codeInput;

    sessionStorage.setItem(
      "bkrystal_auth",
      JSON.stringify({
        playerName: state.playerName,
        classCode: state.classCode,
      }),
    );

    openHubScreen();
  } catch (_) {
    errEl.textContent =
      "Nepodařilo se spojit se serverem. Zkontroluj připojení k internetu.";
    errEl.classList.remove("hidden");
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = origText;
  }
}

function openHubScreen() {
  document.getElementById("screen-login").classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("guide-widget").classList.add("hidden");
  document.getElementById("hub-floating-btn").classList.add("hidden");

  const hubBadge = document.getElementById("hub-user-badge");
  if (hubBadge) {
    hubBadge.textContent = `👤 ${state.playerName} • Kód: ${state.classCode}`;
  }

  document.getElementById("screen-hub").classList.remove("hidden");
}

function logoutToLogin() {
  sessionStorage.removeItem("bkrystal_auth");
  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("screen-login").classList.remove("hidden");
}

function resetGameProgress() {
  state.completed = { 1: false, 2: false, 3: false, 4: false, 5: false };
  state.currentStation = 0;
  state.mistakes = 0;
  state.mistakeDetails = [];
  state.mistakesByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.hintsUsed = 0;
  state.hintsByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.resultsSent = false;

  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    if (pin) {
      pin.classList.remove("done");
      const chk = pin.querySelector(".pin-check");
      if (chk) chk.classList.add("hidden");
    }
    const digitEl = document.getElementById(`digit-${i}`);
    if (digitEl) {
      digitEl.textContent = "?";
      digitEl.classList.remove("unlocked");
    }
  }

  const chestPin = document.getElementById("pin-chest");
  if (chestPin) {
    chestPin.classList.add("locked");
    chestPin.classList.remove("ready");
  }
}

function launchEscapeGame(mode = "standard") {
  state.mode = mode;
  resetGameProgress();
  state.sessionId = `esc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`; // <-- přidat tento řádek
  trackGamePlay(mode);
  state.startTime = Date.now();

  const gradeLabel = mode === "easy" ? "3. třída" : "4. třída";
  const titleEl = document.getElementById("top-game-title");
  if (titleEl) {
    titleEl.innerHTML = `
      <img src="icon_crystal.png" alt="Krystal" class="title-icon" onerror="fixImage(this, 'icon_crystal', '💎')" />
      Záhada B-krystalu (${gradeLabel})
    `;
  }

  document.getElementById("player-badge").textContent =
    `${state.playerName} (${state.classCode})`;
  document.getElementById("btn-sound").textContent = state.soundOn
    ? "🔊"
    : "🔇";

  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");
  document.getElementById("hub-floating-btn").classList.remove("hidden");

  showMap();
  playSuccess();
}

/* === OPUŠTĚNÍ ROZEHRANÉ HRY === */
function confirmLeaveGame() {
  document.getElementById("modal-leave-game").classList.remove("hidden");
}

function closeLeaveModal() {
  document.getElementById("modal-leave-game").classList.add("hidden");
}

function goToHubNow() {
  closeLeaveModal();
  resetGameProgress();
  openHubScreen();
}

/* === NAVIGACE === */
function showMap() {
  state.currentStation = 0;
  state.currentHint =
    "Klikni na kteroukoliv ze 5 komnat na mapě hradu. Až získáš všech 5 číslic kódu, odemkni truhlu uprostřed!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");
  document.getElementById("guide-widget").classList.remove("hidden");
  document.getElementById("guide-bubble").classList.add("hidden");
  document.getElementById("btn-back-map").classList.add("invisible-slot");

  let count = 0;
  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    const digitEl = document.getElementById(`digit-${i}`);
    if (state.completed[i]) {
      count++;
      if (pin) {
        pin.classList.add("done");
        const chk = pin.querySelector(".pin-check");
        if (chk) chk.classList.remove("hidden");
      }
      if (digitEl) {
        digitEl.textContent = stationCodes[i];
        digitEl.classList.add("unlocked");
      }
    }
  }

  const chestPin = document.getElementById("pin-chest");
  const chestLabel = document.getElementById("chest-label");
  if (count === 5) {
    chestPin.classList.remove("locked");
    chestPin.classList.add("ready");
    chestLabel.textContent = "🔓 Odemknout truhlu! (5/5)";
    state.currentHint =
      "Hurá! Máš všech 5 číslic kódu (3-7-1-9-4). Klikni na truhlu s B-krystalem uprostřed!";
  } else {
    chestLabel.textContent = `🔒 Truhla s krystalem (${count}/5)`;
  }
}

function completeStation(id) {
  state.completed[id] = true;
  const digitEl = document.getElementById(`digit-${id}`);
  if (digitEl) {
    digitEl.textContent = stationCodes[id];
    digitEl.classList.add("unlocked");
  }
  playSuccess();

  const box = document.getElementById("station-feedback");
  box.innerHTML = `
    <div>🎉 Výborně! Získal jsi číslici <strong>${stationCodes[id]}</strong> do kódu k truhle!</div>
    <button class="btn-primary" style="margin-top: 10px;" onclick="showMap()">Zpět na mapu hradu ➔</button>
  `;
  box.className = "feedback-box ok";
  box.classList.remove("hidden");
}

function showFeedback(text, isOk) {
  const box = document.getElementById("station-feedback");
  box.textContent = text;
  box.className = "feedback-box " + (isOk ? "ok" : "err");
  box.classList.remove("hidden");
}

const stationConfigs = {
  1: {
    title: "1. Komnata zrcadel",
    desc: "Klikni na zrcadlo se slovem, které významem správně patří do věty.",
    bg: "komnata1.jpg",
  },
  2: {
    title: "2. Truhličky slov",
    descEasy: "Roztřiď 6 kartiček do správných truhliček. Chytáky hoď do koše!",
    desc: "Roztřiď kartičky do správných truhliček podle příbuznosti. Chytáky hoď do koše!",
    bg: "komnata2.jpg",
  },
  3: {
    title: "3. Hradní bludiště",
    desc: "Vyber vždy pravopisně správnou větu a doveď korunu až ke krystalu!",
    bg: "komnata3.jpg",
  },
  4: {
    title: "4. Detektivní lupa",
    descEasy:
      "V každém dopise jsou 3 pravopisné chyby. Klikni na ně a oprav je!",
    desc: "V každém dopise jsou 4 pravopisné chyby. Klikni na ně a oprav je!",
    bg: "komnata4.jpg",
  },
  5: {
    title: "5. Kouzelná váha",
    desc: "Rozlušti hádanky a polož na misku váhy správné závaží.",
    bg: "komnata5.jpg",
  },
};

function openStation(id) {
  state.currentStation = id;
  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");
  document.getElementById("btn-back-map").classList.remove("invisible-slot");
  document.getElementById("guide-bubble").classList.add("hidden");

  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent =
    state.mode === "easy" && cfg.descEasy ? cfg.descEasy : cfg.desc;
  document.getElementById("station-bg").style.backgroundImage =
    `url('${cfg.bg}')`;

  const body = document.getElementById("station-body");
  body.innerHTML = "";

  if (id === 1) renderMirrors(body);
  if (id === 2) renderChests(body);
  if (id === 3) renderMaze(body);
  if (id === 4) renderBook(body);
  if (id === 5) renderScale(body);
}

/* === 1. KOMNATA ZRCADEL (3. tř.: 6 vět / 4. tř.: 10 vět) === */
function renderMirrors(container) {
  const allData = [
    {
      s: "V neděli chceme všichni _______ doma a hrát hry.",
      l: ["BÝT", "(existovat)"],
      r: ["BÍT", "(tlouct)"],
      c: "left",
      h: "Nikdo nikoho netluče! Chceme se doma nacházet – to je vyjmenované slovo BÝT.",
    },
    {
      s: "Musím si _______ vybitý mobil, abych mohl zavolat.",
      l: ["DOBÝT", "(získat hrad)"],
      r: ["DOBÍT", "(doplnit energii)"],
      c: "right",
      h: "Doplňujeme energii do baterky, neobsazujeme hrad. Píšeme měkké I (dobít).",
    },
    {
      s: "Na zahradě rostlo jen vysoké _______ a plevel.",
      l: ["BÝLÍ", "(plevel, rostliny)"],
      r: ["BÍLÝ", "(barva jako sníh)"],
      c: "left",
      h: "Býlí je plevel a souvisí se slovem bylina (tvrdé Y).",
    },
    {
      s: "Kuba se snažil _______ úkol co nejrychleji a udělal chyby.",
      l: ["ODBÍT", "(zazvonit – hodiny)"],
      r: ["ODBÝT", "(udělat nedbale)"],
      c: "right",
      h: "Odfláknout práci je příbuzné ke slovu BÝT (odbýt).",
    },
    {
      s: "Kde jsi _______ celé dopoledne, když jsme tě hledali?",
      l: ["BYL", "(nacházel se)"],
      r: ["BIL", "(tloukl)"],
      c: "left",
      h: "Jde o tvar vyjmenovaného slova BÝT (nacházet se), proto tvrdé Y.",
    },
    {
      s: "Slepice v kurníku si na noc sedly na dřevěné _______.",
      l: ["BYDLO", "(příbytek, domov)"],
      r: ["BIDLO", "(tyč pro drůbež)"],
      c: "right",
      h: "Tyč v kurníku se píše s měkkým I (bidlo). Tvrdé Y má jen obydlí.",
    },
    // Od 7. věty pro 4. třídu
    {
      s: "Starý hradní orloj v poledne hlasitě _______ dvanáctkrát.",
      l: ["BYL", "(existoval)"],
      r: ["BIL", "(tloukl, odbíjel)"],
      c: "right",
      h: "Hodiny odbíjely (tloukly), neexistovaly. Proto píšeme měkké I (bil).",
    },
    {
      s: "Zámecký pán dokázal poctivou prací _______ velké bohatství.",
      l: ["NABÍT", "(doplnit zbraň)"],
      r: ["NABÝT", "(získat majetek)"],
      c: "right",
      h: "Získat majetek souvisí se slovem BÝT – píšeme tvrdé Y (nabýt).",
    },
    {
      s: "Tesař musel hřebíky pevně _______ uvolněné prkno na mostě.",
      l: ["PŘIBÍT", "(upevnit hřebíkem)"],
      r: ["PŘIBÝT", "(zvětšit množství)"],
      c: "left",
      h: "Upevnit něco tlučením kladiva souvisí se slovem BÍT (měkké I).",
    },
    {
      s: "Po jarních deštích může v hradním příkopu _______ hodně vody.",
      l: ["PŘIBÍT", "(připevnit)"],
      r: ["PŘIBÝT", "(zvětšit se)"],
      c: "right",
      h: "Zvětšit množství (bude jí víc) je od vyjmenovaného slova BÝT – tvrdé Y.",
    },
  ];

  const questions = state.mode === "easy" ? allData.slice(0, 6) : allData;
  let idx = 0;

  function draw() {
    const q = questions[idx];
    // Významy slov se zobrazí v nápovědě sovy Běly
    state.currentHint = `${q.l[0]} ${q.l[1]} × ${q.r[0]} ${q.r[1]}. ${q.h}`;
    container.innerHTML = `
      <div class="mirror-sentence-box">
        <div class="step-counter">Věta ${idx + 1} z ${questions.length}</div>
        <div>${q.s}</div>
      </div>
      <div class="mirrors-row">
        <button class="mirror-btn" data-side="left">
          <span class="mirror-word">${q.l[0]}</span>
        </button>
        <button class="mirror-btn" data-side="right">
          <span class="mirror-word">${q.r[0]}</span>
        </button>
      </div>
    `;

    container.querySelectorAll(".mirror-btn").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.side === q.c) {
          playSuccess();
          idx++;
          if (idx < questions.length) {
            document.getElementById("station-feedback").classList.add("hidden");
            draw();
          } else {
            completeStation(1);
          }
        } else {
          const picked = btn.dataset.side === "left" ? q.l[0] : q.r[0];
          recordMistake("1. Komnata zrcadel", picked);
          playError();
          showFeedback("Tohle zrcadlo se zamlžilo, zkus druhé!", false);
        }
      };
    });
  }

  draw();
}

/* === 2. TRUHLIČKY SLOV (3. tř.: 1 kolo, 4 truhličky / 4. tř.: 2 kola, 5 truhliček) === */
function renderChests(container) {
  const easyRound = [
    {
      title: "Základní výprava po B",
      chests: [
        { id: "BYT", title: "1. BÝT", items: [] },
        { id: "BYDLIT", title: "2. BYDLIT", items: [] },
        { id: "BYT_DUM", title: "3. BYT", items: [] },
        { id: "NABYTEK", title: "4. NÁBYTEK", items: [] },
      ],
      words: [
        {
          text: "bývalý",
          target: "BYT",
          hint: "„bývalý“ souvisí se slovem BÝT.",
        },
        {
          text: "bydliště",
          target: "BYDLIT",
          hint: "„bydliště“ souvisí se slovem BYDLIT.",
        },
        {
          text: "bytový",
          target: "BYT_DUM",
          hint: "„bytový“ patří do truhličky BYT.",
        },
        {
          text: "nábytkář",
          target: "NABYTEK",
          hint: "„nábytkář“ vyrábí nábytek.",
        },
        {
          text: "bílý (sníh)",
          target: "TRAP",
          hint: "Chyták! Barva „bílý“ má měkké Í → koš!",
        },
        {
          text: "bidlo (pro slepice)",
          target: "TRAP",
          hint: "Chyták! Dřevěné „bidlo“ má měkké I → koš!",
        },
      ],
    },
  ];

  const standardRounds = [
    {
      title: "1. část: Základní slova po B",
      chests: [
        { id: "BYT", title: "1. BÝT", items: [] },
        { id: "BYDLIT", title: "2. BYDLIT", items: [] },
        { id: "OBYVATEL", title: "3. OBYVATEL", items: [] },
        { id: "BYT_DUM", title: "4. BYT", items: [] },
        { id: "PRIBYTEK", title: "5. PŘÍBYTEK", items: [] },
      ],
      words: [
        {
          text: "bývalý",
          target: "BYT",
          hint: "„bývalý“ patří do truhličky BÝT.",
        },
        {
          text: "živobytí",
          target: "BYT",
          hint: "„živobytí“ je od slova BÝT.",
        },
        {
          text: "bydliště",
          target: "BYDLIT",
          hint: "„bydliště“ patří do BYDLIT.",
        },
        {
          text: "zabydlet se",
          target: "BYDLIT",
          hint: "„zabydlet se“ patří do BYDLIT.",
        },
        {
          text: "obyvatelstvo",
          target: "OBYVATEL",
          hint: "„obyvatelstvo“ patří do OBYVATEL.",
        },
        {
          text: "neobyvatelný",
          target: "OBYVATEL",
          hint: "„neobyvatelný“ patří do OBYVATEL.",
        },
        { text: "bytový", target: "BYT_DUM", hint: "„bytový“ patří do BYT." },
        {
          text: "podnájemní byt",
          target: "BYT_DUM",
          hint: "„podnájemní byt“ patří do BYT.",
        },
        {
          text: "přibývat",
          target: "PRIBYTEK",
          hint: "„přibývat“ patří do PŘÍBYTEK.",
        },
        {
          text: "přebytek",
          target: "PRIBYTEK",
          hint: "„přebytek“ patří do PŘÍBYTEK.",
        },
        {
          text: "bít (bubnovat)",
          target: "TRAP",
          hint: "Chyták! „bít“ má měkké I → koš!",
        },
        {
          text: "bidlo (pro slepice)",
          target: "TRAP",
          hint: "Chyták! „bidlo“ má měkké I → koš!",
        },
        {
          text: "bílý (sníh)",
          target: "TRAP",
          hint: "Chyták! „bílý“ má měkké Í → koš!",
        },
        {
          text: "bizon",
          target: "TRAP",
          hint: "Chyták! „bizon“ je cizí slovo s I → koš!",
        },
      ],
    },
    {
      title: "2. část: Další poklady po B",
      chests: [
        { id: "NABYTEK", title: "1. NÁBYTEK", items: [] },
        { id: "DOBYTEK", title: "2. DOBYTEK", items: [] },
        { id: "OBYCEJ", title: "3. OBYČEJ", items: [] },
        { id: "BYSTRY", title: "4. BYSTRÝ", items: [] },
        { id: "BYLINA", title: "5. BYLINA", items: [] },
      ],
      words: [
        {
          text: "nábytkář",
          target: "NABYTEK",
          hint: "„nábytkář“ patří do NÁBYTEK.",
        },
        {
          text: "nábytkový",
          target: "NABYTEK",
          hint: "„nábytkový“ patří do NÁBYTEK.",
        },
        {
          text: "dobytče",
          target: "DOBYTEK",
          hint: "„dobytče“ patří do DOBYTEK.",
        },
        {
          text: "dobytkářství",
          target: "DOBYTEK",
          hint: "„dobytkářství“ patří do DOBYTEK.",
        },
        {
          text: "obyčejný",
          target: "OBYCEJ",
          hint: "„obyčejný“ patří do OBYČEJ.",
        },
        {
          text: "neobyčejně",
          target: "OBYCEJ",
          hint: "„neobyčejně“ patří do OBYČEJ.",
        },
        {
          text: "bystřina",
          target: "BYSTRY",
          hint: "„bystřina“ patří do BYSTRÝ.",
        },
        {
          text: "bystrozraký",
          target: "BYSTRY",
          hint: "„bystrozraký“ patří do BYSTRÝ.",
        },
        {
          text: "bylinkový",
          target: "BYLINA",
          hint: "„bylinkový“ patří do BYLINA.",
        },
        {
          text: "býložravec",
          target: "BYLINA",
          hint: "„býložravec“ patří do BYLINA.",
        },
        {
          text: "nabít (mobil)",
          target: "TRAP",
          hint: "Chyták! „nabít“ má měkké Í → koš!",
        },
        {
          text: "dobýt (hrad)",
          target: "TRAP",
          hint: "Chyták! „dobýt“ patří ke slovu BÝT, ne do DOBYTEK → koš!",
        },
        {
          text: "bič",
          target: "TRAP",
          hint: "Chyták! „bič“ má měkké I → koš!",
        },
        {
          text: "bílkovina",
          target: "TRAP",
          hint: "Chyták! „bílkovina“ má měkké Í → koš!",
        },
      ],
    },
  ];

  const rounds = state.mode === "easy" ? easyRound : standardRounds;
  rounds.forEach((r) => r.words.sort(() => Math.random() - 0.5));

  let roundIdx = 0;
  let trapItems = [];
  let selectedWordIdx = null;

  function handlePlace(wordIdx, targetId) {
    const r = rounds[roundIdx];
    const word = r.words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") trapItems.push(word.text);
      else r.chests.find((c) => c.id === targetId)?.items.push(word.text);

      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();

      if (r.words.every((w) => w.done)) {
        roundIdx++;
        if (roundIdx < rounds.length) {
          trapItems = [];
          draw();
          showFeedback(
            "Skvěle! První pětice truhliček je plná. Teď druhá!",
            true,
          );
        } else {
          container.innerHTML = `
            <div class="mirror-sentence-box">
              <div class="step-counter">Hotovo: ${rounds.length} / ${rounds.length}</div>
              <div>Výborně! Roztřídil jsi všechna příbuzná slova po B i chytáky!</div>
            </div>
          `;
          completeStation(2);
        }
      } else {
        draw();
      }
    } else {
      recordMistake("2. Truhličky slov", word.text);
      playError();
      showFeedback(
        word.target === "TRAP"
          ? `Pozor! „${word.text}“ je chyták a nepatří do žádné truhličky. Hoď ho do koše!`
          : `Slovo „${word.text}“ do této truhličky nepatří. Zkus jinou!`,
        false,
      );
    }
  }

  function draw() {
    const r = rounds[roundIdx];
    const nextW = r.words.find((w) => !w.done);
    if (nextW) state.currentHint = nextW.hint;
    const remaining = r.words.filter((w) => !w.done).length;
    const colsClass =
      r.chests.length === 4 ? "four-chests-row" : "five-chests-row";

    container.innerHTML = `
      <div style="text-align:center; margin-bottom:8px;">
        <span class="step-counter">Kolo ${roundIdx + 1} / ${rounds.length} (${r.title}) • Zbývá: ${remaining}</span>
      </div>

      <div class="drag-words-pool">
        ${r.words
          .map((w, i) =>
            w.done
              ? ""
              : `<div class="drag-card ${selectedWordIdx === i ? "selected-card" : ""}" draggable="true" data-i="${i}">🪵 ${w.text}</div>`,
          )
          .join("")}
      </div>

      <div class="${colsClass}">
        ${r.chests
          .map(
            (c) => `
          <div class="chest-dropzone chest-mini" data-target="${c.id}">
            <img src="truhla_y.jpg" alt="${c.title}" class="chest-img-mini" onerror="this.style.display='none'" />
            <h4>${c.title}</h4>
            <div class="chest-items">
              ${c.items.map((t) => `<span class="sorted-badge">${t}</span>`).join("")}
            </div>
          </div>
        `,
          )
          .join("")}
      </div>

      <div class="chest-dropzone trap-zone" data-target="TRAP">
        <div class="trap-header">🗑️ <strong>Koš na chytáky (nepříbuzná slova)</strong> – sem odlož slova, která nepatří do žádné truhličky</div>
        <div class="chest-items">
          ${trapItems.map((t) => `<span class="trap-badge">${t}</span>`).join("")}
        </div>
      </div>
    `;

    container.querySelectorAll(".drag-card").forEach((card) => {
      const idx = Number(card.dataset.i);
      card.addEventListener("click", () => {
        selectedWordIdx = selectedWordIdx === idx ? null : idx;
        draw();
      });
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", String(idx));
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));
    });

    container.querySelectorAll(".chest-dropzone").forEach((zone) => {
      zone.addEventListener("click", () => {
        if (selectedWordIdx !== null)
          handlePlace(selectedWordIdx, zone.dataset.target);
      });
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", () =>
        zone.classList.remove("drag-over"),
      );
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        handlePlace(
          Number(e.dataTransfer.getData("text/plain")),
          zone.dataset.target,
        );
      });
    });
  }

  draw();
}

/* === 3. HRADNÍ BLUDIŠTĚ (3. tř.: 6 kroků / 4. tř.: 10 kroků) === */
function renderMaze(container) {
  const isEasy = state.mode === "easy";
  const pathCoords = isEasy
    ? [
        [0, 0],
        [1, 0],
        [1, 1],
        [2, 1],
        [2, 2],
        [3, 2],
        [3, 3],
      ]
    : [
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1],
        [2, 2],
        [1, 2],
        [0, 2],
        [0, 3],
        [1, 3],
        [2, 3],
        [3, 3],
      ];

  const steps = isEasy
    ? [
        {
          prompt: "1. Vyber správnou větu:",
          good: {
            label: "Naši bývalí sousedé mají nový byt.",
            hint: "„bývalí“ (BÝT) i „byt“ mají Y.",
          },
          bad: {
            label: "To je můj bívalý kamarád.",
            hint: "„bývalý“ se píše s Y.",
          },
        },
        {
          prompt: "2. Která věta je bez chyby?",
          good: {
            label: "Na louce se páslo stádo dobytka.",
            hint: "„dobytka“ je od DOBYTEK → Y.",
          },
          bad: {
            label: "Farmář má hodně dobitku.",
            hint: "„dobytka“ se píše s Y.",
          },
        },
        {
          prompt: "3. Kudy vede cesta dál?",
          good: {
            label: "Slepice v kurníku seděly na bidle.",
            hint: "Tyč „bidlo“ má měkké I.",
          },
          bad: {
            label: "Pálí ho dobré bidlo.",
            hint: "„bydlo“ (domov) má tvrdé Y.",
          },
        },
        {
          prompt: "4. Která věta je správně?",
          good: {
            label: "Bystrá veverka vyšplhala na strom.",
            hint: "„Bystrá“ má tvrdé Y.",
          },
          bad: {
            label: "Bistrá dívka se hlásila.",
            hint: "„bystrá“ se píše s Y.",
          },
        },
        {
          prompt: "5. Předposlední krok:",
          good: {
            label: "Babička nasušila léčivé byliny.",
            hint: "„byliny“ mají tvrdé Y.",
          },
          bad: {
            label: "Na louce rostou biliny.",
            hint: "„byliny“ se píší s Y.",
          },
        },
        {
          prompt: "6. Poslední krok ke krystalu:",
          good: {
            label: "Z nebe padaly bílé sněhové vločky.",
            hint: "Barva „bílé“ má měkké Í.",
          },
          bad: {
            label: "Mám ráda býlý sníh.",
            hint: "Barva „bílé“ se píše s Í.",
          },
        },
      ]
    : [
        {
          prompt: "1. Vyber pravopisně správnou větu:",
          good: {
            label: "Naši bývalí sousedé se odstěhovali do nového bytu.",
            hint: "„bývalí“ i „bytu“ mají Y.",
          },
          bad: {
            label: "Bívalí žáci naší školy jsou úspěšnýmí sportovci.",
            hint: "„bývalí“ a „bytu“ mají Y.",
          },
        },
        {
          prompt: "2. Která věta je bez chyby?",
          good: {
            label: "Na louce se páslo stádo strakatého dobytka.",
            hint: "„dobytka“ má tvrdé Y.",
          },
          bad: {
            label: "Hospodář zahnal zatoulané dobitče.",
            hint: "„dobytče“ má tvrdé Y.",
          },
        },
        {
          prompt: "3. Kudy vede cesta dál?",
          good: {
            label: "Dědeček vytesal pro slepice nové dřevěné bidlo.",
            hint: "„bidlo“ (tyč) má I.",
          },
          bad: {
            label: "Slepice vyletěly na vysoké bydlo.",
            hint: "Tyč v kurníku je „bidlo“ s I.",
          },
        },
        {
          prompt: "4. Která věta je správně?",
          good: {
            label: "Bystrá veverka vyšplhala až do koruny stromu.",
            hint: "„Bystrá“ má tvrdé Y.",
          },
          bad: {
            label: "Horská bistrá říčka tekla údolím.",
            hint: "„bystrá“ má tvrdé Y.",
          },
        },
        {
          prompt: "5. Polovina bludiště:",
          good: {
            label: "Babička nasušila voňavé léčivé byliny.",
            hint: "„byliny“ mají tvrdé Y.",
          },
          bad: {
            label: "U plotu rostlo vysoké bílí.",
            hint: "Plevel „býlí“ má tvrdé Ý.",
          },
        },
        {
          prompt: "6. Dávej pozor na i/y:",
          good: {
            label: "Na obloze se vznášely bílé sněhové vločky.",
            hint: "Barva „bílé“ má Í.",
          },
          bad: {
            label: "Rytíř jel na býlém koni.",
            hint: "Barva „bílém“ má Í.",
          },
        },
        {
          prompt: "7. Který nápis je správně?",
          good: {
            label: "Truhlář vyrobil dubový nábytek.",
            hint: "„nábytek“ má tvrdé Y.",
          },
          bad: {
            label: "Nezapomeň si nabýt mobil.",
            hint: "Nabít baterii má měkké Í.",
          },
        },
        {
          prompt: "8. Zbývají 3 kroky:",
          good: {
            label: "Na louce cvrlikala luční kobylka.",
            hint: "„kobylka“ má tvrdé Y.",
          },
          bad: {
            label: "U cesty stál kobilí pomník.",
            hint: "„kobylí“ má tvrdé Y.",
          },
        },
        {
          prompt: "9. Předposlední krok:",
          good: {
            label: "Obyvatelé dodržovali staré obyčeje.",
            hint: "Obě slova mají Y.",
          },
          bad: {
            label: "Pán dokázal dobít pevnost.",
            hint: "Dobýt hrad má tvrdé Ý.",
          },
        },
        {
          prompt: "10. Poslední krok ke krystalu:",
          good: {
            label: "V zoo jsme viděli mohutného bizona.",
            hint: "„bizon“ má měkké I.",
          },
          bad: {
            label: "Kočí práskl koženým byčem.",
            hint: "„bičem“ má měkké I.",
          },
        },
      ];

  let stepIdx = 0;
  let hasLock = false;
  let swapOrder = Math.random() > 0.5;

  function renderSvgMaze(currentStep, showLock) {
    const cell = 60,
      pad = 14,
      w = 4 * cell + pad * 2,
      h = 4 * cell + pad * 2;
    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords
        .slice(0, currentStep + 1)
        .some(([pc, pr]) => pc === c && pr === r);

    let cellsSvg = "";
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = pad + c * cell,
          y = pad + r * cell;
        cellsSvg += isPath(c, r)
          ? `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12" fill="${isVisited(c, r) ? "rgba(254,243,199,0.96)" : "rgba(255,251,235,0.78)"}" stroke="${isVisited(c, r) ? "#f59e0b" : "rgba(180,130,70,0.45)"}" stroke-width="${isVisited(c, r) ? "2.5" : "1.5"}" />`
          : `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12" fill="#451a03" stroke="#92400e" stroke-width="2" />`;
      }
    }

    const goal = pathCoords[pathCoords.length - 1];
    const cur = pathCoords[Math.min(currentStep, pathCoords.length - 1)];

    return `
      <svg viewBox="0 0 ${w} ${h}" class="maze-svg-board" aria-label="Hradní bludiště">
        <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="18" fill="rgba(15,23,42,0.9)" stroke="#fbbf24" stroke-width="3" />
        ${cellsSvg}
        <text x="${pad + cell / 2}" y="${pad + 13}" text-anchor="middle" font-size="8" font-weight="800" fill="#92400e">START</text>
        <g transform="translate(${pad + goal[0] * cell + cell / 2}, ${pad + goal[1] * cell + cell / 2})">
          <circle r="18" fill="#bae6fd" />
          <text y="7" text-anchor="middle" font-size="22">💎</text>
        </g>
        <g transform="translate(${pad + cur[0] * cell + cell / 2}, ${pad + cur[1] * cell + cell / 2})">
          <circle r="19" fill="${showLock ? "#fee2e2" : "#fffbeb"}" stroke="${showLock ? "#dc2626" : "#d97706"}" stroke-width="3" />
          <text y="7" text-anchor="middle" font-size="21">${showLock ? "🔒" : "👑"}</text>
        </g>
      </svg>
    `;
  }

  window._mazePick = (isGood) => {
    const s = steps[stepIdx];
    if (isGood) {
      hasLock = false;
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();
      stepIdx++;
      swapOrder = Math.random() > 0.5;
      if (stepIdx >= steps.length) {
        container.innerHTML = `<div class="maze-layout">${renderSvgMaze(steps.length, false)}<div class="maze-controls-card"><div class="step-counter">Cíl dosažen! ${steps.length}/${steps.length}</div><p class="maze-prompt">👑 Královská koruna prošla celým bludištěm!</p></div></div>`;
        completeStation(3);
      } else draw();
    } else {
      recordMistake("3. Hradní bludiště", s.bad.label);
      playError();
      hasLock = true;
      if (stepIdx > 0) stepIdx--;
      swapOrder = Math.random() > 0.5;
      draw();
      showFeedback(`${s.bad.hint} Vracíš se o políčko zpět!`, false);
    }
  };

  function draw() {
    const s = steps[stepIdx];
    state.currentHint = s.good.hint;
    const btnGood = `<button class="maze-sign-btn" onclick="window._mazePick(true)">🪧 ${s.good.label}</button>`;
    const btnBad = `<button class="maze-sign-btn" onclick="window._mazePick(false)">🪧 ${s.bad.label}</button>`;
    container.innerHTML = `
      <div class="maze-layout">
        ${renderSvgMaze(stepIdx, hasLock)}
        <div class="maze-controls-card">
          <div class="step-counter">Krok ${stepIdx + 1} z ${steps.length}</div>
          <p class="maze-prompt">${s.prompt}</p>
          <div class="maze-signs-col">${swapOrder ? btnBad + btnGood : btnGood + btnBad}</div>
        </div>
      </div>
    `;
  }

  draw();
}

/* === 4. DETEKTIVNÍ LUPA (3. tř.: 2 dopisy po 3 chybách / 4. tř.: 3 dopisy po 4 chybách) === */
function renderBook(container) {
  const isEasy = state.mode === "easy";
  const targetErr = isEasy ? 3 : 4;

  const letters = isEasy
    ? [
        {
          title: "1. dopis: Zpráva z nového bytu",
          tokens: [
            { t: "Milí", err: false },
            { t: "detektivové,", err: false },
            { t: "bydlím", err: false },
            { t: "teď", err: false },
            { t: "v", err: false },
            { t: "novém", err: false },
            { t: "bitě.", err: true, fix: "bytě." },
            { t: "Hned", err: false },
            { t: "za", err: false },
            { t: "domem", err: false },
            { t: "je", err: false },
            { t: "velká", err: false },
            { t: "zelená", err: false },
            { t: "louka.", err: false },
            { t: "Na", err: false },
            { t: "louce", err: false },
            { t: "mám", err: false },
            { t: "bílého", err: false },
            { t: "bíka", err: true, fix: "býka" },
            { t: "a", err: false },
            { t: "každé", err: false },
            { t: "ráno", err: false },
            { t: "sbírám", err: false },
            { t: "léčivé", err: false },
            { t: "biliny.", err: true, fix: "byliny." },
          ],
        },
        {
          title: "2. dopis: Hlášení ze statku",
          tokens: [
            { t: "Dnes", err: false },
            { t: "ráno", err: false },
            { t: "jsme", err: false },
            { t: "opravili", err: false },
            { t: "starý", err: false },
            { t: "nábytek", err: false },
            { t: "v", err: false },
            { t: "světnici.", err: false },
            { t: "Slepice", err: false },
            { t: "seděly", err: false },
            { t: "spokojeně", err: false },
            { t: "na", err: false },
            { t: "bydle,", err: true, fix: "bidle," },
            { t: "zatímco", err: false },
            { t: "bistrý", err: true, fix: "bystrý" },
            { t: "pes", err: false },
            { t: "poctivě", err: false },
            { t: "hlídal", err: false },
            { t: "celý", err: false },
            { t: "statek.", err: false },
            { t: "Venku", err: false },
            { t: "u", err: false },
            { t: "brány", err: false },
            { t: "stála", err: false },
            { t: "kobila.", err: true, fix: "kobyla." },
          ],
        },
      ]
    : [
        {
          title: "1. dopis: Zpráva z nového bytu",
          tokens: [
            { t: "Milí", err: false },
            { t: "detektivové,", err: false },
            { t: "přebívám", err: true, fix: "přebývám" },
            { t: "už", err: false },
            { t: "týden", err: false },
            { t: "v", err: false },
            { t: "novém", err: false },
            { t: "bitě.", err: true, fix: "bytě." },
            { t: "Za", err: false },
            { t: "oknem", err: false },
            { t: "je", err: false },
            { t: "krásná", err: false },
            { t: "louka.", err: false },
            { t: "Mám", err: false },
            { t: "tam", err: false },
            { t: "bílého", err: false },
            { t: "bíka", err: true, fix: "býka" },
            { t: "a", err: false },
            { t: "každé", err: false },
            { t: "odpoledne", err: false },
            { t: "sbírám", err: false },
            { t: "voňavé", err: false },
            { t: "biliny.", err: true, fix: "byliny." },
          ],
        },
        {
          title: "2. dopis: Hlášení z hradního dvora",
          tokens: [
            { t: "Ráno", err: false },
            { t: "jsme", err: false },
            { t: "museli", err: false },
            { t: "nabít", err: false },
            { t: "velkou", err: false },
            { t: "lucernu.", err: false },
            { t: "Slepice", err: false },
            { t: "seděly", err: false },
            { t: "na", err: false },
            { t: "bydle,", err: true, fix: "bidle," },
            { t: "zatímco", err: false },
            { t: "bistrý", err: true, fix: "bystrý" },
            { t: "pes", err: false },
            { t: "věrně", err: false },
            { t: "hlídal", err: false },
            { t: "dvůr.", err: false },
            { t: "Stará", err: false },
            { t: "kobila", err: true, fix: "kobyla" },
            { t: "tiše", err: false },
            { t: "řehtala", err: false },
            { t: "a", err: false },
            { t: "všichni", err: false },
            { t: "obivatelé", err: true, fix: "obyvatelé" },
            { t: "ji", err: false },
            { t: "ráno", err: false },
            { t: "krmili.", err: false },
          ],
        },
        {
          title: "3. dopis: Tajná zpráva z výpravy",
          tokens: [
            { t: "Celý", err: false },
            { t: "den", err: false },
            { t: "jsme", err: false },
            { t: "šli", err: false },
            { t: "kolem", err: false },
            { t: "bistřiny", err: true, fix: "bystřiny" },
            { t: "a", err: false },
            { t: "v", err: false },
            { t: "trávě", err: false },
            { t: "jsme", err: false },
            { t: "viděli", err: false },
            { t: "kobilku.", err: true, fix: "kobylku." },
            { t: "Kolem", err: false },
            { t: "cesty", err: false },
            { t: "rostlo", err: false },
            { t: "vysoké", err: false },
            { t: "bílí.", err: true, fix: "býlí." },
            { t: "Statečný", err: false },
            { t: "rytíř", err: false },
            { t: "chtěl", err: false },
            { t: "dobít", err: true, fix: "dobýt" },
            { t: "hrad,", err: false },
            { t: "ale", err: false },
            { t: "strážný", err: false },
            { t: "na", err: false },
            { t: "věži", err: false },
            { t: "práskl", err: false },
            { t: "bičem.", err: false },
          ],
        },
      ];

  let letterIdx = 0;
  let selected = new Set();
  let evaluated = false;

  window._bookToggle = (idx) => {
    if (evaluated) return;
    document.getElementById("station-feedback").classList.add("hidden");
    if (selected.has(idx)) selected.delete(idx);
    else if (selected.size >= targetErr)
      return showFeedback(`Už máš označených ${targetErr} slov!`, false);
    else selected.add(idx);
    draw();
  };

  window._bookSubmit = () => {
    if (selected.size < targetErr)
      return showFeedback(
        `Označil jsi jen ${selected.size} ze ${targetErr} chyb.`,
        false,
      );

    const cur = letters[letterIdx];
    const okCount = [...selected].filter((i) => cur.tokens[i].err).length;
    evaluated = true;
    draw();

    if (okCount === targetErr) {
      playSuccess();
      if (letterIdx === letters.length - 1) completeStation(4);
      else showFeedback(`Výborně! Všechny ${targetErr} chyby opraveny!`, true);
    } else {
      recordMistake("4. Detektivní lupa", cur.title);
      playError();
      showFeedback(
        `Našel jsi ${okCount} ze ${targetErr} chyb. Zkus to opravit znovu!`,
        false,
      );
    }
  };

  window._bookRetry = () => {
    selected.clear();
    evaluated = false;
    draw();
  };

  window._bookNext = () => {
    letterIdx++;
    selected.clear();
    evaluated = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  };

  function draw() {
    const cur = letters[letterIdx];
    state.currentHint = `V dopise jsou přesně ${targetErr} chyby. Pozor na slova jako bílý, nabít, bičem!`;
    const allOk =
      evaluated &&
      selected.size === targetErr &&
      [...selected].every((i) => cur.tokens[i].err);

    const wordsHtml = cur.tokens
      .map((tok, i) => {
        let cls = "book-word";
        let txt = tok.t;
        if (!evaluated && selected.has(i)) cls += " book-word-selected";
        if (evaluated && selected.has(i)) {
          if (tok.err) {
            cls += " found-error";
            txt = tok.fix;
          } else cls += " book-word-wrong";
        }
        return `<span class="${cls}" onclick="window._bookToggle(${i})">${txt}</span>`;
      })
      .join(" ");

    const btn = !evaluated
      ? `<button class="btn-primary" onclick="window._bookSubmit()">✉️ Zkontrolovat dopis (${selected.size}/${targetErr})</button>`
      : allOk && letterIdx < letters.length - 1
        ? `<button class="btn-primary" onclick="window._bookNext()">Další dopis (${letterIdx + 2}/${letters.length}) ➔</button>`
        : !allOk
          ? `<button class="btn-primary" onclick="window._bookRetry()">🔄 Opravit výběr</button>`
          : "";

    container.innerHTML = `
      <div style="text-align:center; margin-bottom:8px;">
        <span class="step-counter">Dopis ${letterIdx + 1}/${letters.length}: ${cur.title}</span>
      </div>
      <div class="book-page">${wordsHtml}</div>
      <div style="text-align:center; margin-top:12px;">${btn}</div>
    `;
  }

  draw();
}
/* === 5. KOUZELNÁ VÁHA (3. tř.: 3 hádanky / 4. tř.: 5 hádanek) === */
function renderScale(container) {
  const allRiddles = [
    {
      question: "1. hádanka: Jak se říká rychlému horskému potoku?",
      options: [
        {
          text: "bystřina",
          ok: true,
          explain: "„bystřina“ je od BYSTRÝ → tvrdé Y.",
        },
        {
          text: "bistřina",
          ok: false,
          hint: "„bystřina“ souvisí s BYSTRÝ → tvrdé Y.",
        },
        { text: "bílina", ok: false, hint: "Správně je bystřina." },
      ],
    },
    {
      question: "2. hádanka: Dřevěná tyč v kurníku pro slepice je...",
      options: [
        { text: "bidlo", ok: true, explain: "Tyč „bidlo“ má měkké I." },
        {
          text: "bydlo",
          ok: false,
          hint: "Chyták! Tyč v kurníku má měkké I (bidlo).",
        },
        { text: "nábytek", ok: false, hint: "Nábytek máme v pokoji." },
      ],
    },
    {
      question: "3. hádanka: Hospodářská zvířata na statku jsou souhrnně...",
      options: [
        {
          text: "dobytek",
          ok: true,
          explain: "„dobytek“ je vyjmenované slovo → Y.",
        },
        { text: "dobitek", ok: false, hint: "„dobytek“ se píše s tvrdým Y." },
        { text: "kobyla", ok: false, hint: "Kobyla je jen samice koně." },
      ],
    },
    {
      question: "4. hádanka: Starý lidový zvyk nebo tradice se nazývá...",
      options: [
        {
          text: "obyčej",
          ok: true,
          explain: "„obyčej“ je vyjmenované slovo → Y.",
        },
        { text: "običej", ok: false, hint: "„obyčej“ se píše s tvrdým Y." },
        { text: "bizon", ok: false, hint: "Bizon je zvíře." },
      ],
    },
    {
      question: "5. hádanka: Léčivá rostlina, ze které se suší čaj, je...",
      options: [
        {
          text: "bylina",
          ok: true,
          explain: "„bylina“ je vyjmenované slovo → Y.",
        },
        { text: "bilina", ok: false, hint: "„bylina“ se píše s tvrdým Y." },
        {
          text: "bílý květ",
          ok: false,
          hint: "Hledáme jednoslovný název (bylina).",
        },
      ],
    },
  ];

  const riddles = state.mode === "easy" ? allRiddles.slice(0, 3) : allRiddles;
  riddles.forEach((r) => r.options.sort(() => Math.random() - 0.5));

  let idx = 0,
    balanced = false,
    picked = "?",
    statusClass = "";

  window._scalePick = (optIdx) => {
    if (balanced) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const o = riddles[idx].options[optIdx];
    picked = o.text;

    if (o.ok) {
      balanced = true;
      statusClass = "is-balanced";
      playSuccess();
      draw();
      showFeedback(`✅ Váha je v rovnováze! ${o.explain}`, true);

      if (idx + 1 < riddles.length) {
        setTimeout(() => {
          idx++;
          balanced = false;
          picked = "?";
          statusClass = "";
          document.getElementById("station-feedback")?.classList.add("hidden");
          draw();
        }, 1400);
      } else {
        completeStation(5);
      }
    } else {
      statusClass = "is-wrong";
      recordMistake("5. Kouzelná váha", o.text);
      playError();
      draw();
      showFeedback(`❌ Váha se převážila! ${o.hint}`, false);
    }
  };

  function draw() {
    const r = riddles[idx];
    const correctOpt = r.options.find((o) => o.ok);
    state.currentHint = correctOpt ? correctOpt.explain : "";
    state.hasAttemptedCurrent = false;

    container.innerHTML = `
      <div class="scale-arena">
        <div class="scale-riddle-card">
          <div class="step-counter">Hádanka ${idx + 1} z ${riddles.length}</div>
          <div class="scale-riddle-text">${r.question}</div>
        </div>
        <div class="scale-img-wrap ${statusClass}">
          <img src="vaha.png" alt="Kouzelná váha" class="real-scale-img" />
          <div class="scale-pan-label ${statusClass}">${picked}</div>
        </div>
        <div class="scale-sacks-row">
          ${r.options
            .map(
              (opt, i) =>
                `<button type="button" class="flour-sack-btn" onclick="this.blur(); window._scalePick(${i})">⚖️ ${opt.text}</button>`,
            )
            .join("")}
        </div>
      </div>`;
  }

  draw();
}

/* === FINÁLNÍ TRUHLA === */
function openChestModal() {
  document.getElementById("chest-error").classList.add("hidden");
  const input = document.getElementById("final-code-input");
  input.value = "";
  document.getElementById("modal-chest").classList.remove("hidden");
  setTimeout(() => input.focus(), 100);
}

function closeChestModal() {
  document.getElementById("modal-chest").classList.add("hidden");
}

function checkChestCode() {
  const val = document.getElementById("final-code-input").value.trim();
  if (val === FINAL_CODE) {
    closeChestModal();
    showVictory();
  } else {
    state.mistakes++;
    playError();
    document.getElementById("chest-error").classList.remove("hidden");
  }
}

function sendResultsToGoogleSheet(isFinished = true) {
  if (!GOOGLE_SHEET_URL) return;
  if (isFinished && state.resultsSent) return;
  if (isFinished) state.resultsSent = true;

  const elapsedSec = Math.max(
    1,
    Math.round((Date.now() - (state.startTime || Date.now())) / 1000),
  );
  const timeFormatted = isFinished
    ? `'${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, "0")}`
    : `Rozehráno (${Object.values(state.completed).filter(Boolean).length}/5)`;

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      sessionId: state.sessionId,
      code: state.classCode || "Volná hra",
      name: state.playerName,
      game: "Vyjmenovaná slova po B",
      modeLabel:
        state.mode === "easy"
          ? "Úniková hra (3. třída)"
          : "Úniková hra (4. třída)",
      timeFormatted: timeFormatted,
      totalMistakes: state.mistakes,
      mistakesByStation: state.mistakesByStation,
      mistakeDetails: state.mistakeDetails.join(" | ") || "Bez chyb",
    }),
  }).catch(() => {});
}

function showVictory() {
  document.getElementById("guide-widget").classList.add("hidden");
  document.getElementById("hub-floating-btn").classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");
  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-subtitle").textContent =
    `Uděluje se úspěšnému detektivovi (${state.mode === "easy" ? "3. třída" : "4. třída"})`;
  document.getElementById("diploma-stats").textContent =
    state.mistakes === 0
      ? "🌟 Perfektní výkon bez jediné chyby!"
      : `Celkem opravených zádrhelů po cestě: ${state.mistakes}`;
  playSuccess();
  sendResultsToGoogleSheet();
}

function toggleGuideHint() {
  const bubble = document.getElementById("guide-bubble");
  if (bubble.classList.contains("hidden") && state.currentStation >= 1) {
    state.hintsUsed++;
    state.hintsByStation[state.currentStation] =
      (state.hintsByStation[state.currentStation] || 0) + 1;
  }
  document.getElementById("guide-hint").textContent = state.currentHint;
  bubble.classList.toggle("hidden");
}

document.addEventListener("click", (e) => {
  const widget = document.getElementById("guide-widget");
  const bubble = document.getElementById("guide-bubble");
  if (
    widget &&
    bubble &&
    !bubble.classList.contains("hidden") &&
    !widget.contains(e.target)
  ) {
    bubble.classList.add("hidden");
  }
});

window.addEventListener("DOMContentLoaded", () => {
  loadGlobalPlayCounter();
  const saved = sessionStorage.getItem("bkrystal_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.classCode) {
        state.playerName = parsed.playerName || "Detektiv";
        state.classCode = parsed.classCode;
        openHubScreen();
      }
    } catch (_) {}
  }
  document.getElementById("class-code")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") verifyCodeAndOpenHub();
  });
  document
    .getElementById("final-code-input")
    ?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") checkChestCode();
    });
});
