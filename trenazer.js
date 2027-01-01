/* ==========================================================================
   POHÁDKOVÝ TRENAŽÉR – Vyjmenovaná slova po B
   5 stanovišť × 6 jedinečných sad (po 6 úkolech) + 7. sada 🎲 Náhodný výběr
   + Velký mix + průběžné ukládání výsledků do Google Sheets podle sessionId
   ========================================================================== */

const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbwrzH8HhdeTtNlWxYnG4SlunbOXVE0tK2jIbLyiNk7Oc162-MSdju8kFh81Bb7hzPnPnw/exec";

const TOTAL_FIXED_SETS = 6; // Sady 1–6 jsou jedinečné
const RANDOM_SET_IDX = 6; // Index 6 = 7. sada (🎲 Náhodný výběr z prvních 6 sad)
const TASKS_PER_SET = 6;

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
  const setLabel =
    trainerState.discipline === "mix"
      ? ""
      : trainerState.setIdx === RANDOM_SET_IDX
        ? " – Náhodný výběr"
        : ` – Sada ${trainerState.setIdx + 1}`;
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
      mistakeDetails: `${discTitle}${setLabel} (${trainerState.correct}/${answeredCount})${mistakesText}`,
      hintsSummary: "0×",
      modeLabel: "Trenažér po B",
    }),
  }).catch(() => {});
}

/* ==========================================================================
   BANKA ÚLOH – 6 JEDINEČNÝCH SAD PO 6 ÚKOLECH V KAŽDÉ KOMNATĚ (36 / komnata)
   ========================================================================== */
const BANK = {
  /* ---------------- 1. KOMNATA ZRCADEL (být/bít a dvojice) ---------------- */
  mirrors: [
    // Sada 1
    {
      sentence: "V neděli chceme ___ všichni doma a hrát stolní hry.",
      options: ["být", "bít"],
      correct: "být",
      explain: "„být“ = existovat, nacházet se (vyjmenované slovo po B).",
    },
    {
      sentence: "Musím si ___ vybitý mobil, abych mohl zavolat domů.",
      options: ["dobít", "dobýt"],
      correct: "dobít",
      explain: "Doplnit energii do baterie → „dobít“ (měkké í).",
    },
    {
      sentence: "Na opuštěné zahradě rostlo jen vysoké ___ a bodláčí.",
      options: ["býlí", "bílý"],
      correct: "býlí",
      explain: "„býlí“ = plevel (souvisí se slovem bylina).",
    },
    {
      sentence: "Princ přijel na sněhově ___ koni.",
      options: ["bílém", "býlém"],
      correct: "bílém",
      explain: "Barva „bílý“ má měkké í.",
    },
    {
      sentence: "Slepice v kurníku si na noc sedly na dřevěné ___.",
      options: ["bidlo", "bydlo"],
      correct: "bidlo",
      explain: "Tyč v kurníku je „bidlo“ (měkké i).",
    },
    {
      sentence: "Starý hradní orloj v poledne hlasitě ___ dvanáctkrát.",
      options: ["bil", "byl"],
      correct: "bil",
      explain: "Hodiny tloukly / odbíjely → „bil“ (měkké i).",
    },
    // Sada 2
    {
      sentence: "Rytíři se pokusili ___ nedobytnou kamennou pevnost.",
      options: ["dobýt", "dobít"],
      correct: "dobýt",
      explain: "Obsadit, získat bojem → „dobýt“ (tvrdé ý).",
    },
    {
      sentence: "Po jarních deštích může v potoce ___ hodně vody.",
      options: ["přibýt", "přibít"],
      correct: "přibýt",
      explain: "Zvětšit množství → „přibýt“ (tvrdé ý).",
    },
    {
      sentence: "Tesař musel pevně ___ uvolněné prkno na mostě.",
      options: ["přibít", "přibýt"],
      correct: "přibít",
      explain: "Upevnit tlučením hřebíku → „přibít“ (měkké í).",
    },
    {
      sentence: "Zámecký pán dokázal poctivou prací ___ velké bohatství.",
      options: ["nabýt", "nabít"],
      correct: "nabýt",
      explain: "Získat majetek → „nabýt“ (tvrdé ý).",
    },
    {
      sentence: "Myslivec musel před lovem opatrně ___ svou pušku.",
      options: ["nabít", "nabýt"],
      correct: "nabít",
      explain: "Vložit náboj do zbraně → „nabít“ (měkké í).",
    },
    {
      sentence: "Kde jsi ___ celé dopoledne, když jsme tě hledali?",
      options: ["byl", "bil"],
      correct: "byl",
      explain: "Tvar vyjmenovaného slova BÝT → tvrdé y.",
    },
    // Sada 3
    {
      sentence: "Kuba se snažil ___ úkol co nejrychleji a udělal chyby.",
      options: ["odbýt", "odbít"],
      correct: "odbýt",
      explain: "Udělat něco nedbale → „odbýt“ (tvrdé ý).",
    },
    {
      sentence: "Na věži kostela právě začal zvon ___ poledne.",
      options: ["odbíjet", "odbýjet"],
      correct: "odbíjet",
      explain: "Zvon tluče, oznamuje čas → měkké í.",
    },
    {
      sentence: "Na pastvě se pase velký hnědý ___.",
      options: ["býk", "bík"],
      correct: "býk",
      explain: "„býk“ je vyjmenované slovo po B.",
    },
    {
      sentence: "V maštali hlasitě řehtala mladá ___.",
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
    {
      sentence: "V kuchyni máme úplně nový dubový ___.",
      options: ["nábytek", "nábitek"],
      correct: "nábytek",
      explain: "„nábytek“ je vyjmenované slovo po B.",
    },
    // Sada 4
    {
      sentence: "Stará babička vzpomínala na své skromné ___.",
      options: ["bydlo", "bidlo"],
      correct: "bydlo",
      explain: "„bydlo“ znamená domov / živobytí (tvrdé y).",
    },
    {
      sentence: "Papoušek vesele poskakoval po svém dřevěném ___.",
      options: ["bidle", "bydle"],
      correct: "bidle",
      explain: "Tyč pro ptáky je „bidlo“ (měkké i).",
    },
    {
      sentence: "Čtením knížek můžeš ___ spoustu nových vědomostí.",
      options: ["nabýt", "nabít"],
      correct: "nabýt",
      explain: "Získat znalosti → „nabýt“ (tvrdé ý).",
    },
    {
      sentence: "Nezapomeň si na výlet ___ čelovku i powerbanku.",
      options: ["nabít", "nabýt"],
      correct: "nabít",
      explain: "Doplnit energii → „nabít“ (měkké í).",
    },
    {
      sentence: "Do tábora nám včera ___ tři noví táborníci.",
      options: ["přibyli", "přibili"],
      correct: "přibyli",
      explain: "Přišli navíc, je jich víc → tvrdé y.",
    },
    {
      sentence: "Dělníci začali ___ dřevěnou ceduli na kůl.",
      options: ["přibíjet", "přibývat"],
      correct: "přibíjet",
      explain: "Připevňovat hřebíkem → měkké í.",
    },
    // Sada 5
    {
      sentence: "Zámecký kovář silně ___ do rozžhaveného železa.",
      options: ["bil", "byl"],
      correct: "bil",
      explain: "Tloukl kladivem → „bil“ (měkké i).",
    },
    {
      sentence: "V našem domě ___ vždycky veselo, když přijede babička.",
      options: ["bývá", "bívá"],
      correct: "bývá",
      explain: "Od vyjmenovaného slova BÝT → tvrdé ý.",
    },
    {
      sentence: "Na zámku jsme obdivovali starý lidový ___.",
      options: ["obyčej", "običej"],
      correct: "obyčej",
      explain: "„obyčej“ je vyjmenované slovo po B.",
    },
    {
      sentence: "V ZOO jsme viděli mohutného amerického ___.",
      options: ["bizona", "byzona"],
      correct: "bizona",
      explain: "„bizon“ je cizí slovo s měkkým i.",
    },
    {
      sentence: "Horníci museli hluboko pod zemí ___ vzácnou rudu.",
      options: ["dobývat", "dobíjet"],
      correct: "dobývat",
      explain: "Těžit, získávat → „dobývat“ (tvrdé ý).",
    },
    {
      sentence: "Před odjezdem si ještě musím ___ baterii v tabletu.",
      options: ["dobít", "dobýt"],
      correct: "dobít",
      explain: "Doplnit energii → „dobít“ (měkké í).",
    },
    // Sada 6
    {
      sentence: "Na hodině tělocviku nám začalo srdce rychleji ___.",
      options: ["bít", "být"],
      correct: "bít",
      explain: "Srdce bije / tluče → měkké í.",
    },
    {
      sentence: "Zítra by mělo ___ hezky a svítit sluníčko.",
      options: ["být", "bít"],
      correct: "být",
      explain: "Vyjmenované slovo BÝT → tvrdé ý.",
    },
    {
      sentence: "Když si chceš ___ jistý, zkontroluj si výsledek.",
      options: ["být", "bít"],
      correct: "být",
      explain: "Vyjmenované slovo BÝT → tvrdé ý.",
    },
    {
      sentence: "Poustevník si postavil skromný ___ v lese.",
      options: ["příbytek", "příbitek"],
      correct: "příbytek",
      explain: "„příbytek“ je vyjmenované slovo / od BÝT.",
    },
    {
      sentence: "Malý chlapec byl velmi ___ a všiml si každého detailu.",
      options: ["bystrý", "bistrý"],
      correct: "bystrý",
      explain: "„bystrý“ je vyjmenované slovo po B.",
    },
    {
      sentence: "Zimní krajinu přikryl čerstvý ___ sníh.",
      options: ["bílý", "býlí"],
      correct: "bílý",
      explain: "Barva sněhu → „bílý“ (měkké í).",
    },
  ],

  /* ---------------- 2. TRUHLIČKY SLOV (třídění příbuzných slov) ---------------- */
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
      explain: "Chyták! Souvisí se slovem bílý / bílek (měkké í).",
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
    // Sada 3
    {
      word: "nábytkář",
      options: ["NÁBYTEK", "BYT", "DOBYTEK", "🚫 Chyták (I/Í)"],
      correct: "NÁBYTEK",
      explain: "„nábytkář“ je od slova NÁBYTEK.",
    },
    {
      word: "dobytče",
      options: ["DOBYTEK", "BÝK", "KOBYLA", "🚫 Chyták (I/Í)"],
      correct: "DOBYTEK",
      explain: "„dobytče“ je od slova DOBYTEK.",
    },
    {
      word: "bidlo (na slepice)",
      options: ["BYDLIT", "BYT", "OBYVATEL", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! Tyč pro slepice má měkké i.",
    },
    {
      word: "obyčejný",
      options: ["OBYČEJ", "OBYVATEL", "BYSTRÝ", "🚫 Chyták (I/Í)"],
      correct: "OBYČEJ",
      explain: "„obyčejný“ je od slova OBYČEJ.",
    },
    {
      word: "bytovka",
      options: ["BYT", "NÁBYTEK", "BYDLIT", "🚫 Chyták (I/Í)"],
      correct: "BYT",
      explain: "„bytovka“ je od slova BYT.",
    },
    {
      word: "bída",
      options: ["BÝT", "BYLINA", "BYSTRÝ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „bída“ má měkké í.",
    },
    // Sada 4
    {
      word: "zabydlet se",
      options: ["BYDLIT", "OBYČEJ", "NÁBYTEK", "🚫 Chyták (I/Í)"],
      correct: "BYDLIT",
      explain: "„zabydlet se“ je od slova BYDLIT.",
    },
    {
      word: "živobytí",
      options: ["BÝT", "DOBYTEK", "OBYVATEL", "🚫 Chyták (I/Í)"],
      correct: "BÝT",
      explain: "„živobytí“ je od slova BÝT.",
    },
    {
      word: "billiard",
      options: ["BYSTRÝ", "BYLINA", "BÝK", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! Cizí slovo „billiard“ má měkké i.",
    },
    {
      word: "bystrozraký",
      options: ["BYSTRÝ", "BÝT", "KOBYLA", "🚫 Chyták (I/Í)"],
      correct: "BYSTRÝ",
      explain: "„bystrozraký“ je od slova BYSTRÝ.",
    },
    {
      word: "neobyvatelný",
      options: ["OBYVATEL", "BYLINA", "DOBYTEK", "🚫 Chyták (I/Í)"],
      correct: "OBYVATEL",
      explain: "„neobyvatelný“ je od slova OBYVATEL.",
    },
    {
      word: "bít (bubnovat)",
      options: ["BÝT", "BYDLIT", "BYT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „bít“ (tlouct) má měkké í.",
    },
    // Sada 5
    {
      word: "dobytkářství",
      options: ["DOBYTEK", "BÝK", "OBYVATEL", "🚫 Chyták (I/Í)"],
      correct: "DOBYTEK",
      explain: "„dobytkářství“ je od slova DOBYTEK.",
    },
    {
      word: "neobyčejně",
      options: ["OBYČEJ", "BYSTRÝ", "NÁBYTEK", "🚫 Chyták (I/Í)"],
      correct: "OBYČEJ",
      explain: "„neobyčejně“ je od slova OBYČEJ.",
    },
    {
      word: "nabít (mobil)",
      options: ["BÝT", "BYDLIT", "BYT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! Doplnit energii („nabít“) má měkké í.",
    },
    {
      word: "býkovec",
      options: ["BÝK", "KOBYLA", "DOBYTEK", "🚫 Chyták (I/Í)"],
      correct: "BÝK",
      explain: "„býkovec“ je od slova BÝK.",
    },
    {
      word: "nábytkový",
      options: ["NÁBYTEK", "BYT", "OBYČEJ", "🚫 Chyták (I/Í)"],
      correct: "NÁBYTEK",
      explain: "„nábytkový“ je od slova NÁBYTEK.",
    },
    {
      word: "bílek",
      options: ["BYLINA", "BÝT", "BYSTRÝ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! Od barvy „bílý“ → měkké í.",
    },
    // Sada 6
    {
      word: "úbytek",
      options: ["BÝT", "NÁBYTEK", "DOBYTEK", "🚫 Chyták (I/Í)"],
      correct: "BÝT",
      explain: "„úbytek“ je od slova BÝT.",
    },
    {
      word: "býlí",
      options: ["BYLINA", "BÝK", "BYSTRÝ", "🚫 Chyták (I/Í)"],
      correct: "BYLINA",
      explain: "„býlí“ souvisí se slovem BYLINA.",
    },
    {
      word: "bidýlko",
      options: ["BYDLIT", "BYT", "OBYČEJ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! Od slova „bidlo“ (tyč pro ptáky) → měkké i.",
    },
    {
      word: "kobylí",
      options: ["KOBYLA", "BÝK", "DOBYTEK", "🚫 Chyták (I/Í)"],
      correct: "KOBYLA",
      explain: "„kobylí“ je od slova KOBYLA.",
    },
    {
      word: "bývalý",
      options: ["BÝT", "BYDLIT", "OBYVATEL", "🚫 Chyták (I/Í)"],
      correct: "BÝT",
      explain: "„bývalý“ je od slova BÝT.",
    },
    {
      word: "bílina",
      options: ["BYLINA", "BYSTRÝ", "OBYČEJ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „bílina“ má měkké í.",
    },
  ],

  /* ---------------- 3. HRADNÍ BLUDIŠTĚ (36 zcela unikátních dvojic!) ---------------- */
  maze: [
    // Sada 1
    {
      good: "Naši bývalí sousedé se odstěhovali do nového bytu.",
      bad: "Babička se včera přestěhovala ze svého starého bitu.",
      explain: "„bývalí“ (BÝT) i „bytu“ (BYT) mají tvrdé y.",
    },
    {
      good: "Na louce se páslo stádo strakatého dobytka.",
      bad: "Hospodář zahnal do chlívku zatoulané dobitče.",
      explain: "„dobytka“ i „dobytče“ jsou od DOBYTEK → tvrdé y.",
    },
    {
      good: "Dědeček vytesal pro slepice nové dřevěné bidlo.",
      bad: "Slepice v kurníku vyletěly na vysoké bydlo.",
      explain: "Tyč pro drůbež „bidlo“ → měkké i.",
    },
    {
      good: "Bystrá veverka bleskově vyšplhala do koruny stromu.",
      bad: "Horská bistrá říčka se klikatila hlubokým údolím.",
      explain: "„bystrá“ (BYSTRÝ) → tvrdé y.",
    },
    {
      good: "Babička nasušila na zimu voňavé léčivé byliny.",
      bad: "U starého plotu rostlo jen vysoké bílí a bodláčí.",
      explain: "„byliny“ i plevel „býlí“ mají tvrdé y.",
    },
    {
      good: "Na zimní obloze se vznášely bílé sněhové vločky.",
      bad: "Kolem hradu projel rytíř na ušlechtilém býlém koni.",
      explain: "Barva „bílý“ → měkké í.",
    },
    // Sada 2
    {
      good: "Truhlář vyrobil do zámeckého sálu dubový nábytek.",
      bad: "Před odjezdem si nezapomeň nabýt mobilní telefon.",
      explain: "„nábytek“ má tvrdé y; doplnit energii je „nabít“ (í).",
    },
    {
      good: "Na zelené louce cvrlikala malá luční kobylka.",
      bad: "U cesty stál kamenný kobilí pomník z dávných dob.",
      explain: "„kobylka“ i „kobylí“ (od KOBYLA) → tvrdé y.",
    },
    {
      good: "Obyvatelé hradu dodržovali staré podzimní obyčeje.",
      bad: "Zámecký pán dokázal dobít nedobytnou pevnost.",
      explain: "„obyvatelé“ i „dobýt“ (získat hrad) → tvrdé y.",
    },
    {
      good: "V zoologické zahradě jsme pozorovali mohutného bizona.",
      bad: "Kočí práskl koženým byčem a koně se rozjeli.",
      explain: "„bizon“ i „bičem“ mají měkké i.",
    },
    {
      good: "Na pastvině se klidně pásl silný hnědý býk.",
      bad: "V ohradě hlasitě zabučel mladý bíček.",
      explain: "„býk“ i „býček“ → tvrdé ý.",
    },
    {
      good: "Vlaštovky si pod střechou postavily nový příbytek.",
      bad: "Veverka si v dutině stromu vystlala teplý příbitek.",
      explain: "„příbytek“ → tvrdé y.",
    },
    // Sada 3
    {
      good: "Na hradě byl vyhlášen starodávný vánoční obyčej.",
      bad: "V naší vesnici se slaví jeden hezký običej.",
      explain: "„obyčej“ je vyjmenované slovo → tvrdé y.",
    },
    {
      good: "Bystřina hlasitě šuměla přes hladké kameny.",
      bad: "Přes údolí protéká dravá bistřina.",
      explain: "„bystřina“ (od BYSTRÝ) → tvrdé y.",
    },
    {
      good: "Rodina si koupila prostorný světlý byt.",
      bad: "Hledáme nový velký bit v centru města.",
      explain: "„byt“ je vyjmenované slovo → tvrdé y.",
    },
    {
      good: "Chlapec nabyl při studiu mnoho užitečných vědomostí.",
      bad: "Student chtěl nabít nové znalosti z dějepisu.",
      explain: "Získat vědomosti = „nabýt“ → tvrdé ý.",
    },
    {
      good: "Bílý papír ležel na dubovém stole.",
      bad: "Na posteli ležel nový býlý polštář.",
      explain: "Barva „bílý“ → měkké í.",
    },
    {
      good: "Místní obyvatelé nás mile přivítali.",
      bad: "Starousedlíci a obivatelé města slavili.",
      explain: "„obyvatelé“ → tvrdé y.",
    },
    // Sada 4
    {
      good: "Musíš být trpělivý a nevzdávat se.",
      bad: "Zvon na věži přestal být přesně v poledne.",
      explain: "Zvon tluče/odbíjí („bít“) → měkké í.",
    },
    {
      good: "Na louce se pásly dvě strakaté kobyly.",
      bad: "Jezdec si osedlal rychlou hnědou kobilu.",
      explain: "„kobyla“ → tvrdé y.",
    },
    {
      good: "Včera jsme v obchodě vybírali novou postel a nábytek.",
      bad: "Do nového pokoje jsme nastěhovali bílý nábitek.",
      explain: "„nábytek“ → tvrdé y.",
    },
    {
      good: "Naše kočka má bystré oči a vidí i ve tmě.",
      bad: "Sova je známá jako velmi bistrý noční lovec.",
      explain: "„bystrý“ → tvrdé y.",
    },
    {
      good: "Myslivec opatrně nabil svou starou pušku.",
      bad: "Lovec musel před výpravou nabýt zbraň.",
      explain: "Vložit náboj = „nabít“ → měkké í.",
    },
    {
      good: "Včelí úl byl plný pilného hmyzu.",
      bad: "Na zahradě včera bil velký klid.",
      explain: "Nacházel se = „byl“ → tvrdé y.",
    },
    // Sada 5
    {
      good: "Býložravci se živí výhradně trávou a listím.",
      bad: "Jelen i srnec patří mezi známé bíložravce.",
      explain: "Souvisí s BYLINA / BÝLÍ → tvrdé ý.",
    },
    {
      good: "Nesmíš odbýt svůj domácí úkol jen tak narychlo.",
      bad: "Žák chtěl úkol rychle odbít a utéct ven.",
      explain: "Odfláknout práci = „odbýt“ → tvrdé ý.",
    },
    {
      good: "Na věži odbily hodiny přesně pátou.",
      bad: "Orloj v poledne hlasitě odbyly dvanáctkrát.",
      explain: "Oznamovat čas = „odbily“ → měkké i.",
    },
    {
      good: "Tesař přibil na plot novou dřevěnou laťku.",
      bad: "Děda chtěl na zeď přibýt rodinný obraz.",
      explain: "Připevnit hřebíkem = „přibít“ → měkké í.",
    },
    {
      good: "V knihovně nám přibyly nové pohádkové knihy.",
      bad: "Do třídy nám včera přibili dva noví žáci.",
      explain: "Zvětšit množství = „přibyly“ → tvrdé y.",
    },
    {
      good: "Včelař si postavil dřevěný příbytek na kraji lesa.",
      bad: "Králík měl na zahradě nový příbitek.",
      explain: "„příbytek“ → tvrdé y.",
    },
    // Sada 6
    {
      good: "Zámecké sklepení bylo plné starého harampádí.",
      bad: "V noci v parku bilo úplné ticho.",
      explain: "Existovalo = „bylo“ → tvrdé y.",
    },
    {
      good: "Ptačí budka i bidýlko byly připraveny na jaro.",
      bad: "Kanárek seděl spokojeně na dřevěném bydýlku.",
      explain: "Tyč pro ptáky = „bidýlko“ → měkké i.",
    },
    {
      good: "Srdce mi bilo radostí z vyhrané soutěže.",
      bad: "Po běhu mi srdce bylo jako zvon.",
      explain: "Srdce tluče = „bilo“ → měkké i.",
    },
    {
      good: "V našem bytě máme nové bydliště od ledna.",
      bad: "Na úřadě jsme nahlásili změnu bidliště.",
      explain: "„bydliště“ (od BYDLIT) → tvrdé y.",
    },
    {
      good: "Bylinný čaj s medem krásně voněl po celém domě.",
      bad: "Babička nám uvařila horký bilinný čaj.",
      explain: "„bylinný“ (od BYLINA) → tvrdé y.",
    },
    {
      good: "Na obloze se objevila bílá holubice.",
      bad: "Z komína stoupal hustý býlý kouř.",
      explain: "Barva „bílý“ → měkké í.",
    },
  ],

  /* ---------------- 4. DETEKTIVNÍ LUPA (lovec chyb ve větě) ---------------- */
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
    // Sada 3
    {
      tokens: ["Koupili", "jsme", "nový", "bit."],
      errIdx: 3,
      fix: "byt.",
      explain: "„byt“ je vyjmenované slovo po B.",
    },
    {
      tokens: ["Kolem", "teče", "horská", "bistřina."],
      errIdx: 3,
      fix: "bystřina.",
      explain: "„bystřina“ (od BYSTRÝ) → tvrdé y.",
    },
    {
      tokens: ["Na", "zahradě", "roste", "bílí."],
      errIdx: 3,
      fix: "býlí.",
      explain: "Plevel „býlí“ → tvrdé ý.",
    },
    {
      tokens: ["Sedlák", "vyhnal", "ven", "dobitek."],
      errIdx: 3,
      fix: "dobytek.",
      explain: "„dobytek“ je vyjmenované slovo po B.",
    },
    {
      tokens: ["Kočí", "práskl", "koženým", "byčem."],
      errIdx: 3,
      fix: "bičem.",
      explain: "„bič“ má měkké i.",
    },
    {
      tokens: ["Děda", "nechce", "úkol", "odbít."],
      errIdx: 3,
      fix: "odbýt.",
      explain: "Udělat nedbale → „odbýt“ (tvrdé ý).",
    },
    // Sada 4
    {
      tokens: ["Veverka", "má", "teplý", "příbitek."],
      errIdx: 3,
      fix: "příbytek.",
      explain: "„příbytek“ → tvrdé y.",
    },
    {
      tokens: ["V", "noci", "bilo", "velké", "ticho."],
      errIdx: 2,
      fix: "bylo",
      explain: "Nacházelo se → „bylo“ (tvrdé y).",
    },
    {
      tokens: ["Hodiny", "právě", "odbyli", "půlnoc."],
      errIdx: 2,
      fix: "odbily",
      explain: "Hodiny odbíjejí → měkké i.",
    },
    {
      tokens: ["V", "trávě", "skáče", "kobilka."],
      errIdx: 3,
      fix: "kobylka.",
      explain: "„kobylka“ (od KOBYLA) → tvrdé y.",
    },
    {
      tokens: ["Jelen", "je", "velký", "bíložravec."],
      errIdx: 3,
      fix: "býložravec.",
      explain: "Od BYLINA / BÝLÍ → tvrdé ý.",
    },
    {
      tokens: ["V", "kléci", "je", "nové", "bydýlko."],
      errIdx: 4,
      fix: "bidýlko.",
      explain: "Od „bidlo“ (tyč) → měkké i.",
    },
    // Sada 5
    {
      tokens: ["Musíme", "nahlásit", "změnu", "bidliště."],
      errIdx: 3,
      fix: "bydliště.",
      explain: "Od BYDLIT → tvrdé y.",
    },
    {
      tokens: ["Srdce", "mi", "radostí", "bylo."],
      errIdx: 3,
      fix: "bilo.",
      explain: "Srdce tluče → měkké i.",
    },
    {
      tokens: ["Na", "hrad", "přibili", "noví", "hosté."],
      errIdx: 2,
      fix: "přibyli",
      explain: "Přišli navíc → tvrdé y.",
    },
    {
      tokens: ["Tesař", "chtěl", "přibýt", "prkno."],
      errIdx: 2,
      fix: "přibít",
      explain: "Hřebíkem → měkké í.",
    },
    {
      tokens: ["Na", "stole", "leží", "býlý", "ubrus."],
      errIdx: 3,
      fix: "bílý",
      explain: "Barva „bílý“ → měkké í.",
    },
    {
      tokens: ["Uvařili", "jsme", "bilinkový", "čaj."],
      errIdx: 2,
      fix: "bylinkový",
      explain: "Od BYLINA → tvrdé y.",
    },
    // Sada 6
    {
      tokens: ["Na", "úřadě", "je", "bývalý", "učitel."],
      errIdx: 3,
      fix: "bývalý",
      explain: "Správně! Od BÝT → tvrdé ý.",
    },
    {
      tokens: ["Mladý", "bíček", "hlasitě", "bučí."],
      errIdx: 1,
      fix: "býček",
      explain: "Od BÝK → tvrdé ý.",
    },
    {
      tokens: ["V", "dešti", "v", "sudu", "přibilo", "vody."],
      errIdx: 4,
      fix: "přibylo",
      explain: "Je jí víc → tvrdé y.",
    },
    {
      tokens: ["Kovář", "byl", "kladivem", "do", "kovadliny."],
      errIdx: 1,
      fix: "bil",
      explain: "Tloukl kladivem → měkké i.",
    },
    {
      tokens: ["Zažili", "jsme", "neobičejný", "výlet."],
      errIdx: 2,
      fix: "neobyčejný",
      explain: "Od OBYČEJ → tvrdé y.",
    },
    {
      tokens: ["Na", "louce", "stálo", "dřevěné", "obidli."],
      errIdx: 4,
      fix: "obydlí.",
      explain: "Od BYDLIT → tvrdé y.",
    },
  ],

  /* ---------------- 5. KOUZELNÁ VÁHA (hádanky) ---------------- */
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
    // Sada 3
    {
      question: "Dům nebo byt, ve kterém někdo bydlí:",
      options: ["příbytek", "příbitek", "bidlo"],
      correct: "příbytek",
      explain: "„příbytek“ souvisí s BYDLIT → tvrdé y.",
    },
    {
      question: "Doplnit energii do vybitého mobilu:",
      options: ["nabít", "nabýt", "přibýt"],
      correct: "nabít",
      explain: "Doplnit energii → „nabít“ (měkké í).",
    },
    {
      question: "Drobný zelený skákající hmyz na louce:",
      options: ["kobylka", "kobilka", "bizon"],
      correct: "kobylka",
      explain: "„kobylka“ souvisí s KOBYLA → tvrdé y.",
    },
    {
      question: "Udělat domácí úkol narychlo a nedbale:",
      options: ["odbýt", "odbít", "nabýt"],
      correct: "odbýt",
      explain: "Odfláknout práci = „odbýt“ → tvrdé ý.",
    },
    {
      question: "Samec domácího tura (krávy):",
      options: ["býk", "bík", "kobyla"],
      correct: "býk",
      explain: "„býk“ je vyjmenované slovo po B.",
    },
    {
      question: "Velmi chytrý a pohotový detektiv:",
      options: ["bystrý", "bistrý", "bílý"],
      correct: "bystrý",
      explain: "„bystrý“ je vyjmenované slovo po B.",
    },
    // Sada 4
    {
      question: "Barva čerstvého sněhu nebo mléka:",
      options: ["bílá", "býlá", "býlí"],
      correct: "bílá",
      explain: "Barva „bílá“ má měkké í.",
    },
    {
      question: "Upevnit prkno pomocí kladiva a hřebíku:",
      options: ["přibít", "přibýt", "dobýt"],
      correct: "přibít",
      explain: "Připevnit tlučením = „přibít“ → měkké í.",
    },
    {
      question: "Peníze, jídlo a věci potřebné k životu:",
      options: ["živobytí", "živobití", "bidlo"],
      correct: "živobytí",
      explain: "Souvisí se slovem BÝT → tvrdé y.",
    },
    {
      question: "Řemeslník, který vyrábí skříně a stoly:",
      options: ["nábytkář", "nábitkář", "býložravec"],
      correct: "nábytkář",
      explain: "Od NÁBYTEK → tvrdé y.",
    },
    {
      question: "Když je v potoce po dešti víc vody:",
      options: ["přibýt", "přibít", "bít"],
      correct: "přibýt",
      explain: "Zvětšit množství = „přibýt“ → tvrdé ý.",
    },
    {
      question: "Předmět, kterým kočí poháněl koně:",
      options: ["bič", "byč", "býk"],
      correct: "bič",
      explain: "„bič“ má měkké i.",
    },
    // Sada 5
    {
      question: "Člověk, který už dříve na místě pracoval:",
      options: ["bývalý", "bívalý", "bílý"],
      correct: "bývalý",
      explain: "Od BÝT → tvrdé ý.",
    },
    {
      question: "Dům s mnoha byty pro více rodin:",
      options: ["bytovka", "bitovka", "bidlo"],
      correct: "bytovka",
      explain: "Od BYT → tvrdé y.",
    },
    {
      question: "Něco vzácného, zvláštního, ne běžného:",
      options: ["neobyčejné", "neobičejné", "bílina"],
      correct: "neobyčejné",
      explain: "Od OBYČEJ → tvrdé y.",
    },
    {
      question: "Co dělají hodiny, když oznamují poledne:",
      options: ["odbít", "odbýt", "být"],
      correct: "odbít",
      explain: "Hodiny oznamují čas = „odbít“ → měkké í.",
    },
    {
      question: "Část vajíčka, která po uvaření zbělá:",
      options: ["bílek", "býlek", "bylina"],
      correct: "bílek",
      explain: "Od barvy BÍLÝ → měkké í.",
    },
    {
      question: "Mládě nebo malý býk:",
      options: ["býček", "bíček", "bizon"],
      correct: "býček",
      explain: "Od BÝK → tvrdé ý.",
    },
    // Sada 6
    {
      question: "Ostrov, na kterém nikdo nemůže žít:",
      options: ["neobyvatelný", "neobivatelný", "bystrý"],
      correct: "neobyvatelný",
      explain: "Od OBYVATEL → tvrdé y.",
    },
    {
      question: "Horký nápoj ze sušených léčivých rostlin:",
      options: ["bylinkový čaj", "bilinkový čaj", "bílý čaj"],
      correct: "bylinkový čaj",
      explain: "Od BYLINA → tvrdé y.",
    },
    {
      question: "Člověk, který má velmi ostrý zrak:",
      options: ["bystrozraký", "bistrozraký", "bílý"],
      correct: "bystrozraký",
      explain: "Od BYSTRÝ → tvrdé y.",
    },
    {
      question: "Všichni lidé žijící v jednom státě:",
      options: ["obyvatelstvo", "obivatelstvo", "dobytek"],
      correct: "obyvatelstvo",
      explain: "Od OBYVATEL → tvrdé y.",
    },
    {
      question: "Dřevěná tyčka v ptačí kleci:",
      options: ["bidýlko", "bydýlko", "bydliště"],
      correct: "bidýlko",
      explain: "Od BIDLO (tyč) → měkké i.",
    },
    {
      question: "Nepotřebný plevel na zahradě:",
      options: ["býlí", "bílí", "bílý"],
      correct: "býlí",
      explain: "Od BYLINA → tvrdé ý.",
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

  // 7. sada (index 6) = náhodný výběr 6 úloh z prvních 6 sad
  if (setIdx === RANDOM_SET_IDX) {
    return shuffle(list).slice(0, TASKS_PER_SET);
  }

  const start = setIdx * TASKS_PER_SET;
  const slice = list.slice(start, start + TASKS_PER_SET);
  return shuffle(slice.length ? slice : list.slice(0, TASKS_PER_SET));
}

function renderSetSelector(discipline) {
  const el = document.getElementById("set-selector");
  if (!el) return;
  if (discipline === "mix") {
    el.innerHTML = "";
    return;
  }
  const fixedButtons = Array.from({ length: TOTAL_FIXED_SETS }, (_, i) => i)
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

  const randomBtn = `
    <button
      type="button"
      class="set-pill-btn ${trainerState.setIdx === RANDOM_SET_IDX ? "active" : ""}"
      style="border-color: #0284c7;"
      onclick="startDiscipline('${discipline}', ${RANDOM_SET_IDX})"
    >
      🎲 Náhodný výběr
    </button>`;

  el.innerHTML = fixedButtons + randomBtn;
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
    const setLabel =
      discipline === "mix"
        ? ""
        : setIdx === RANDOM_SET_IDX
          ? " – Náhodný výběr"
          : ` – Sada ${setIdx + 1}`;
    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        event: "start_game",
        sessionId: trainerState.sessionId,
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

/* === SVG VÁHA PRO 5. KOMNATU (stejná jako v domácí aplikaci) === */
function renderTrainerScaleSvg(angle, isBalanced, rightWord) {
  return `
    <svg viewBox="0 0 560 225" class="modern-scale-svg" style="width:100%;max-width:520px;margin:0 auto;display:block;" aria-label="Rovnoramenná hradní váha">
      <defs>
        <linearGradient id="trBrassGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fde68a" />
          <stop offset="45%" stop-color="#d97706" />
          <stop offset="100%" stop-color="#78350f" />
        </linearGradient>
        <linearGradient id="trWoodBase" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#854d27" />
          <stop offset="100%" stop-color="#451a03" />
        </linearGradient>
        <radialGradient id="trWeightBag" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="70%" stop-color="#fef3c7" />
          <stop offset="100%" stop-color="#e7d3a8" />
        </radialGradient>
      </defs>
      <rect x="165" y="192" width="230" height="20" rx="10" fill="url(#trWoodBase)" stroke="#fbbf24" stroke-width="2" />
      <rect x="200" y="180" width="160" height="14" rx="7" fill="url(#trBrassGrad)" />
      <rect x="271" y="48" width="18" height="134" rx="8" fill="url(#trBrassGrad)" stroke="#78350f" stroke-width="1.5" />
      <circle cx="280" cy="40" r="13" fill="url(#trBrassGrad)" stroke="#fef3c7" stroke-width="2" />
      <polygon points="280,16 273,28 287,28" fill="${isBalanced ? "#22c55e" : "#f59e0b"}" />
      <g id="tr-scale-beam" transform="translate(280, 60) rotate(${angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
        <rect x="-185" y="-6" width="370" height="12" rx="6" fill="url(#trBrassGrad)" stroke="#78350f" stroke-width="1.5" />
        <circle cx="0" cy="0" r="11" fill="#fef3c7" stroke="#b45309" stroke-width="3" />
        <g id="tr-scale-left" transform="translate(-165, 0) rotate(${-angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
          <line x1="0" y1="0" x2="-48" y2="72" stroke="#d97706" stroke-width="2.5" />
          <line x1="0" y1="0" x2="48" y2="72" stroke="#d97706" stroke-width="2.5" />
          <path d="M-36,70 C-44,40 -26,20 -12,20 L12,20 C26,20 44,40 36,70 Z" fill="url(#trWeightBag)" stroke="#b45309" stroke-width="2" />
          <text y="49" text-anchor="middle" font-size="13" font-weight="900" fill="#78350f">Hádanka</text>
          <path d="M-56,72 Q0,88 56,72 Z" fill="url(#trBrassGrad)" stroke="#78350f" stroke-width="1.5" />
        </g>
        <g id="tr-scale-right" transform="translate(165, 0) rotate(${-angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
          <line x1="0" y1="0" x2="-48" y2="72" stroke="#d97706" stroke-width="2.5" />
          <line x1="0" y1="0" x2="48" y2="72" stroke="#d97706" stroke-width="2.5" />
          <text id="tr-scale-right-text" y="54" text-anchor="middle" font-size="13.5" font-weight="800" fill="#78350f">${rightWord}</text>
          <path d="M-56,72 Q0,88 56,72 Z" fill="url(#trBrassGrad)" stroke="#78350f" stroke-width="1.5" />
        </g>
      </g>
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
    <div class="scale-arena" style="margin: 0 auto; text-align: center;">
      <div class="scale-riddle-card" style="margin-bottom: 12px;">
        <div class="step-counter">Hádanka ke Kouzelné váze</div>
        <div class="scale-riddle-text">${task.question}</div>
      </div>
      ${renderTrainerScaleSvg(-11, false, "???")}
      <div class="trainer-options-grid" style="margin-top: 14px;">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleScaleChoice(this, '${opt}')">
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

  const beam = document.getElementById("tr-scale-beam");
  const leftPan = document.getElementById("tr-scale-left");
  const rightPan = document.getElementById("tr-scale-right");
  const rightText = document.getElementById("tr-scale-right-text");
  const angle = isOk ? 0 : 11;

  if (beam)
    beam.setAttribute("transform", `translate(280, 60) rotate(${angle})`);
  if (leftPan)
    leftPan.setAttribute("transform", `translate(-165, 0) rotate(${-angle})`);
  if (rightPan)
    rightPan.setAttribute("transform", `translate(165, 0) rotate(${-angle})`);
  if (rightText) {
    rightText.textContent = picked;
    rightText.setAttribute("fill", isOk ? "#15803d" : "#dc2626");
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
  const isRandomSet = trainerState.setIdx === RANDOM_SET_IDX;
  const nextSet = (trainerState.setIdx + 1) % TOTAL_FIXED_SETS;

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

  const nextActionBtn =
    trainerState.discipline === "mix"
      ? ""
      : isRandomSet
        ? `<button class="btn-primary" onclick="startDiscipline('${trainerState.discipline}', ${RANDOM_SET_IDX})">🎲 Další náhodný mix</button>`
        : `<button class="btn-primary" onclick="startDiscipline('${trainerState.discipline}', ${nextSet})">➡ Další sada (Sada ${nextSet + 1})</button>`;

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
        ${nextActionBtn}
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

function finishTrainer() {
  document.getElementById("trainer-menu").classList.add("hidden");
  document.getElementById("trainer-screen").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("trainer-victory").classList.remove("hidden");

  // Jméno hráče
  document.getElementById("diploma-name").textContent =
    trainerState.playerName || "Detektiv";

  // Počet hvězdiček na diplomu
  const totalStars = updateStarsBar();
  const statsEl = document.getElementById("diploma-stats");
  if (statsEl) {
    statsEl.innerHTML = `⭐ Nasbírané hvězdičky z komnat: <strong>${totalStars} / 5</strong>`;
  }

  playSuccess();
}

function backToTrainerMap() {
  document.getElementById("trainer-victory").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");
  document.getElementById("trainer-menu").classList.remove("hidden");
}
