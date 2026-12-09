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
  if (num === 2 && !state.done[2]) initR2Chests();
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
  {
    s: "Starý hradní orloj v poledne hlasitě _______ dvanáctkrát.",
    l: ["BYL", "(existoval)"],
    r: ["BIL", "(tloukl, odbíjel)"],
    c: "right",
    h: "Hodiny odbíjely (tloukly), neexistovaly. Proto píšeme měkké I (bil).",
  },
  {
    s: "Kde jsi _______ celé dopoledne, když jsme tě hledali?",
    l: ["BYL", "(nacházel se)"],
    r: ["BIL", "(tloukl)"],
    c: "left",
    h: "Jde o tvar vyjmenovaného slova BÝT (nacházet se), proto tvrdé Y.",
  },
  {
    s: "Zámecký pán dokázal poctivou prací _______ velké bohatství.",
    l: ["NABÍT", "(doplnit zbraň)"],
    r: ["NABÝT", "(získat majetek)"],
    c: "right",
    h: "Získat majetek nebo vědomosti souvisí se slovem BÝT – píšeme tvrdé Y (nabýt).",
  },
  {
    s: "Slepice v kurníku si na noc sedly na dřevěné _______.",
    l: ["BYDLO", "(příbytek, domov)"],
    r: ["BIDLO", "(tyč pro drůbež)"],
    c: "right",
    h: "Tyč v kurníku se píše s měkkým I (bidlo). Tvrdé Y má jen obydlí.",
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
function initR2Chests() {
  const container = document.getElementById("r2-chests-container");
  const fb = document.getElementById("r2-feedback");
  if (!container) return;

  const rounds = [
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
          hint: "„bývalý“ souvisí se slovesem BÝT → patří do truhličky BÝT.",
        },
        {
          text: "živobytí",
          target: "BYT",
          hint: "„živobytí“ je od slova BÝT → patří do truhličky BÝT.",
        },
        {
          text: "bydliště",
          target: "BYDLIT",
          hint: "„bydliště“ je místo, kde bydlíme → patří do truhličky BYDLIT.",
        },
        {
          text: "zabydlet se",
          target: "BYDLIT",
          hint: "„zabydlet se“ souvisí se slovem BYDLIT.",
        },
        {
          text: "obyvatelstvo",
          target: "OBYVATEL",
          hint: "„obyvatelstvo“ patří do truhličky OBYVATEL.",
        },
        {
          text: "neobyvatelný",
          target: "OBYVATEL",
          hint: "„neobyvatelný“ (kde nelze žít) patří do truhličky OBYVATEL.",
        },
        {
          text: "bytový",
          target: "BYT_DUM",
          hint: "„bytový“ (např. dům nebo jádro) patří do truhličky BYT.",
        },
        {
          text: "podnájemní byt",
          target: "BYT_DUM",
          hint: "„podnájemní byt“ patří do truhličky BYT.",
        },
        {
          text: "přibývat",
          target: "PRIBYTEK",
          hint: "„přibývat“ (zvětšovat se) patří do truhličky PŘÍBYTEK.",
        },
        {
          text: "přebytek",
          target: "PRIBYTEK",
          hint: "„přebytek“ (to, co zbývá navíc) souvisí se slovem PŘÍBYTEK.",
        },
        {
          text: "bít (bubnovat)",
          target: "TRAP",
          hint: "Chyták! Sloveso „bít“ (tlouct) má měkké I a nepatří do žádné truhličky → hoď ho do koše!",
        },
        {
          text: "bidlo (pro slepice)",
          target: "TRAP",
          hint: "Chyták! Dřevěné „bidlo“ v kurníku má měkké I → patří do koše!",
        },
        {
          text: "bílý (sníh)",
          target: "TRAP",
          hint: "Chyták! Barva „bílý“ má měkké Í → patří do koše!",
        },
        {
          text: "bizon",
          target: "TRAP",
          hint: "Chyták! Zvíře „bizon“ je cizí slovo s měkkým I → patří do koše!",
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
          hint: "„nábytkář“ vyrábí nábytek → patří do truhličky NÁBYTEK.",
        },
        {
          text: "nábytkový",
          target: "NABYTEK",
          hint: "„nábytkový“ patří do truhličky NÁBYTEK.",
        },
        {
          text: "dobytče",
          target: "DOBYTEK",
          hint: "„dobytče“ (kus dobytka) patří do truhličky DOBYTEK.",
        },
        {
          text: "dobytkářství",
          target: "DOBYTEK",
          hint: "„dobytkářství“ (chov dobytka) patří do truhličky DOBYTEK.",
        },
        {
          text: "obyčejný",
          target: "OBYCEJ",
          hint: "„obyčejný“ souvisí se slovem OBYČEJ.",
        },
        {
          text: "neobyčejně",
          target: "OBYCEJ",
          hint: "„neobyčejně“ patří do truhličky OBYČEJ.",
        },
        {
          text: "bystřina",
          target: "BYSTRY",
          hint: "„bystřina“ (rychlý horský potok) patří do truhličky BYSTRÝ.",
        },
        {
          text: "bystrozraký",
          target: "BYSTRY",
          hint: "„bystrozraký“ (s bystrým zrakem) patří do truhličky BYSTRÝ.",
        },
        {
          text: "bylinkový",
          target: "BYLINA",
          hint: "„bylinkový“ (např. čaj z bylin) patří do truhličky BYLINA.",
        },
        {
          text: "býložravec",
          target: "BYLINA",
          hint: "„býložravec“ se živí rostlinami (bylinami) → patří do truhličky BYLINA.",
        },
        {
          text: "nabít (mobil)",
          target: "TRAP",
          hint: "Chyták! Doplnit baterii („nabít“, měkké Í) nesouvisí s nábytkem → patří do koše!",
        },
        {
          text: "dobýt (hrad)",
          target: "TRAP",
          hint: "Pozor, tohle je sice s Y, ale patří ke slovu BÝT, ne do truhličky DOBYTEK → hoď do koše!",
        },
        {
          text: "bič",
          target: "TRAP",
          hint: "Chyták! „bič“ (měkké I) nepatří k žádné truhličce → patří do koše!",
        },
        {
          text: "bílkovina",
          target: "TRAP",
          hint: "Chyták! „bílkovina“ je od slova bílý (měkké Í) → patří do koše!",
        },
      ],
    },
  ];

  rounds.forEach((r) => r.words.sort(() => Math.random() - 0.5));

  let roundIdx = 0;
  let trapItems = [];
  let selectedWordIdx = null;

  function handlePlace(wordIdx, targetId) {
    if (state.done[2]) return;
    const r = rounds[roundIdx];
    const word = r.words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") {
        trapItems.push(word.text);
      } else {
        const chest = r.chests.find((c) => c.id === targetId);
        if (chest) chest.items.push(word.text);
      }
      playSound("success");
      if (fb)
        fb.innerHTML = `<span style='color:#34d399'>✨ Správně! ${word.hint}</span>`;

      if (r.words.every((w) => w.done)) {
        roundIdx++;
        if (roundIdx < rounds.length) {
          trapItems = [];
          draw();
          if (fb) {
            fb.innerHTML =
              "<span style='color:#fde047'>🌟 Skvěle! První pětice truhliček je plná. Teď druhá pětice slov po B!</span>";
          }
        } else {
          drawFinished();
          if (fb) {
            fb.innerHTML =
              "<span style='color:#fde047'>🎉 Získal jsi druhou číslici!</span>";
          }
          unlockDigit(2);
        }
      } else {
        draw();
      }
    } else {
      recordMistake(`truhličky: slovo „${word.text}“ dal do „${targetId}“`);
      playSound("error");
      if (fb) {
        fb.innerHTML =
          word.target === "TRAP"
            ? `<span style='color:#f87171'>❌ Pozor! „${word.text}“ je chyták a nepatří do žádné z 5 truhliček. Hoď ho do koše!</span>`
            : `<span style='color:#f87171'>❌ Slovo „${word.text}“ do této truhličky nepatří. Zkus jinou!</span>`;
      }
    }
  }

  function drawFinished() {
    container.innerHTML = `
      <div class="r2-done-box">
        <div style="font-weight:800; color:#fde047; margin-bottom:6px;">Hotovo: 2 / 2 pětice truhliček</div>
        <div>Výborně! Roztřídil jsi všechna příbuzná slova po B i chytáky!</div>
      </div>
    `;
  }

  function draw() {
    const r = rounds[roundIdx];
    const remaining = r.words.filter((w) => !w.done).length;

    container.innerHTML = `
      <div class="r2-status">
        Kolo ${roundIdx + 1} / ${rounds.length} (${r.title}) • Zbývá kartiček: <strong>${remaining}</strong>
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

      <div class="five-chests-row">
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
        <div class="trap-header">🗑️ <strong>Koš na chytáky (nepříbuzná slova)</strong> – sem odlož slova, která nepatří ani do jedné truhličky</div>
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

      let activeTouch = false;
      card.addEventListener(
        "touchstart",
        () => {
          activeTouch = true;
          card.classList.add("dragging");
        },
        { passive: true },
      );
      card.addEventListener("touchend", (e) => {
        if (!activeTouch) return;
        activeTouch = false;
        card.classList.remove("dragging");
        const touch = e.changedTouches[0];
        const targetEl = document.elementFromPoint(
          touch.clientX,
          touch.clientY,
        );
        const zone = targetEl ? targetEl.closest(".chest-dropzone") : null;
        if (zone) handlePlace(idx, zone.dataset.target);
      });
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
        const idx = Number(e.dataTransfer.getData("text/plain"));
        handlePlace(idx, zone.dataset.target);
      });
    });
  }

  draw();
}

/* ================= 3. HRADNÍ BLUDIŠTĚ (VYJMENOVANÁ SLOVA PO B) ================= */
function renderR3() {
  const container = document.getElementById("r3-maze-container");
  const fb = document.getElementById("r3-feedback");
  if (!container) return;

  const pathCoords = [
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

  const steps = [
    {
      prompt: "1. Vyber pravopisně správnou větu:",
      good: {
        label: "Naši bývalí sousedé se odstěhovali do nového bytu.",
        hint: "„bývalí“ (BÝT) i „bytu“ (BYT) jsou vyjmenovaná slova → tvrdé Y.",
      },
      bad: {
        label: "Naši bívalí sousedé se odstěhovali do nového bitu.",
        hint: "Chyba! Slova „bývalí“ a „bytu“ patří mezi vyjmenovaná slova po B (tvrdé Y).",
      },
    },
    {
      prompt: "2. Která věta je napsaná bez chyby?",
      good: {
        label: "Na louce se páslo stádo strakatého dobytka.",
        hint: "„dobytka“ je vyjmenované slovo DOBYTEK → tvrdé Y.",
      },
      bad: {
        label: "Hospodář zahnal do chlívku zatoulané dobitče.",
        hint: "Chyba! „dobytče“ souvisí se slovem DOBYTEK, píšeme tvrdé Y.",
      },
    },
    {
      prompt: "3. Kudy vede správná cesta bludištěm dál?",
      good: {
        label: "Dědeček vytesal pro slepice nové dřevěné bidlo.",
        hint: "Tyč pro drůbež „bidlo“ není vyjmenované slovo → měkké I.",
      },
      bad: {
        label: "Slepice v kurníku vyletěly na vysoké bydlo.",
        hint: "Chyba! Dřevěná tyč v kurníku se píše s měkkým I (bidlo). Tvrdé Y má jen obydlí.",
      },
    },
    {
      prompt: "4. Pozor na pravopis! Která věta je správně?",
      good: {
        label: "Bystrá veverka bleskově vyšplhala až do koruny stromu.",
        hint: "„Bystrá“ je vyjmenované slovo BYSTRÝ → tvrdé Y.",
      },
      bad: {
        label: "Horská bistrá říčka se klikatila hlubokým údolím.",
        hint: "Chyba! Slovo „bystrá“ (od BYSTRÝ) se píše s tvrdým Y.",
      },
    },
    {
      prompt: "5. Jsi v polovině bludiště. Vyber správnou větu:",
      good: {
        label: "Babička nasušila na zimu voňavé léčivé byliny.",
        hint: "„byliny“ je vyjmenované slovo BYLINA → tvrdé Y.",
      },
      bad: {
        label: "U starého plotu rostlo jen vysoké bílí a bodláčí.",
        hint: "Chyba! Plevel „býlí“ souvisí se slovem BYLINA a píše se s tvrdým Ý.",
      },
    },
    {
      prompt: "6. Dávej pozor na i/y. Která věta platí?",
      good: {
        label: "Na zimní obloze se vznášely bílé sněhové vločky.",
        hint: "Barva „bílé“ není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "Kolem hradu projel rytíř na ušlechtilém býlém koni.",
        hint: "Chyba! Barva „bílém“ nepatří mezi vyjmenovaná slova, píšeme měkké Í.",
      },
    },
    {
      prompt: "7. Který nápis na hradním rozcestníku je správně?",
      good: {
        label: "Truhlář vyrobil do zámeckého sálu dubový nábytek.",
        hint: "„nábytek“ je vyjmenované slovo NÁBYTEK → tvrdé Y.",
      },
      bad: {
        label: "Před odjezdem si nezapomeň nabýt mobilní telefon.",
        hint: "Chyba! Doplnit energii („nabít“) se píše s měkkým Í (nabýt je získat majetek).",
      },
    },
    {
      prompt: "8. Zbývají poslední tři kroky! Vyber správnou větu:",
      good: {
        label: "Na zelené louce cvrlikala malá luční kobylka.",
        hint: "„kobylka“ je vyjmenované slovo KOBYLA → tvrdé Y.",
      },
      bad: {
        label: "U cesty stál kamenný kobilí pomník z dávných dob.",
        hint: "Chyba! „kobylí“ je od vyjmenovaného slova KOBYLA → tvrdé Y.",
      },
    },
    {
      prompt: "9. Předposlední krok! Která věta je bez chyby?",
      good: {
        label: "Obyvatelé hradu dodržovali staré podzimní obyčeje.",
        hint: "„Obyvatelé“ (OBYVATEL) i „obyčeje“ (OBYČEJ) mají tvrdé Y.",
      },
      bad: {
        label: "Zámecký pán dokázal dobít nedobytnou pevnost.",
        hint: "Chyba! Získat hrad („dobýt“, od BÝT) se píše s tvrdým Ý.",
      },
    },
    {
      prompt: "10. Poslední krok ke krystalu! Otevři správnou větu:",
      good: {
        label: "V zoologické zahradě jsme pozorovali mohutného bizona.",
        hint: "„bizona“ je cizí slovo s měkkým I (nepatří mezi vyjmenovaná slova).",
      },
      bad: {
        label: "Kočí práskl koženým byčem a koně se rozjeli.",
        hint: "Chyba! Slovo „bičem“ není vyjmenované slovo po B, píšeme měkké I.",
      },
    },
  ];

  let stepIdx = 0;
  let hasLock = false;
  let swapOrder = false;

  function renderSvgMaze(currentStep, showLock) {
    const cols = 4;
    const rows = 4;
    const cell = 64;
    const pad = 14;
    const w = cols * cell + pad * 2;
    const h = rows * cell + pad * 2;

    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords
        .slice(0, currentStep + 1)
        .some(([pc, pr]) => pc === c && pr === r);

    let cellsSvg = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * cell;
        const y = pad + r * cell;
        if (!isPath(c, r)) {
          cellsSvg += `
            <rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12"
                  fill="url(#stoneWall)" stroke="#451a03" stroke-width="2.5" />
          `;
        } else {
          const visited = isVisited(c, r);
          cellsSvg += `
            <rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12"
                  fill="${visited ? "rgba(254, 243, 199, 0.96)" : "rgba(255, 251, 235, 0.78)"}"
                  stroke="${visited ? "#f59e0b" : "rgba(180, 130, 70, 0.45)"}" stroke-width="${visited ? "2.5" : "1.5"}" />
          `;
        }
      }
    }

    const goalCoord = pathCoords[pathCoords.length - 1];
    const goalX = pad + goalCoord[0] * cell + cell / 2;
    const goalY = pad + goalCoord[1] * cell + cell / 2;

    const curCoord = pathCoords[currentStep];
    const playerX = pad + curCoord[0] * cell + cell / 2;
    const playerY = pad + curCoord[1] * cell + cell / 2;

    return `
      <svg viewBox="0 0 ${w} ${h}" class="maze-svg-board" aria-label="Hradní bludiště">
        <defs>
          <linearGradient id="stoneWall" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#92400e" />
            <stop offset="100%" stop-color="#451a03" />
          </linearGradient>
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000" flood-opacity="0.35"/>
          </filter>
        </defs>

        <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="20"
              fill="rgba(24, 16, 10, 0.85)" stroke="#fbbf24" stroke-width="3.5" />

        ${cellsSvg}

        <text x="${pad + cell / 2}" y="${pad + 13}" text-anchor="middle" font-size="9" font-weight="800" fill="#92400e">START</text>

        <g transform="translate(${goalX}, ${goalY})">
          <circle r="20" fill="#bae6fd" opacity="0.95" />
          <text y="8" text-anchor="middle" font-size="24">💎</text>
        </g>

        <g transform="translate(${playerX}, ${playerY})" filter="url(#softShadow)">
          <circle r="21" fill="${showLock ? "#fee2e2" : "#fffbeb"}" stroke="${showLock ? "#dc2626" : "#d97706"}" stroke-width="3" />
          <text y="8" text-anchor="middle" font-size="23">${showLock ? "🔒" : "👑"}</text>
        </g>
      </svg>
    `;
  }

  function choose(isGood) {
    if (state.done[3]) return;
    const s = steps[stepIdx];
    if (isGood) {
      hasLock = false;
      playSound("success");
      if (fb)
        fb.innerHTML = `<span style='color:#34d399'>✨ Správně! ${s.good.hint}</span>`;
      stepIdx++;
      swapOrder = Math.random() > 0.5;

      if (stepIdx >= steps.length) {
        container.innerHTML = `
          <div class="maze-layout">
            ${renderSvgMaze(steps.length, false)}
            <div class="maze-controls-card">
              <div class="step-counter">Cíl dosažen! 10 / 10 kroků</div>
              <p class="maze-prompt">👑 Královská koruna prošla celým bludištěm až ke krystalu!</p>
            </div>
          </div>
        `;
        if (fb)
          fb.innerHTML =
            "<span style='color:#fde047'>🎉 Získal jsi třetí číslici!</span>";
        unlockDigit(3);
      } else {
        draw();
      }
    } else {
      recordMistake(`bludiště: zvolil „${s.bad.label}“`);
      playSound("error");
      hasLock = true;
      if (stepIdx > 0) {
        stepIdx--;
      }
      swapOrder = Math.random() > 0.5;
      draw();
      if (fb) {
        fb.innerHTML = `<span style='color:#f87171'>❌ ${s.bad.hint} Vracíš se o políčko zpět!</span>`;
      }
    }
  }

  function draw() {
    const s = steps[stepIdx];
    const btnGood = `<button class="maze-sign-btn" onclick="window._mazePick(true)">🪧 ${s.good.label}</button>`;
    const btnBad = `<button class="maze-sign-btn" onclick="window._mazePick(false)">🪧 ${s.bad.label}</button>`;

    container.innerHTML = `
      <div class="maze-layout">
        ${renderSvgMaze(stepIdx, hasLock)}

        <div class="maze-controls-card">
          <div class="step-counter">Krok ${stepIdx + 1} z ${steps.length}</div>
          <p class="maze-prompt">${s.prompt}</p>
          <div class="maze-signs-col">
            ${swapOrder ? btnBad + btnGood : btnGood + btnBad}
          </div>
        </div>
      </div>
    `;
  }

  window._mazePick = choose;
  draw();
}

/* ================= 4. DETEKTIVNÍ LUPA (3 DOPISY OD SKŘÍTKA CHYBÍKA) ================= */
function initR4() {
  const container = document.getElementById("r4-book-container");
  const fb = document.getElementById("r4-feedback");
  if (!container) return;

  const letters = [
    {
      title: "1. dopis: Zpráva z nového bytu",
      tokens: [
        { t: "Milí", err: false },
        { t: "detektivové,", err: false },
        { t: "přebívám", err: true, fix: "přebývám" },
        { t: "teď", err: false },
        { t: "v", err: false },
        { t: "novém", err: false },
        { t: "bitě.", err: true, fix: "bytě." },
        { t: "Na", err: false },
        { t: "louce", err: false },
        { t: "mám", err: false },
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
      ],
    },
    {
      title: "2. dopis: Hlášení z hradního dvora",
      tokens: [
        { t: "Dnes", err: false },
        { t: "ráno", err: false },
        { t: "jsme", err: false },
        { t: "museli", err: false },
        { t: "nabít", err: false },
        { t: "starou", err: false },
        { t: "lucernu", err: false },
        { t: "a", err: false },
        { t: "opravit", err: false },
        { t: "dubový", err: false },
        { t: "nábytek.", err: false },
        { t: "Slepice", err: false },
        { t: "v", err: false },
        { t: "kurníku", err: false },
        { t: "seděly", err: false },
        { t: "na", err: false },
        { t: "bydle,", err: true, fix: "bidle," },
        { t: "zatímco", err: false },
        { t: "bistrý", err: true, fix: "bystrý" },
        { t: "pes", err: false },
        { t: "hlídal", err: false },
        { t: "statek.", err: false },
        { t: "U", err: false },
        { t: "cesty", err: false },
        { t: "stála", err: false },
        { t: "stará", err: false },
        { t: "kobila", err: true, fix: "kobyla" },
        { t: "a", err: false },
        { t: "obivatelé", err: true, fix: "obyvatelé" },
        { t: "hradu", err: false },
        { t: "ji", err: false },
        { t: "krmili.", err: false },
      ],
    },
    {
      title: "3. dopis: Tajná zpráva z výpravy",
      tokens: [
        { t: "Včera", err: false },
        { t: "jsme", err: false },
        { t: "šli", err: false },
        { t: "kolem", err: false },
        { t: "bistřiny", err: true, fix: "bystřiny" },
        { t: "a", err: false },
        { t: "pozorovali", err: false },
        { t: "luční", err: false },
        { t: "kobilku.", err: true, fix: "kobylku." },
        { t: "V", err: false },
        { t: "lese", err: false },
        { t: "rostlo", err: false },
        { t: "husté", err: false },
        { t: "bílí", err: true, fix: "býlí" },
        { t: "a", err: false },
        { t: "hodiny", err: false },
        { t: "na", err: false },
        { t: "věži", err: false },
        { t: "odbily", err: false },
        { t: "poledne.", err: false },
        { t: "Rytíř", err: false },
        { t: "chtěl", err: false },
        { t: "dobít", err: true, fix: "dobýt" },
        { t: "pevnost,", err: false },
        { t: "ale", err: false },
        { t: "strážný", err: false },
        { t: "práskl", err: false },
        { t: "bičem", err: false },
        { t: "a", err: false },
        { t: "zavřel", err: false },
        { t: "bránu.", err: false },
      ],
    },
  ];

  let letterIdx = 0;
  let selected = new Set();
  let evaluated = false;

  function toggleWord(idx) {
    if (evaluated || state.done[4]) return;
    if (selected.has(idx)) {
      selected.delete(idx);
    } else {
      if (selected.size >= 4) {
        if (fb) {
          fb.innerHTML =
            "<span style='color:#f87171'>⚠️ Už máš označená 4 slova! Nejprve jedno odklikni.</span>";
        }
        return;
      }
      selected.add(idx);
    }
    draw();
  }

  function submitLetter() {
    if (evaluated || state.done[4]) return;
    if (selected.size < 4) {
      if (fb) {
        fb.innerHTML = `<span style='color:#f87171'>⚠️ Označil jsi zatím jen ${selected.size} ze 4 slov. Najdi všechny 4 chyby!</span>`;
      }
      return;
    }

    const cur = letters[letterIdx];
    let correctCount = 0;
    selected.forEach((idx) => {
      if (cur.tokens[idx].err) correctCount++;
    });

    if (correctCount === 4) {
      evaluated = true;
      playSound("success");
      draw();
      if (letterIdx < letters.length - 1) {
        if (fb) {
          fb.innerHTML =
            "<span style='color:#34d399'>✨ Výborně! Všechny 4 chyby v dopise opraveny! Pokračuj na další dopis.</span>";
        }
      } else {
        if (fb) {
          fb.innerHTML =
            "<span style='color:#fde047'>🎉 Opravil jsi všechny 3 dopisy! Získal jsi čtvrtou číslici!</span>";
        }
        unlockDigit(4);
      }
    } else {
      const wrongPicks = [...selected]
        .filter((i) => !cur.tokens[i].err)
        .map((i) => cur.tokens[i].t);
      const missed = cur.tokens
        .filter((tok, i) => tok.err && !selected.has(i))
        .map((tok) => tok.t);
      recordMistake(
        `dopis ${letterIdx + 1}: chybně označil (${wrongPicks.join(", ") || "nic"}), nenašel (${missed.join(", ")})`,
      );
      playSound("error");
      evaluated = true;
      draw();
      if (fb) {
        fb.innerHTML = `<span style='color:#f87171'>❌ Správně jsi našel ${correctCount} ze 4 chyb (červeně jsou omyly). Zkus dopis opravit znovu!</span>`;
      }
    }
  }

  function retryLetter() {
    selected.clear();
    evaluated = false;
    if (fb) {
      fb.innerHTML = "Vyber znovu 4 slova s pravopisnou chybou!";
    }
    draw();
  }

  function nextLetter() {
    letterIdx++;
    selected.clear();
    evaluated = false;
    if (fb) {
      fb.innerHTML = `Dopis ${letterIdx + 1} z ${letters.length}: Najdi 4 pravopisné chyby!`;
    }
    draw();
  }

  function draw() {
    const cur = letters[letterIdx];
    const allCorrect =
      evaluated &&
      [...selected].every((idx) => cur.tokens[idx].err) &&
      selected.size === 4;

    const wordsHtml = cur.tokens
      .map((tok, idx) => {
        const isSel = selected.has(idx);
        let cls = "book-word";
        let displayText = tok.t;

        if (!evaluated) {
          if (isSel) cls += " book-word-selected";
        } else {
          if (isSel && tok.err) {
            cls += " found-error";
            displayText = tok.fix;
          } else if (isSel && !tok.err) {
            cls += " book-word-wrong";
          }
        }

        return `<span class="${cls}" onclick="window._r4Toggle(${idx})">${displayText}</span>`;
      })
      .join(" ");

    let actionBtnHtml = "";
    if (!evaluated) {
      actionBtnHtml = `
        <button class="btn" style="padding: 10px 26px; font-size: 1rem;" onclick="window._r4Submit()">
          ✉️ Zkontrolovat dopis (${selected.size} / 4)
        </button>
      `;
    } else if (allCorrect && letterIdx < letters.length - 1) {
      actionBtnHtml = `
        <button class="btn" style="padding: 10px 26px; font-size: 1rem;" onclick="window._r4Next()">
          Další dopis (${letterIdx + 2} / ${letters.length}) ➔
        </button>
      `;
    } else if (!allCorrect) {
      actionBtnHtml = `
        <button class="btn" style="padding: 10px 26px; font-size: 1rem;" onclick="window._r4Retry()">
          🔄 Opravit výběr v dopise
        </button>
      `;
    }

    container.innerHTML = `
      <div class="r4-status">
        Dopis ${letterIdx + 1} z ${letters.length}: <strong>${cur.title}</strong> • Označeno: <strong>${selected.size} / 4</strong> slov
      </div>

      <div class="book-page">
        ${wordsHtml}
      </div>

      <div style="text-align: center; margin-top: 10px;">
        ${actionBtnHtml}
      </div>
    `;
  }

  window._r4Toggle = toggleWord;
  window._r4Submit = submitLetter;
  window._r4Retry = retryLetter;
  window._r4Next = nextLetter;
  draw();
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

/* ================= 5. HRADNÍ VÁHA MOUDROSTI (VYJMENOVANÁ SLOVA PO B) ================= */
function loadR5() {
  const container = document.getElementById("r5-scale-container");
  const fb = document.getElementById("r5-feedback");
  if (!container) return;

  const riddles = [
    {
      question:
        "1. hádanka: Jak se říká rychlému horskému potoku nebo prudké říčce, která skáče přes kameny?",
      options: [
        {
          text: "bystřina",
          ok: true,
          explain:
            "Správně! „bystřina“ souvisí s vyjmenovaným slovem BYSTRÝ, proto píšeme tvrdé Y.",
        },
        {
          text: "bistřina",
          ok: false,
          hint: "Pozor! Slovo „bystřina“ je příbuzné ke slovu BYSTRÝ → patří tam tvrdé Y.",
        },
        {
          text: "bílina",
          ok: false,
          hint: "„bílina“ není název prudkého potoka (správně je bystřina).",
        },
      ],
    },
    {
      question:
        "2. hádanka: Jak se nazývá starý lidový zvyk nebo tradice, která se v rodině či zemi dodržuje?",
      options: [
        {
          text: "obyčej",
          ok: true,
          explain:
            "Výborně! „obyčej“ je vyjmenované slovo po B, píšeme v něm tvrdé Y.",
        },
        {
          text: "običej",
          ok: false,
          hint: "„obyčej“ patří mezi vyjmenovaná slova po B → píšeme tvrdé Y.",
        },
        {
          text: "bizon",
          ok: false,
          hint: "„bizon“ je velké zvíře, ne lidový zvyk.",
        },
      ],
    },
    {
      question:
        "3. hádanka: Jak říkáme dřevěné tyči v kurníku, na které v noci sedávají slepice?",
      options: [
        {
          text: "bidlo",
          ok: true,
          explain:
            "Skvěle! Tyč pro slepice „bidlo“ nepatří mezi vyjmenovaná slova → píšeme měkké I (tvrdé Y má jen obydlí).",
        },
        {
          text: "bydlo",
          ok: false,
          hint: "Chyták! Dřevěná tyč v kurníku se píše s měkkým I (bidlo). Tvrdé Y má jen obydlí (domov).",
        },
        {
          text: "nábytek",
          ok: false,
          hint: "„nábytek“ máme doma v pokoji, ne v kurníku pro slepice.",
        },
      ],
    },
    {
      question:
        "4. hádanka: Jak se jmenuje rostlina s léčivými účinky, ze které se suší voňavý čaj?",
      options: [
        {
          text: "bylina",
          ok: true,
          explain:
            "Přesně tak! „bylina“ je vyjmenované slovo po B → píšeme tvrdé Y.",
        },
        {
          text: "bilina",
          ok: false,
          hint: "Slovo „bylina“ je vyjmenované slovo po B → píšeme tvrdé Y.",
        },
        {
          text: "bílý květ",
          ok: false,
          hint: "Hledáme jednoslovný název léčivé rostliny (bylina).",
        },
      ],
    },
    {
      question:
        "5. hádanka: Jak jedním slovem nazveme hospodářská zvířata chovaná na statku (krávy, ovce, kozy)?",
      options: [
        {
          text: "dobytek",
          ok: true,
          explain:
            "Paráda! „dobytek“ je vyjmenované slovo po B → píšeme tvrdé Y.",
        },
        {
          text: "dobitek",
          ok: false,
          hint: "Slovo „dobytek“ patří mezi vyjmenovaná slova po B → patří tam tvrdé Y.",
        },
        {
          text: "kobyla",
          ok: false,
          hint: "„kobyla“ je jen samice koně, ne souhrnný název pro všechna hospodářská zvířata.",
        },
      ],
    },
  ];

  riddles.forEach((r) => r.options.sort(() => Math.random() - 0.5));

  let idx = 0;
  let balanced = false;
  let tiltAngle = -11;
  let pickedWord = "???";
  let lastExplanation = "";

  function renderSvgScale(angle, isBalanced, leftWord, rightWord) {
    return `
      <svg viewBox="0 0 560 225" class="modern-scale-svg" aria-label="Rovnoramenná hradní váha">
        <defs>
          <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fde68a" />
            <stop offset="45%" stop-color="#d97706" />
            <stop offset="100%" stop-color="#78350f" />
          </linearGradient>
          <linearGradient id="woodBase" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#854d27" />
            <stop offset="100%" stop-color="#451a03" />
          </linearGradient>
          <radialGradient id="weightBag" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="70%" stop-color="#fef3c7" />
            <stop offset="100%" stop-color="#e7d3a8" />
          </radialGradient>
          <filter id="scaleShadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity="0.35"/>
          </filter>
        </defs>

        <rect x="165" y="192" width="230" height="20" rx="10" fill="url(#woodBase)" stroke="#fbbf24" stroke-width="2" filter="url(#scaleShadow)" />
        <rect x="200" y="180" width="160" height="14" rx="7" fill="url(#brassGrad)" />

        <rect x="271" y="48" width="18" height="134" rx="8" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
        <circle cx="280" cy="40" r="13" fill="url(#brassGrad)" stroke="#fef3c7" stroke-width="2" />

        <polygon points="280,16 273,28 287,28" fill="${isBalanced ? "#22c55e" : "#f59e0b"}" />

        <g transform="translate(280, 60) rotate(${angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
          <rect x="-185" y="-6" width="370" height="12" rx="6" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
          <circle cx="0" cy="0" r="11" fill="#fef3c7" stroke="#b45309" stroke-width="3" />

          <g transform="translate(-165, 0) rotate(${-angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
            <line x1="0" y1="0" x2="-48" y2="72" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="48" y2="72" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="0" y2="72" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 3" />

            <path d="M-36,70 C-44,40 -26,20 -12,20 L12,20 C26,20 44,40 36,70 Z" fill="url(#weightBag)" stroke="#b45309" stroke-width="2" filter="url(#scaleShadow)" />
            <path d="M-14,20 L-20,10 L0,15 L20,10 L14,20 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" />
            <rect x="-15" y="18" width="30" height="5" rx="2.5" fill="#dc2626" />
            <text y="49" text-anchor="middle" font-size="13" font-weight="900" fill="#78350f">${leftWord}</text>

            <path d="M-56,72 Q0,88 56,72 Z" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
          </g>

          <g transform="translate(165, 0) rotate(${-angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
            <line x1="0" y1="0" x2="-48" y2="72" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="48" y2="72" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="0" y2="72" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 3" />

            ${
              rightWord !== "???"
                ? `
              <path d="M-42,70 C-50,40 -30,20 -14,20 L14,20 C30,20 50,40 42,70 Z" fill="url(#weightBag)" stroke="${isBalanced ? "#16a34a" : "#dc2626"}" stroke-width="2.5" filter="url(#scaleShadow)" />
              <path d="M-14,20 L-20,10 L0,15 L20,10 L14,20 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" />
              <rect x="-15" y="18" width="30" height="5" rx="2.5" fill="${isBalanced ? "#16a34a" : "#dc2626"}" />
              <text y="49" text-anchor="middle" font-size="12.5" font-weight="900" fill="${isBalanced ? "#14532d" : "#7f1d1d"}">${rightWord}</text>
            `
                : `
              <text y="58" text-anchor="middle" font-size="13.5" font-weight="800" fill="rgba(254,243,199,0.8)">Prázdná miska</text>
            `
            }

            <path d="M-56,72 Q0,88 56,72 Z" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
          </g>
        </g>
      </svg>
    `;
  }

  function pickSack(optIdx) {
    if (balanced || state.done[5]) return;
    const r = riddles[idx];
    const opt = r.options[optIdx];
    pickedWord = opt.text;

    if (opt.ok) {
      tiltAngle = 0;
      balanced = true;
      lastExplanation = opt.explain;
      playSound("success");
      draw();

      if (idx === riddles.length - 1) {
        if (fb) {
          fb.innerHTML =
            "<span style='color:#fde047'>🎉 Všechny hádanky vyváženy! Získal jsi poslední číslici!</span>";
        }
        unlockDigit(5);
      } else if (fb) {
        fb.innerHTML =
          "<span style='color:#34d399'>⚖️ Váha je v rovnováze! Pokračuj na další hádanku.</span>";
      }
    } else {
      tiltAngle = 11;
      recordMistake(`váha – hádanka ${idx + 1}: zvolil „${opt.text}“`);
      playErrorSound();
      draw();
      if (fb) {
        fb.innerHTML = `<span style='color:#f87171'>❌ ${opt.hint}</span>`;
      }
    }
  }

  function playErrorSound() {
    if (typeof playSound === "function") playSound("error");
  }

  function nextRiddle() {
    idx++;
    balanced = false;
    tiltAngle = -11;
    pickedWord = "???";
    lastExplanation = "";
    if (fb) {
      fb.innerHTML = `Hádanka ${idx + 1} z ${riddles.length}: Vyber správné závaží!`;
    }
    draw();
  }

  function draw() {
    const r = riddles[idx];

    container.innerHTML = `
      <div class="scale-arena">
        <div class="scale-riddle-card">
          <div class="step-counter">Hádanka ${idx + 1} z ${riddles.length} ${balanced ? "• ⚖️ VYVÁŽENO!" : ""}</div>
          <p class="scale-riddle-text">${r.question}</p>
        </div>

        ${renderSvgScale(tiltAngle, balanced, `Hádanka ${idx + 1}`, pickedWord)}

        ${
          balanced
            ? `
          <div class="scale-answer-panel">
            <div class="scale-answer-msg">✅ ${lastExplanation}</div>
            ${
              idx < riddles.length - 1
                ? `
              <button class="btn" style="padding: 9px 22px; font-size: 1rem;" onclick="window._scaleNext()">
                Další hádanka (${idx + 2} / ${riddles.length}) ➔
              </button>
            `
                : ""
            }
          </div>
        `
            : `
          <div class="scale-sacks-row">
            ${r.options
              .map(
                (o, i) => `
              <button class="flour-sack-btn" onclick="window._scalePick(${i})">
                <span class="sack-icon">⚖️</span>
                <span class="sack-label">${o.text}</span>
              </button>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    `;
  }

  window._scalePick = pickSack;
  window._scaleNext = nextRiddle;
  draw();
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

function goBackToHub(event) {
  event.preventDefault();
  const params = new URLSearchParams(window.location.search);
  const isDemo = params.get("demo") === "1";
  window.location.href = isDemo ? "index.html?demo=1" : "index.html";
  return false;
}
