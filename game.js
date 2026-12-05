const SHEETS_API_URL =
  "https://script.google.com/macros/s/AKfycbwrzH8HhdeTtNlWxYnG4SlunbOXVE0tK2jIbLyiNk7Oc162-MSdju8kFh81Bb7hzPnPnw/exec";
/* === STAV HRY === */
const state = {
  accessCode: "",
  studentName: "Detektiv",
  startTime: null,
  currentRoom: 0,
  done: { 1: false, 2: false, 3: false, 4: false, 5: false },
  codes: { 1: "3", 2: "7", 3: "1", 4: "9", 5: "4" },
  mistakes: 0,
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
};

function recordMistake(detail) {
  state.mistakes++;
  if (state.currentRoom) {
    state.mistakesByStation[state.currentRoom] =
      (state.mistakesByStation[state.currentRoom] || 0) + 1;
  }
  if (detail) {
    state.mistakeDetails.push(`[${state.currentRoom || "Truhla"}] ${detail}`);
  }
}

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
    const span = document.createElement("span");
    span.innerText = fallbackEmoji || "✨";
    span.style.fontSize = imgElement.classList.contains("pin-img")
      ? "3.2rem"
      : "1.4rem";
    imgElement.replaceWith(span);
  }
}

/* === ZVUKY === */
let soundEnabled = true;
function toggleSound() {
  soundEnabled = !soundEnabled;
  document.getElementById("sound-btn").innerText = soundEnabled
    ? "🔊 Zvuk"
    : "🔇 Ztlumeno";
}

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(type) {
  if (!soundEnabled) return;
  try {
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    if (type === "success") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.25);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.2);
    }
  } catch (e) {}
}

/* === OVĚŘENÍ KÓDU PŘES GOOGLE TABULKU === */
async function verifyAndStartGame() {
  const codeInput = document.getElementById("class-code");
  const nameInput = document.getElementById("player-name");
  const errBox = document.getElementById("login-error");
  const code = codeInput.value.trim().toUpperCase();

  if (!code) {
    errBox.textContent = "Zadej prosím přístupový kód.";
    errBox.classList.remove("hidden");
    return;
  }

  errBox.classList.add("hidden");
  const btn = document.getElementById("btn-start");
  const origText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "⏳ Ověřuji kód...";

  try {
    const res = await fetch(
      `${SHEETS_API_URL}?action=check&code=${encodeURIComponent(code)}`,
    );
    const data = await res.json();

    if (data.valid) {
      state.accessCode = code;
      if (!nameInput.value.trim() && data.name) {
        nameInput.value = data.name;
      }
      state.studentName = nameInput.value.trim() || "Detektiv";
      state.startTime = Date.now();

      document.getElementById("player-badge").textContent =
        `${state.studentName} (${state.accessCode})`;
      document.getElementById("top-bar").classList.remove("hidden");
      document.getElementById("owl-widget").classList.remove("hidden");
      playSound("success");
      showScreen("screen-map");
    } else {
      errBox.textContent = data.message || "Neplatný přístupový kód.";
      errBox.classList.remove("hidden");
    }
  } catch (e) {
    errBox.textContent =
      "Nepodařilo se spojit se serverem. Zkontroluj připojení k internetu.";
    errBox.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.textContent = origText;
  }
}

/* === ODESLÁNÍ VÝSLEDKŮ DO TABULKY === */
async function sendResultsToSheets() {
  if (!state.accessCode) return;

  const elapsedSec = Math.floor(
    (Date.now() - (state.startTime || Date.now())) / 1000,
  );
  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const timeFormatted = `${mins} min ${secs} s`;

  const payload = {
    code: state.accessCode,
    name: state.studentName,
    game: "Vyjmenovaná slova po B",
    timeFormatted: timeFormatted,
    totalMistakes: state.mistakes,
    mistakesByStation: state.mistakesByStation,
    mistakeDetails: state.mistakeDetails.join("; "),
  };

  try {
    await fetch(SHEETS_API_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    console.error("Chyba při ukládání výsledků:", e);
  }
}

/* === NAVIGACE === */
function unlockDigit(roomNum) {
  state.done[roomNum] = true;
  const digit = state.codes[roomNum];
  const slot = document.getElementById("slot-" + roomNum);
  slot.innerText = digit;
  slot.classList.add("unlocked");
  document.getElementById("node-" + roomNum).classList.add("done");
  document.getElementById("badge-" + roomNum).innerText = "✓ Číslo " + digit;
  document.getElementById("btn-back-" + roomNum).style.display = "inline-block";
}

function showScreen(screenId) {
  document
    .querySelectorAll(".screen")
    .forEach((s) => s.classList.remove("active"));
  document.getElementById(screenId).classList.add("active");
  document.getElementById("owl-bubble").style.display = "none";

  if (screenId === "screen-map") {
    state.currentRoom = 0;
    document.getElementById("owl-text").innerText =
      "Klikni na kteroukoliv věž na mapě. Až budeš mít všech 5 číslic v horním zápisníku, otevři truhlu uprostřed!";
  }
}

function openRoom(num) {
  state.currentRoom = num;
  showScreen("screen-room" + num);
  if (num === 1 && !state.done[1]) loadR1();
  if (num === 2 && !state.done[2]) initR2();
  if (num === 3 && !state.done[3]) renderR3();
  if (num === 4 && !state.done[4]) initR4();
  if (num === 5 && !state.done[5]) loadR5();
}

function openChest() {
  state.currentRoom = 0;
  showScreen("screen-chest");
  document.getElementById("owl-text").innerText =
    "Opiš 5 čísel ze svého horního zápisníku do okének zámku!";
}

function toggleOwl() {
  const b = document.getElementById("owl-bubble");
  b.style.display = b.style.display === "block" ? "none" : "block";
}

function moveNext(el, nextId) {
  if (el.value.length === 1 && nextId) {
    document.getElementById(nextId).focus();
  }
}

function launchConfetti() {
  const colors = ["#fbbf24", "#38bdf8", "#34d399", "#f87171", "#a78bfa"];
  for (let i = 0; i < 65; i++) {
    const c = document.createElement("div");
    c.className = "confetti";
    c.style.left = Math.random() * 100 + "vw";
    c.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    c.style.borderRadius = Math.random() > 0.5 ? "50%" : "2px";
    c.style.animationDuration = Math.random() * 2 + 2 + "s";
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }
}

/* ================= 1. KOMNATA ZRCADEL ================= */
const r1Data = [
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
    s: "Kuba se snažil _______ úkol co nejrychleji a udělal chyby.",
    l: ["ODBÍT", "(zazvonit – hodiny)"],
    r: ["ODBÝT", "(udělat nedbale)"],
    c: "right",
    h: "Odfláknout práci je příbuzné ke slovu BÝT (odbýt).",
  },
  {
    s: "Na zahradě rostlo jen vysoké _______ a plevel.",
    l: ["BÝLÍ", "(plevel, rostliny)"],
    r: ["BÍLÝ", "(barva jako sníh)"],
    c: "left",
    h: "Býlí je plevel a souvisí se slovem bylina (tvrdé Y).",
  },
];
let r1Idx = 0;

function loadR1() {
  const q = r1Data[r1Idx];
  document.getElementById("r1-progress").innerText = r1Idx + 1;
  document.getElementById("r1-sentence").innerText = q.s;
  document.getElementById("word-left").innerText = q.l[0];
  document.getElementById("sub-left").innerText = q.l[1];
  document.getElementById("word-right").innerText = q.r[0];
  document.getElementById("sub-right").innerText = q.r[1];
  document.getElementById("owl-text").innerText = q.h;
  document.getElementById("mirror-left").className = "mirror";
  document.getElementById("mirror-right").className = "mirror";
}

function checkMirror(side) {
  if (state.done[1]) return;
  const q = r1Data[r1Idx];
  const fb = document.getElementById("r1-feedback");
  const m = document.getElementById("mirror-" + side);

  if (side === q.c) {
    playSound("success");
    m.classList.add("correct");
    fb.innerHTML = "<span style='color:#34d399'>✨ Správně!</span>";
    setTimeout(() => {
      r1Idx++;
      if (r1Idx < r1Data.length) loadR1();
      else {
        fb.innerHTML =
          "<span style='color:#fde047'>🎉 Získal jsi první číslici: 3</span>";
        unlockDigit(1);
      }
    }, 800);
  } else {
    const picked = side === "left" ? q.l[0] : q.r[0];
    recordMistake(`zrcadlo: zvolil „${picked}“`);
    playSound("error");
    m.classList.add("shake");
    fb.innerHTML =
      "<span style='color:#f87171'>❌ Tohle zrcadlo se zamlžilo, zkus druhé!</span>";
    setTimeout(() => m.classList.remove("shake"), 400);
  }
}

/* ================= 2. SKŘÍŇKA S PŘÍBUZNÝMI SLOVY ================= */
const r2Words = [
  { w: "bylina", ok: true },
  { w: "bílý", ok: false },
  { w: "býložravec", ok: true },
  { w: "bělásek", ok: false },
  { w: "bydliště", ok: true },
  { w: "bílkovina", ok: false },
  { w: "kobyla", ok: true },
  { w: "běloba", ok: false },
];
let r2Collected = 0;

function initR2() {
  const area = document.getElementById("r2-cards");
  area.innerHTML = "";
  document.getElementById("owl-text").innerText =
    "Hledej slova příbuzná k vyjmenovaným slovům po B (být, bydlit, bylina, kobyla). Slova od barvy BÍLÁ do truhly nepatří!";
  r2Words.forEach((item) => {
    const div = document.createElement("div");
    div.className = "word-card";
    div.innerText = item.w;
    div.onclick = () => {
      if (state.done[2] || div.classList.contains("collected")) return;
      if (item.ok) {
        playSound("success");
        div.classList.add("collected");
        r2Collected++;
        document.getElementById("r2-count").innerText = r2Collected;
        document.getElementById("r2-feedback").innerHTML =
          "<span style='color:#34d399'>✨ Výborně, slovo '" +
          item.w +
          "' patří do truhly!</span>";
        if (r2Collected === 4) {
          document.getElementById("r2-feedback").innerHTML =
            "<span style='color:#fde047'>🎉 Truhlička je plná! Získal jsi číslici: 7</span>";
          unlockDigit(2);
        }
      } else {
        recordMistake(`skříňka: klikl na „${item.w}“`);
        playSound("error");
        div.classList.add("shake");
        document.getElementById("r2-feedback").innerHTML =
          "<span style='color:#f87171'>❌ Pozor! Slovo '" +
          item.w +
          "' je příbuzné ke slovu BÍLÝ (píše se měkké I/Ě).</span>";
        setTimeout(() => div.classList.remove("shake"), 400);
      }
    };
    area.appendChild(div);
  });
}

/* ================= 3. BLUDIŠTĚ V KNIHOVNĚ ================= */
const r3Steps = [
  {
    s: "Na starém ná<span style='color:#fbbf24'>b_t</span>ku seděl moudrý kocour.",
    opts: ["y", "i"],
    c: "y",
    h: "Nábytek je slovo příbuzné k slovu BÝT / BYDLIT – píšeme tvrdé Y.",
  },
  {
    s: "V celé <span style='color:#fbbf24'>b_t</span>ovce krásně voněl čerstvý koláč.",
    opts: ["i", "y"],
    c: "y",
    h: "Bytovka souvisí se slovem BYT – píšeme tvrdé Y.",
  },
  {
    s: "Na louce se pásl silný strakatý <span style='color:#fbbf24'>b_k</span>.",
    opts: ["y", "i"],
    c: "y",
    h: "Býk je vyjmenované slovo po B!",
  },
  {
    s: "Maminka uvařila zdravý <span style='color:#fbbf24'>b_l</span>inný čaj.",
    opts: ["i", "y"],
    c: "y",
    h: "Bylinný pochází od vyjmenovaného slova BYLINA.",
  },
  {
    s: "V zimě musíme <span style='color:#fbbf24'>b_t</span> teple oblečení.",
    opts: ["i", "y"],
    c: "y",
    h: "Být je první vyjmenované slovo po B.",
  },
];
let r3Pos = 0;

function renderR3() {
  const track = document.getElementById("maze-track");
  track.innerHTML = "";
  for (let i = 0; i < 5; i++) {
    const step = document.createElement("div");
    step.className =
      "maze-step" + (i < r3Pos ? " passed" : i === r3Pos ? " active" : "");
    step.innerText = i === r3Pos ? "🕵️" : i + 1;
    track.appendChild(step);
  }

  if (r3Pos >= 5) {
    document.getElementById("r3-sentence").innerHTML =
      "🎉 Prošel jsi celým bludištěm!";
    document.getElementById("r3-options").innerHTML = "";
    document.getElementById("r3-feedback").innerHTML =
      "<span style='color:#fde047'>🎉 Na konci bludiště jsi našel číslici: 1</span>";
    unlockDigit(3);
    return;
  }

  const q = r3Steps[r3Pos];
  document.getElementById("r3-sentence").innerHTML = q.s;
  document.getElementById("owl-text").innerText = q.h;
  const optsDiv = document.getElementById("r3-options");
  optsDiv.innerHTML = "";
  q.opts.forEach((letter) => {
    const btn = document.createElement("button");
    btn.className = "letter-btn";
    btn.innerText = letter.toUpperCase();
    btn.onclick = () => {
      if (letter === q.c) {
        playSound("success");
        r3Pos++;
        document.getElementById("r3-feedback").innerHTML =
          "<span style='color:#34d399'>✨ Správně! Postupuješ o krok dál.</span>";
        renderR3();
      } else {
        recordMistake(`bludiště krok ${r3Pos + 1}: zvolil „${letter}“`);
        playSound("error");
        if (r3Pos > 0) r3Pos--;
        document.getElementById("r3-feedback").innerHTML =
          "<span style='color:#f87171'>❌ Slepá ulička! Vracíš se o krok zpět.</span>";
        renderR3();
      }
    };
    optsDiv.appendChild(btn);
  });
}

/* ================= 4. DETEKTIVNÍ LUPA ================= */
const r4Words = [
  { t: "Milí", err: false },
  { t: "detektivové,", err: false },
  { t: "přebívám", err: true, fix: "přebývám" },
  { t: "teď", err: false },
  { t: "v", err: false },
  { t: "novém", err: false },
  { t: "bitě.", err: true, fix: "bytě." },
  { t: "Mám", err: false },
  { t: "tu", err: false },
  { t: "bílého", err: false },
  { t: "bíka", err: true, fix: "býka" },
  { t: "a", err: false },
  { t: "na", err: false },
  { t: "zahradě", err: false },
  { t: "sbírám", err: false },
  { t: "léčivé", err: false },
  { t: "biliny.", err: true, fix: "byliny." },
  { t: "Váš", err: false },
  { t: "skřítek", err: false },
  { t: "Chybík", err: false },
];
let r4Fixed = 0;

function initR4() {
  const container = document.getElementById("r4-text");
  container.innerHTML = "";
  document.getElementById("owl-text").innerText =
    "Přečti si pomalu každé slovo se skupinou BI / BY. Najdi 4 slova, kde má být tvrdé Y místo měkkého I!";
  r4Words.forEach((item) => {
    const span = document.createElement("span");
    span.className = "clickable-word";
    span.innerText = item.t + " ";
    span.onclick = () => {
      if (state.done[4] || span.classList.contains("fixed")) return;
      if (item.err) {
        playSound("success");
        span.innerText = item.fix + " ";
        span.classList.add("fixed");
        r4Fixed++;
        document.getElementById("r4-count").innerText = r4Fixed;
        document.getElementById("r4-stars").innerText =
          "⭐ ".repeat(r4Fixed) + "☆ ".repeat(4 - r4Fixed);
        if (r4Fixed === 4) {
          document.getElementById("r4-feedback").innerHTML =
            "<span style='color:#fde047'>🎉 Všechny 4 chyby opraveny! Získal jsi číslici: 9</span>";
          unlockDigit(4);
        }
      } else {
        recordMistake(`dopis: klikl na správné slovo „${item.t}“`);
        playSound("error");
        span.classList.add("wrong-click");
        setTimeout(() => span.classList.remove("wrong-click"), 350);
      }
    };
    container.appendChild(span);
  });
}

/* ================= 5. KOUZELNÁ VÁHA ================= */
const r5Riddles = [
  {
    q: "1. hádanka: Zvíře, které se živí pouze rostlinami, se nazývá...",
    opts: ["býložravec", "bíložravec", "masožravec"],
    c: 0,
    h: "Žere býlí a byliny – píšeme tvrdé Y (býložravec).",
  },
  {
    q: "2. hádanka: Místo (obec a ulice), kde člověk trvale žije, je jeho...",
    opts: ["bidliště", "bydliště", "bělidlo"],
    c: 1,
    h: "Souvisí se slovem BYDLIT – píšeme tvrdé Y (bydliště).",
  },
  {
    q: "3. hádanka: Nepotřebný plevel rostoucí na poli nebo zahradě je...",
    opts: ["bílí", "býlí", "běloba"],
    c: 1,
    h: "Souvisí se slovem BYLINA – píšeme tvrdé Y (býlí).",
  },
];
let r5Idx = 0;

function loadR5() {
  const q = r5Riddles[r5Idx];
  document.getElementById("r5-progress").innerText = r5Idx + 1;
  document.getElementById("r5-riddle").innerText = q.q;
  document.getElementById("owl-text").innerText = q.h;
  const optsDiv = document.getElementById("r5-options");
  optsDiv.innerHTML = "";
  q.opts.forEach((opt, i) => {
    const btn = document.createElement("button");
    btn.className = "riddle-btn";
    btn.innerText = opt;
    btn.onclick = () => {
      if (state.done[5]) return;
      if (i === q.c) {
        playSound("success");
        r5Idx++;
        if (r5Idx < r5Riddles.length) {
          document.getElementById("r5-feedback").innerHTML =
            "<span style='color:#34d399'>✨ Zlaté závaží je na misce!</span>";
          loadR5();
        } else {
          document.getElementById("r5-scale-icon").innerHTML = "⚖️✨";
          document.getElementById("r5-riddle").innerText =
            "Kouzelná váha je dokonale vyvážená!";
          document.getElementById("r5-options").innerHTML = "";
          document.getElementById("r5-feedback").innerHTML =
            "<span style='color:#fde047'>🎉 Získal jsi poslední číslici: 4</span>";
          unlockDigit(5);
        }
      } else {
        recordMistake(`hádanka ${r5Idx + 1}: zvolil „${opt}“`);
        playSound("error");
        document.getElementById("r5-feedback").innerHTML =
          "<span style='color:#f87171'>❌ Tohle závaží nesedí, zkus jiné slovo!</span>";
      }
    };
    optsDiv.appendChild(btn);
  });
}

/* ================= FINÁLNÍ ZÁMEK ================= */
function checkFinalCode() {
  const code = ["d1", "d2", "d3", "d4", "d5"]
    .map((id) => document.getElementById(id).value.trim())
    .join("");
  const fb = document.getElementById("chest-feedback");
  if (code === "37194") {
    sendResultsToSheets();
    playSound("success");
    launchConfetti();
    document.getElementById("lock-panel").style.display = "none";
    document.getElementById("diploma-player-name").textContent =
      state.studentName;
    document.getElementById("diploma-stats").textContent =
      state.mistakes === 0
        ? "🌟 Perfektní výkon bez jediné chyby!"
        : `Počet opravených zádrhelů po cestě: ${state.mistakes}`;
    document.getElementById("diploma-box").style.display = "block";
    document.getElementById("owl-text").innerText =
      "Hurá! Krystal je zachráněn! Můžeš si diplom rovnou vytisknout!";
  } else {
    recordMistake(`chybný kód truhly „${code}“`);
    playSound("error");
    fb.innerHTML =
      "<span style='color:#f87171'>❌ Zámek cvakl, ale neotevřel se. Zkontroluj čísla v horním zápisníku!</span>";
  }
}
