/* ==========================================================================
   POHÁDKOVÝ TRENAŽÉR – Vyjmenovaná slova po B
   5 stanovišť × sady po 6 úkolech + Velký mix
   + průběžné ukládání výsledků do Google Sheets podle sessionId
   ========================================================================== */

const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbwrzH8HhdeTtNlWxYnG4SlunbOXVE0tK2jIbLyiNk7Oc162-MSdju8kFh81Bb7hzPnPnw/exec";

const trainerState = {
  playerName: "Detektiv",
  classCode: "",
  discipline: "mirrors",
  setIdx: 0,
  completed: {},
  tasks: [],
  idx: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  answered: false,
  soundOn: false,
  mistakeDetails: [],
  resultsSent: false,
  sessionId: "",
};

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.16) {
  if (!trainerState.soundOn) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioCtx.currentTime + duration,
  );
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playSuccess() {
  playTone(523.25, "triangle", 0.13);
  setTimeout(() => playTone(659.25, "triangle", 0.13), 110);
  setTimeout(() => playTone(783.99, "triangle", 0.22), 220);
}

function playError() {
  playTone(210, "sawtooth", 0.24);
}

function toggleSound() {
  trainerState.soundOn = !trainerState.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = trainerState.soundOn ? "🔊" : "🔇";
}

function recordTrainerMistake(task) {
  let label = "";
  if (task.type === "mirrors" || task.type === "scale") label = task.correct;
  else if (task.type === "chests") label = task.word;
  else if (task.type === "maze") label = task.bad;
  else if (task.type === "loupe") label = task.fix.replace(/[.,!?]/g, "");

  if (label && !trainerState.mistakeDetails.includes(label)) {
    trainerState.mistakeDetails.push(label);
  }
}

/* === PRŮBĚŽNÉ I FINÁLNÍ ULOŽENÍ VÝSLEDKŮ === */
function syncTrainerProgress(isFinished = false) {
  if (!GOOGLE_SHEET_URL || !trainerState.sessionId) return;

  const total = trainerState.tasks.length;
  const answeredCount = Math.min(
    trainerState.idx + (trainerState.answered ? 1 : 0),
    total,
  );
  const mistakesCount = Math.max(0, answeredCount - trainerState.correct);
  const stationNumMap = {
    mirrors: 1,
    chests: 2,
    maze: 3,
    loupe: 4,
    scale: 5,
  };
  const stNum = stationNumMap[trainerState.discipline];
  const mBySt = stNum ? { [stNum]: mistakesCount } : {};
  const discTitle =
    DISCIPLINE_META[trainerState.discipline]?.title || "Trenažér po B";
  const mistakesText = trainerState.mistakeDetails.length
    ? ` | chyby: ${trainerState.mistakeDetails.join(", ")}`
    : "";
  const statusText = isFinished
    ? "Dokončeno"
    : `Rozehráno (${answeredCount}/${total})`;

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      sessionId: trainerState.sessionId,
      code: trainerState.classCode || "Volná hra",
      name: trainerState.playerName,
      timeFormatted: statusText,
      totalMistakes: mistakesCount,
      mistakesByStation: mBySt,
      mistakeDetails: `${discTitle} – Sada ${trainerState.setIdx + 1} (${trainerState.correct}/${answeredCount})${mistakesText}`,
      hintsSummary: "0×",
      modeLabel: "Trenažér po B",
    }),
  }).catch(() => {});
}

/* === BANKA ÚLOH PRO VYJMENOVANÁ SLOVA PO B === */
const BANK = {
  mirrors: [
    // Sada 1
    {
      sentence: "Chci ___ dobrým kamarádem.",
      options: ["být", "bít"],
      correct: "být",
      explain: "„být“ = existovat (vyjmenované slovo po B).",
    },
    {
      sentence: "Zvon na věži začal hlasitě ___.",
      options: ["bít", "být"],
      correct: "bít",
      explain: "„bít“ = tlouct, odbíjet → měkké í.",
    },
    {
      sentence: "Na louce roste jen vysoké ___.",
      options: ["býlí", "bílý"],
      correct: "býlí",
      explain: "„býlí“ = plevel (souvisí se slovem bylina).",
    },
    {
      sentence: "Princ přijel na ___ koni.",
      options: ["bílém", "býlém"],
      correct: "bílém",
      explain: "Barva „bílý“ má měkké í.",
    },
    {
      sentence: "Slepice si sedly na dřevěné ___.",
      options: ["bidlo", "bydlo"],
      correct: "bidlo",
      explain: "Tyč v kurníku je „bidlo“ (měkké i).",
    },
    {
      sentence: "Musím si ___ vybitý mobil.",
      options: ["nabít", "nabýt"],
      correct: "nabít",
      explain: "Doplnit energii → „nabít“ (měkké í).",
    },
    // Sada 2
    {
      sentence: "Vojsko se pokusilo ___ starý hrad.",
      options: ["dobýt", "dobít"],
      correct: "dobýt",
      explain: "Obsadit, získat → „dobýt“ (tvrdé ý).",
    },
    {
      sentence: "Po dešti v řece může ___ vody.",
      options: ["přibýt", "přibít"],
      correct: "přibýt",
      explain: "Zvětšit množství → „přibýt“ (tvrdé ý).",
    },
    {
      sentence: "Tesař musel ___ uvolněné prkno.",
      options: ["přibít", "přibýt"],
      correct: "přibít",
      explain: "Upevnit tlučením hřebíku → „přibít“ (měkké í).",
    },
    {
      sentence: "Na pastvě se pase velký hnědý ___.",
      options: ["býk", "bík"],
      correct: "býk",
      explain: "„býk“ je vyjmenované slovo po B.",
    },
    {
      sentence: "V maštali hlasitě řehtala ___.",
      options: ["kobyla", "kobila"],
      correct: "kobyla",
      explain: "„kobyla“ je vyjmenované slovo po B.",
    },
    {
      sentence: "Na dvorku jsme viděli stádo ___.",
      options: ["dobytka", "dobitka"],
      correct: "dobytka",
      explain: "„dobytek“ je vyjmenované slovo po B.",
    },
    // Sada 3
    {
      sentence: "Poctivou prací dokázal ___ velké bohatství.",
      options: ["nabýt", "nabít"],
      correct: "nabýt",
      explain: "Získat majetek → „nabýt“ (tvrdé ý).",
    },
    {
      sentence: "Pálí ho dobré ___.",
      options: ["bydlo", "bidlo"],
      correct: "bydlo",
      explain: "„bydlo“ znamená dobrý domov/živobytí.",
    },
    {
      sentence: "Zajíci rádi okusují mladé ___.",
      options: ["býlí", "bílí"],
      correct: "býlí",
      explain: "„býlí“ = plevel, rostlina.",
    },
    {
      sentence: "V kuchyni máme úplně nový ___.",
      options: ["nábytek", "nábitek"],
      correct: "nábytek",
      explain: "„nábytek“ je vyjmenované slovo po B.",
    },
    {
      sentence: "Na zámku jsme obdivovali starý lidový ___.",
      options: ["obyčej", "običej"],
      correct: "obyčej",
      explain: "„obyčej“ je vyjmenované slovo po B.",
    },
    {
      sentence: "V ZOO jsme viděli mohutného ___.",
      options: ["bizona", "byzona"],
      correct: "bizona",
      explain: "„bizon“ je cizí slovo s měkkým i.",
    },
  ],

  chests: [
    // Sada 1
    {
      word: "bydliště",
      options: ["BYDLIT", "BÝT", "BYLINA", "🚫 Chyták (I/Í)"],
      correct: "BYDLIT",
      explain: "„bydliště“ je příbuzné ke slovu BYDLIT.",
    },
    {
      word: "přebytek",
      options: ["BÝT", "BÝK", "KOBYLA", "🚫 Chyták (I/Í)"],
      correct: "BÝT",
      explain: "„přebytek“ souvisí se slovem BÝT.",
    },
    {
      word: "bílkovina",
      options: ["BYLINA", "BÝT", "OBYČEJ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! Souvisí se slovem bílý/bílek (měkké í).",
    },
    {
      word: "kobylka",
      options: ["KOBYLA", "BYSTRÝ", "BÝK", "🚫 Chyták (I/Í)"],
      correct: "KOBYLA",
      explain: "„kobylka“ je příbuzná ke slovu KOBYLA.",
    },
    {
      word: "býložravec",
      options: ["BYLINA", "DOBYTEK", "BÝK", "🚫 Chyták (I/Í)"],
      correct: "BYLINA",
      explain: "„býložravec“ je od slova BYLINA / BÝLÍ.",
    },
    {
      word: "bič",
      options: ["BÝK", "KOBYLA", "BYSTRÝ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „bič“ má měkké i.",
    },
    // Sada 2
    {
      word: "obyvatelstvo",
      options: ["OBYVATEL", "OBYČEJ", "BYDLIT", "🚫 Chyták (I/Í)"],
      correct: "OBYVATEL",
      explain: "„obyvatelstvo“ je od slova OBYVATEL.",
    },
    {
      word: "bystřina",
      options: ["BYSTRÝ", "BYLINA", "BÝT", "🚫 Chyták (I/Í)"],
      correct: "BYSTRÝ",
      explain: "„bystřina“ je od slova BYSTRÝ.",
    },
    {
      word: "bizon",
      options: ["BÝK", "DOBYTEK", "KOBYLA", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „bizon“ je cizí slovo s měkkým i.",
    },
    {
      word: "býček",
      options: ["BÝK", "BYLINA", "BYDLIT", "🚫 Chyták (I/Í)"],
      correct: "BÝK",
      explain: "„býček“ je zdrobnělina od BÝK.",
    },
    {
      word: "bylinkový",
      options: ["BYLINA", "BYSTRÝ", "OBYČEJ", "🚫 Chyták (I/Í)"],
      correct: "BYLINA",
      explain: "„bylinkový“ je od slova BYLINA.",
    },
    {
      word: "bílý",
      options: ["BYLINA", "BÝT", "OBYVATEL", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! Barva „bílý“ má měkké í.",
    },
  ],

  maze: [
    // Sada 1
    {
      good: "Náš soused je velmi bystrý.",
      bad: "Náš soused je velmi bistrý.",
      explain: "„bystrý“ je vyjmenované slovo po B.",
    },
    {
      good: "V kurníku mají slepice dřevěné bidlo.",
      bad: "V kurníku mají slepice dřevěné bydlo.",
      explain: "Tyč pro slepice je „bidlo“ (měkké i).",
    },
    {
      good: "Na zahradě kvetou léčivé byliny.",
      bad: "Na zahradě kvetou léčivé biliny.",
      explain: "„bylina“ je vyjmenované slovo po B.",
    },
    {
      good: "Ve stáji stála krásná hnědá kobyla.",
      bad: "Ve stáji stála krásná hnědá kobila.",
      explain: "„kobyla“ je vyjmenované slovo po B.",
    },
    {
      good: "Princ jel na sněhově bílém koni.",
      bad: "Princ jel na sněhově býlém koni.",
      explain: "Barva „bílý“ má měkké í.",
    },
    {
      good: "Obyvatelé hradu oslavovali svátek.",
      bad: "Obivatelé hradu oslavovali svátek.",
      explain: "„obyvatel“ je vyjmenované slovo po B.",
    },
    // Sada 2
    {
      good: "Do pokoje jsme koupili nový nábytek.",
      bad: "Do pokoje jsme koupili nový nábitek.",
      explain: "„nábytek“ je vyjmenované slovo po B.",
    },
    {
      good: "Dědeček má doma velký dobytek.",
      bad: "Dědeček má doma velký dobitek.",
      explain: "„dobytek“ je vyjmenované slovo po B.",
    },
    {
      good: "Kluk si chtěl rychle nabít telefon.",
      bad: "Kluk si chtěl rychle nabýt telefon.",
      explain: "Doplnit energii → „nabít“ (měkké í).",
    },
    {
      good: "Na pastvě se procházel statný býk.",
      bad: "Na pastvě se procházel statný bík.",
      explain: "„býk“ je vyjmenované slovo po B.",
    },
    {
      good: "Dodržujeme starý velikonoční obyčej.",
      bad: "Dodržujeme starý velikonoční običej.",
      explain: "„obyčej“ je vyjmenované slovo po B.",
    },
    {
      good: "Rytíři se pokusili dobýt pevnost.",
      bad: "Rytíři se pokusili dobít pevnost.",
      explain: "Obsadit pevnost → „dobýt“ (tvrdé ý).",
    },
  ],

  loupe: [
    // Sada 1
    {
      tokens: ["Na", "louce", "rostou", "biliny."],
      errIdx: 3,
      fix: "byliny.",
      explain: "„bylina“ je vyjmenované slovo po B.",
    },
    {
      tokens: ["Máme", "doma", "nový", "nábitek."],
      errIdx: 3,
      fix: "nábytek.",
      explain: "„nábytek“ je vyjmenované slovo po B.",
    },
    {
      tokens: ["Slepice", "sedí", "na", "bydle."],
      errIdx: 3,
      fix: "bidle.",
      explain: "Tyč pro slepice je „bidlo“ (měkké i).",
    },
    {
      tokens: ["Na", "pastvě", "se", "pase", "bík."],
      errIdx: 4,
      fix: "býk.",
      explain: "„býk“ je vyjmenované slovo po B.",
    },
    {
      tokens: ["Princ", "má", "býlého", "koně."],
      errIdx: 2,
      fix: "bílého",
      explain: "Barva „bílý“ má měkké í.",
    },
    {
      tokens: ["To", "je", "bistrý", "pes."],
      errIdx: 2,
      fix: "bystrý",
      explain: "„bystrý“ je vyjmenované slovo po B.",
    },
    // Sada 2
    {
      tokens: ["V", "ZOO", "žije", "velký", "byzon."],
      errIdx: 4,
      fix: "bizon.",
      explain: "„bizon“ je cizí slovo s měkkým i.",
    },
    {
      tokens: ["V", "maštali", "stojí", "kobila."],
      errIdx: 3,
      fix: "kobyla.",
      explain: "„kobyla“ je vyjmenované slovo po B.",
    },
    {
      tokens: ["Dodržujeme", "tento", "starý", "običej."],
      errIdx: 3,
      fix: "obyčej.",
      explain: "„obyčej“ je vyjmenované slovo po B.",
    },
    {
      tokens: ["Musím", "nabýt", "svůj", "mobil."],
      errIdx: 1,
      fix: "nabít",
      explain: "Doplnit energii → „nabít“ (měkké í).",
    },
    {
      tokens: ["Rytíři", "chtějí", "dobít", "hrad."],
      errIdx: 2,
      fix: "dobýt",
      explain: "Obsadit hrad → „dobýt“ (tvrdé ý).",
    },
    {
      tokens: ["Všichni", "obivatelé", "se", "radují."],
      errIdx: 1,
      fix: "obyvatelé",
      explain: "„obyvatel“ je vyjmenované slovo po B.",
    },
  ],

  scale: [
    // Sada 1
    {
      question: "Jak se říká rychlému horskému potoku?",
      options: ["bystřina", "bistřina", "bílina"],
      correct: "bystřina",
      explain: "„bystřina“ je od slova BYSTRÝ → tvrdé Y.",
    },
    {
      question: "Dřevěná tyč v kurníku pro slepice je:",
      options: ["bidlo", "bydlo", "nábytek"],
      correct: "bidlo",
      explain: "Tyč v kurníku má měkké I (bidlo).",
    },
    {
      question: "Hospodářská zvířata na statku jsou souhrnně:",
      options: ["dobytek", "dobitek", "kobyla"],
      correct: "dobytek",
      explain: "„dobytek“ je vyjmenované slovo po B.",
    },
    {
      question: "Starý lidový zvyk nebo tradice se nazývá:",
      options: ["obyčej", "običej", "bizon"],
      correct: "obyčej",
      explain: "„obyčej“ je vyjmenované slovo po B.",
    },
    {
      question: "Léčivá rostlina, ze které se suší čaj, je:",
      options: ["bylina", "bilina", "bílý květ"],
      correct: "bylina",
      explain: "„bylina“ je vyjmenované slovo po B.",
    },
    {
      question: "Živočich, který se živí jen rostlinami:",
      options: ["býložravec", "bíložravec", "bizon"],
      correct: "býložravec",
      explain: "„býložravec“ je od slova BYLINA / BÝLÍ.",
    },
    // Sada 2
    {
      question: "Samice koně se nazývá:",
      options: ["kobyla", "kobila", "býk"],
      correct: "kobyla",
      explain: "„kobyla“ je vyjmenované slovo po B.",
    },
    {
      question: "Opak slova prodat nebo ztratit (získat majetek):",
      options: ["nabýt", "nabít", "dobít"],
      correct: "nabýt",
      explain: "Získat majetek → „nabýt“ (tvrdé ý).",
    },
    {
      question: "Stůl, židle a skříň jsou dohromady:",
      options: ["nábytek", "nábitek", "příbytek"],
      correct: "nábytek",
      explain: "„nábytek“ je vyjmenované slovo po B.",
    },
    {
      question: "Člověk, který v určitém městě bydlí:",
      options: ["obyvatel", "obivatel", "bizon"],
      correct: "obyvatel",
      explain: "„obyvatel“ je vyjmenované slovo po B.",
    },
    {
      question: "Velký severoamerický divoký tur:",
      options: ["bizon", "byzon", "býk"],
      correct: "bizon",
      explain: "„bizon“ je cizí slovo s měkkým i.",
    },
    {
      question: "Obsadit hrad nebo dobývat uhlí:",
      options: ["dobýt", "dobít", "přibít"],
      correct: "dobýt",
      explain: "„dobýt“ (tvrdé ý) souvisí se slovem být.",
    },
  ],
};

const DISCIPLINE_META = {
  mirrors: { title: "1. Komnata zrcadel (být/bít)", bg: "komnata1.jpg" },
  chests: { title: "2. Truhličky slov (třídění)", bg: "komnata2.jpg" },
  maze: { title: "3. Hradní bludiště (správná věta)", bg: "komnata3.jpg" },
  loupe: { title: "4. Detektivní lupa (lovec chyb)", bg: "komnata4.jpg" },
  scale: { title: "5. Kouzelná váha (hádanky)", bg: "komnata5.jpg" },
  mix: { title: "🎲 Velký mix po B (všech 5 komnat)", bg: "hrad.jpg" },
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function showTrainerMenu() {
  document.getElementById("trainer-screen").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.add("hidden");
  document.getElementById("trainer-menu").classList.remove("hidden");
}

function buildTaskPool(discipline, setIdx) {
  const mapTyped = (type, list) => list.map((item) => ({ ...item, type }));

  if (discipline === "mix") {
    const all = [
      ...mapTyped("mirrors", BANK.mirrors),
      ...mapTyped("chests", BANK.chests),
      ...mapTyped("maze", BANK.maze),
      ...mapTyped("loupe", BANK.loupe),
      ...mapTyped("scale", BANK.scale),
    ];
    return shuffle(all).slice(0, 10);
  }

  const list = mapTyped(discipline, BANK[discipline] || []);
  const start = setIdx * 6;
  const slice = list.slice(start, start + 6);
  return shuffle(slice.length ? slice : list.slice(0, 6));
}

function renderSetSelector(discipline) {
  const el = document.getElementById("set-selector");
  if (!el) return;
  if (discipline === "mix") {
    el.innerHTML = "";
    return;
  }
  const totalSets = Math.ceil((BANK[discipline]?.length || 6) / 6);
  el.innerHTML = Array.from({ length: totalSets }, (_, i) => i)
    .map(
      (i) => `
      <button
        type="button"
        class="set-pill-btn ${trainerState.setIdx === i ? "active" : ""}"
        onclick="startDiscipline('${discipline}', ${i})"
      >
        Sada ${i + 1}
      </button>`,
    )
    .join("");
}

function startDiscipline(discipline, setIdx = 0) {
  trainerState.discipline = discipline;
  trainerState.setIdx = setIdx;
  trainerState.tasks = buildTaskPool(discipline, setIdx);
  trainerState.idx = 0;
  trainerState.correct = 0;
  trainerState.streak = 0;
  trainerState.bestStreak = 0;
  trainerState.answered = false;
  trainerState.mistakeDetails = [];
  trainerState.resultsSent = false;
  trainerState.sessionId = `trb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const meta = DISCIPLINE_META[discipline] || DISCIPLINE_META.mirrors;

  document.getElementById("trainer-menu").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.remove("hidden");
  document.getElementById("trainer-screen").classList.remove("hidden");

  const bgEl = document.getElementById("trainer-station-bg");
  if (bgEl) bgEl.style.backgroundImage = `url('${meta.bg}')`;

  document.getElementById("arena-title").textContent = meta.title;

  renderSetSelector(discipline);
  renderCurrentTask();

  if (GOOGLE_SHEET_URL) {
    const setLabel = discipline === "mix" ? "" : ` – Sada ${setIdx + 1}`;
    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        event: "start_game",
        code: trainerState.classCode || "Volná hra",
        name: trainerState.playerName,
        modeLabel: `Trenažér po B – ${meta.title}${setLabel}`,
      }),
    }).catch(() => {});
  }
  syncTrainerProgress(false);
}

function updateStatsBar() {
  const total = trainerState.tasks.length;
  const currentNum = Math.min(trainerState.idx + 1, total);
  document.getElementById("stat-progress").textContent =
    `Úkol ${currentNum} / ${total}`;
  document.getElementById("stat-correct").textContent =
    `✅ Správně: ${trainerState.correct}`;
  document.getElementById("stat-streak").textContent =
    `🔥 Série: ${trainerState.streak}`;
}

/* === SVG BLUDIŠTĚ PRO 3. KOMNATU === */
function renderTrainerMazeSvg(cur, totalSteps) {
  const pathCoords = [
    [0, 1],
    [1, 1],
    [1, 2],
    [2, 2],
    [3, 2],
    [3, 1],
    [4, 1],
  ].slice(0, totalSteps + 1);
  const cols = 5,
    rows = 4,
    cell = 44,
    pad = 10;
  const w = cols * cell + pad * 2,
    h = rows * cell + pad * 2;
  const isPath = (c, r) => pathCoords.some(([pc, pr]) => pc === c && pr === r);
  const isVisited = (c, r) =>
    pathCoords.slice(0, cur + 1).some(([pc, pr]) => pc === c && pr === r);

  let cells = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cell,
        y = pad + r * cell;
      if (!isPath(c, r)) {
        cells += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="7" fill="#1e293b" stroke="#0f172a" stroke-width="1.5" />
        <text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="16">🧱</text>`;
      } else {
        const v = isVisited(c, r);
        cells += `<rect x="${x + 3}" y="${y + 3}" width="${cell - 6}" height="${cell - 6}" rx="8" fill="${v ? "#fef08a" : "#e0f2fe"}" stroke="${v ? "#d97706" : "#0284c7"}" stroke-width="2" />`;
      }
    }
  }
  const cc = pathCoords[Math.min(cur, pathCoords.length - 1)];
  const gc = pathCoords[pathCoords.length - 1];
  return `<svg viewBox="0 0 ${w} ${h}" class="maze-svg-board">
    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="14" fill="#334155" stroke="#fbbf24" stroke-width="3" />
    ${cells}
    <text x="${pad + gc[0] * cell + cell / 2}" y="${pad + gc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="18">💎</text>
    <circle cx="${pad + cc[0] * cell + cell / 2}" cy="${pad + cc[1] * cell + cell / 2}" r="14" fill="#fff" stroke="#d97706" stroke-width="2.5" />
    <text x="${pad + cc[0] * cell + cell / 2}" y="${pad + cc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="16">👑</text>
  </svg>`;
}

function renderCurrentTask() {
  trainerState.answered = false;
  updateStatsBar();

  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  const task = trainerState.tasks[trainerState.idx];
  const content = document.getElementById("arena-content");

  if (task.type === "mirrors") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Vyber správné slovo do věty</div>
        <div>${task.sentence}</div>
      </div>
      <div class="trainer-options-grid">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            🪞 ${opt}
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "chests") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Kam patří toto slovo?</div>
        <div style="font-size: 1.7rem; color: #78350f;">📦 ${task.word}</div>
      </div>
      <div class="trainer-options-grid">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            ${opt.startsWith("🚫") ? opt : "🧺 " + opt}
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "maze") {
    const pair = shuffle([
      { text: task.good, ok: true },
      { text: task.bad, ok: false },
    ]);
    content.innerHTML = `
      <div class="maze-layout">
        ${renderTrainerMazeSvg(trainerState.idx, trainerState.tasks.length)}
        <div class="maze-controls-card">
          <div class="step-counter">Rozcestí ${trainerState.idx + 1} z ${trainerState.tasks.length}</div>
          <p class="maze-prompt">Která věta je napsaná pravopisně správně?</p>
          <div class="maze-signs-col">
            ${pair
              .map(
                (item) => `
              <button class="maze-sign-btn" data-ok="${item.ok}" onclick="handleSentenceChoice(this, ${item.ok})">
                🏰 ${item.text}
              </button>`,
              )
              .join("")}
          </div>
        </div>
      </div>`;
  } else if (task.type === "loupe") {
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Klikni na 1 chybně napsané slovo ve větě</div>
      </div>
      <div class="book-page" style="text-align: center; font-size: 1.4rem;">
        ${task.tokens
          .map(
            (tok, i) => `
          <span class="book-word" id="spot-tok-${i}" onclick="handleSpotClick(${i})">${tok}</span>`,
          )
          .join(" ")}
      </div>`;
  } else if (task.type === "scale") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="scale-arena" style="margin: 0 auto;">
        <div class="scale-riddle-card">
          <div class="step-counter">Hádanka ke Kouzelné váze</div>
          <div class="scale-riddle-text">${task.question}</div>
        </div>
        <div class="scale-img-wrap">
          <img
            src="vaha.png"
            alt="Kouzelná váha"
            class="real-scale-img"
            onerror="this.style.display='none'"
          />
          <div class="scale-pan-label" id="trainer-scale-label">?</div>
        </div>
        <div class="scale-sacks-row">
          ${opts
            .map(
              (opt) => `
            <button class="flour-sack-btn" data-opt="${opt}" onclick="handleScaleChoice(this, '${opt}')">
              ⚖️ ${opt}
            </button>`,
            )
            .join("")}
        </div>
      </div>`;
  }
}

function finishTaskStep(isOk, explanation) {
  trainerState.answered = true;
  const fb = document.getElementById("arena-feedback");

  if (isOk) {
    trainerState.correct++;
    trainerState.streak++;
    if (trainerState.streak > trainerState.bestStreak)
      trainerState.bestStreak = trainerState.streak;
    playSuccess();
    fb.textContent = `✅ Správně! ${explanation}`;
    fb.className = "feedback-box ok";
  } else {
    trainerState.streak = 0;
    recordTrainerMistake(trainerState.tasks[trainerState.idx]);
    playError();
    fb.textContent = `❌ Tentokrát to nevyšlo. ${explanation}`;
    fb.className = "feedback-box err";
  }

  fb.classList.remove("hidden");
  updateStatsBar();
  document.getElementById("arena-next-wrap").classList.remove("hidden");
  syncTrainerProgress(false);
}

function handleChoice(btnEl, picked) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = picked === task.correct;

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.opt === task.correct) b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleScaleChoice(btnEl, picked) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = picked === task.correct;
  const panLabel = document.getElementById("trainer-scale-label");

  if (panLabel) {
    panLabel.textContent = picked;
    panLabel.classList.add(isOk ? "is-balanced" : "is-wrong");
  }

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.opt === task.correct) b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSentenceChoice(btnEl, isOk) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.ok === "true") b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSpotClick(clickedIdx) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = clickedIdx === task.errIdx;

  const rightEl = document.getElementById(`spot-tok-${task.errIdx}`);
  if (rightEl) {
    rightEl.classList.add("found-error");
    rightEl.textContent = task.fix;
  }
  if (!isOk) {
    const wrongEl = document.getElementById(`spot-tok-${clickedIdx}`);
    if (wrongEl) wrongEl.classList.add("book-word-wrong");
  }
  finishTaskStep(isOk, task.explain);
}

function nextTrainerTask() {
  trainerState.idx++;
  if (trainerState.idx >= trainerState.tasks.length) {
    showTrainerSummary();
  } else {
    renderCurrentTask();
  }
}

function updateStarsBar() {
  const keys = ["mirrors", "chests", "maze", "loupe", "scale"];
  let earned = 0;
  keys.forEach((key) => {
    const el = document.getElementById(`star-${key}`);
    if (!el) return;
    if (trainerState.completed[key]) {
      earned++;
      el.textContent = "⭐";
      el.classList.add("unlocked");
    } else {
      el.textContent = "☆";
      el.classList.remove("unlocked");
    }
  });
  return earned;
}

function showTrainerSummary() {
  const total = trainerState.tasks.length;
  const pct = Math.round((trainerState.correct / total) * 100);
  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  let earnedNewStar = false;
  if (pct >= 60 && trainerState.discipline !== "mix") {
    if (!trainerState.completed[trainerState.discipline]) earnedNewStar = true;
    trainerState.completed[trainerState.discipline] = true;
    const pin = document.getElementById(`tpin-${trainerState.discipline}`);
    if (pin) {
      pin.classList.add("done");
      pin.querySelector(".pin-check")?.classList.remove("hidden");
    }
  }

  if (!trainerState.resultsSent) {
    trainerState.resultsSent = true;
    syncTrainerProgress(true);
  }

  const totalStars = updateStarsBar();
  const totalSets = Math.ceil((BANK[trainerState.discipline]?.length || 6) / 6);
  const nextSet = (trainerState.setIdx + 1) % totalSets;

  let medal = "🌟";
  let msg = "Skvělá práce! Vyjmenovaná slova po B máš v malíčku!";
  if (pct < 60) {
    medal = "🌿";
    msg =
      "Dobrý začátek! Získej alespoň 60 %, ať se ti rozsvítí zlatá hvězdička ⭐.";
  } else if (totalStars === 5) {
    medal = "🏆";
    msg =
      "NEUVĚŘITELNÉ! Nasbíral jsi všech 5 zlatých hvězdiček ze všech komnat!";
  } else if (earnedNewStar) {
    medal = "⭐";
    msg = `Paráda! Získáváš zlatou hvězdičku za tuto komnatu (máš už ${totalStars} z 5)!`;
  } else if (pct < 90) {
    medal = "🏅";
    msg = "Moc pěkný výsledek! Zkus další sadu, ať to máš bez jediné chyby.";
  }

  playSuccess();

  document.getElementById("arena-content").innerHTML = `
    <div style="text-align: center; padding: 16px 8px;">
      <div style="font-size: 3.4rem; margin-bottom: 8px;">${medal}</div>
      <h2>${totalStars === 5 ? "Mistr vyjmenovaných slov po B!" : "Trénink dokončen!"}</h2>
      <p style="margin: 10px 0 16px; color: #334155; font-weight: 700;">${msg}</p>
      <div class="score-pills" style="justify-content: center; margin-bottom: 20px;">
        <span class="pill-stat ok">✅ Úspěšnost: ${trainerState.correct} / ${total} (${pct} %)</span>
        <span class="pill-stat">🔥 Nejdelší série: ${trainerState.bestStreak}</span>
        <span class="pill-stat">⭐ Hvězdičky: ${totalStars} / 5</span>
      </div>
      <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
        ${
          trainerState.discipline !== "mix"
            ? `<button class="btn-primary" onclick="startDiscipline('${trainerState.discipline}', ${nextSet})">➡ Další sada (Sada ${nextSet + 1})</button>`
            : ""
        }
        <button class="btn-wood" onclick="startDiscipline('${trainerState.discipline}', ${trainerState.setIdx})">
          🔄 Zkusit znovu
        </button>
        <button class="btn-wood" onclick="showTrainerMenu()">
          🗺️ Zpět na mapu trenažéru
        </button>
      </div>
    </div>`;
}

/* === NAČTENÍ JMÉNA Z PŘIHLÁŠENÍ === */
window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("bkrystal_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.playerName) {
        trainerState.playerName = parsed.playerName;
        trainerState.classCode = parsed.classCode || "";
      }
    } catch (_) {}
  }

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = trainerState.classCode
      ? `${trainerState.playerName} (${trainerState.classCode})`
      : trainerState.playerName;
  }
});
