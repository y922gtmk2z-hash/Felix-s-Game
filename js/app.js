import { BY_ID } from "./questions.js";
import * as G from "./game.js";
import { felix } from "./felix.js";
import { play, setSound, wake } from "./sound.js";

const app = document.getElementById("app");
const live = document.getElementById("live");

// ---- storage. Everything stays in this browser; the game still works without it.
const store = {
  get(key, fallback = null) {
    try { return JSON.parse(localStorage.getItem("ow." + key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem("ow." + key, JSON.stringify(value)); } catch { /* private mode or full */ }
  },
  drop(key) {
    try { localStorage.removeItem("ow." + key); } catch { /* as above */ }
  },
};
// results: { "5-easy": { level, score, passed, best, baited, marks } }
const results = store.get("results", {});
let level = store.get("level", "easy");
if (!G.LEVELS[level]) level = "easy";

let soundOn = store.get("sound", true);
setSound(soundOn);
const soundBtn = () => `<button class="line" data-act="sound">${soundOn ? "Sound on" : "Sound off"}</button>`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (x) => x.toLocaleString("en-GB");
const plural = (x, word) => `${x} ${word}${x === 1 ? "" : "s"}`;

// ---- the game in progress
// { key, day, party, seed, players, round, turn, qi, scored }
let run = null;
let screen = "home";
let clock = null; // { left, last, timer }
let dayRun = store.get("dayRun"); // { last, count, best }, see addDay
let greeted = false; // the home page flourish plays once
let shown = null; // options in the order on screen

const player = () => run.players[run.turn];
const save = () => store.set("run." + run.key, run);

function savedRun(key) {
  const r = store.get("run." + key);
  // a changed question bank can orphan a saved game
  const ok = r?.players?.every((p) => p.questions.flat().every((id) => BY_ID.has(id)));
  return ok ? r : null;
}

function show(name, html) {
  stopClock();
  screen = name;
  app.innerHTML = html;
  document.body.classList.remove("boss");
  scrollTo(0, 0);
  const h = app.querySelector("h1");
  if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
}

const backBar = `<div class="top"><button class="line" data-act="home">Back</button></div>`;

const livesHtml = (p) =>
  `<span class="lives" role="img" aria-label="${plural(p.lives, "life").replace("lifes", "lives")} left">${"●".repeat(p.lives)}<s>${"●".repeat(G.LIVES - p.lives)}</s></span>`;

const marksHtml = (marks, sizes) => `<ol class="marks">${marks.map((m, r) =>
  `<li><span>Round ${r + 1}</span>${Array.from({ length: sizes[r] }, (_, i) =>
    `<i class="${m[i] === "1" ? "y" : m[i] === "0" ? "n" : ""}"></i>`).join("")}<b class="sr">${
    m ? `${[...m].filter((c) => c === "1").length} right, ${[...m].filter((c) => c === "0").length} wrong` : "not reached"}</b></li>`).join("")}</ol>`;

// ---- home
function home() {
  run = null;
  const day = G.dayNumber();
  const key = `${day}-${level}`;
  const label = results[key] ? "See today's result" : savedRun(key) ? "Carry on with today's challenge" : "Play today's challenge";
  show("home", `
    <h1>Obviously Wrong</h1>
    <p class="by">Trick questions, made by Felix</p>
    <section class="demo" aria-label="How it works">
      ${felix("idle", "Cartoon of Felix in a sky blue football kit")}
      <h2>What does a cow drink?</h2>
      <dl><dt>Obvious answer</dt><dd><span class="strike ${greeted ? "" : "draw"}">Milk</span></dd><dt>Right answer</dt><dd>Water</dd></dl>
    </section>
    <h2>Day ${day}, ${G.dayLabel(day)}</h2>
    <p class="soft">5 rounds, 3 lives, and a boss at the end of every round.</p>
    ${dayRunHtml(day)}
    <div class="levels" role="radiogroup" aria-label="Difficulty">
      ${Object.entries(G.LEVELS).map(([id, l]) => `
        <label><input type="radio" name="level" value="${id}" ${id === level ? "checked" : ""}>
        <span>${l.name}<small>${results[`${day}-${id}`] ? `${n(results[`${day}-${id}`].score)} pts` : `${l.seconds} seconds`}</small></span></label>`).join("")}
    </div>
    <button class="go" data-act="daily" data-day="${day}" data-level="${level}">${label}</button>
    <div class="links">
      <button class="line" data-act="setup">Play together on one device</button>
      ${day > 1 ? `<button class="line" data-act="days">Past days</button>` : ""}
      ${soundBtn()}
    </div>`);
  greeted = true;
}

function dayRunHtml(today) {
  const count = G.daysInARow(dayRun, today);
  if (!count) return "";
  const played = dayRun.last >= today;
  return `<p class="dayrun"><b class="num">${count}</b> <span>${count === 1 ? "day" : "days"} in a row${
    played ? (dayRun.best > count ? `. Your best is ${dayRun.best}` : "") : `. Play today to make it ${count + 1}`}</span></p>`;
}

// ---- past days
let daysShown = 14;
function days() {
  const today = G.dayNumber();
  const list = [];
  for (let d = today - 1; d >= Math.max(1, today - daysShown); d--) list.push(d);
  show("days", `${backBar}
    <h1>Past days</h1>
    <ul class="rows days">${list.map((d) => `<li><span><strong>Day ${d}</strong><span class="soft">${G.dayLabel(d)}</span></span>
      ${Object.entries(G.LEVELS).map(([id, l]) => {
        const r = results[`${d}-${id}`];
        return `<button class="${r ? "done" : ""}" data-act="daily" data-day="${d}" data-level="${id}">${l.name}<small>${
          r ? n(r.score) : savedRun(`${d}-${id}`) ? "Carry on" : "Play"}</small></button>`;
      }).join("")}</li>`).join("")}</ul>
    ${today - daysShown > 1 ? `<button class="line" data-act="older">Show earlier days</button>` : ""}`);
}

// ---- playing together: setup
let party = store.get("party", null);
if (!Array.isArray(party) || party.length < 2) party = [{ name: "", level: "easy" }, { name: "", level: "medium" }];

function setup() {
  const saved = savedRun("party");
  const each = G.perTurn(party.length);
  show("setup", `${backBar}
    <h1>Play together</h1>
    <p style="margin-top:14px">Pass the device round. Everyone gets their own questions, difficulty and 3 lives. Highest score wins.</p>
    ${saved ? `<div class="links"><button class="line" data-act="resume-party">Carry on with your last game</button></div>` : ""}
    <ul class="rows setup">${party.map((p, i) => `<li>
      <input id="name-${i}" data-i="${i}" maxlength="16" autocomplete="off" placeholder="Player ${i + 1}" aria-label="Name of player ${i + 1}" value="${esc(p.name)}">
      <select id="level-${i}" data-i="${i}" aria-label="Difficulty for player ${i + 1}">${Object.entries(G.LEVELS).map(([id, l]) =>
        `<option value="${id}" ${id === p.level ? "selected" : ""}>${l.name}</option>`).join("")}</select>
      ${party.length > 2 ? `<button data-act="remove" data-i="${i}" aria-label="Remove player ${i + 1}">×</button>` : "<span></span>"}</li>`).join("")}</ul>
    <button class="go" data-act="party">Start, ${party.length * each * G.ROUNDS} questions</button>
    <div class="links">${party.length < G.MAX_PLAYERS ? `<button class="line" data-act="add">Add a player</button>` : ""}
      <span class="soft" style="padding:9px 0">${each} questions each per round</span></div>`);
}

function startParty() {
  store.set("party", party);
  const today = Object.keys(G.LEVELS).flatMap((l) => G.dailyQuestions(G.dayNumber(), l).flat());
  const recent = store.get("recent", []);
  const seed = Date.now() + "-" + Math.random();
  const hands = G.partyQuestions(party.map((p) => p.level), seed, [...today, ...recent]);
  store.set("recent", [...hands.flat(2), ...recent].slice(0, 120));
  run = {
    key: "party", party: true, seed, round: 0, turn: 0, qi: 0,
    players: party.map((p, i) => G.newPlayer(p.name.trim() || `Player ${i + 1}`, p.level, hands[i])),
  };
  save();
  intro();
}

function startDaily(day, lvl) {
  const key = `${day}-${lvl}`;
  if (results[key]) return dailyResult(day, lvl);
  run = savedRun(key);
  if (!run) {
    run = { key, day, party: false, seed: key, round: 0, turn: 0, qi: 0, scored: true, onTheDay: day === G.dayNumber(),
            players: [G.newPlayer("", lvl, G.dailyQuestions(day, lvl))] };
    save();
  }
  if (run.qi >= player().questions[run.round].length || player().lives <= 0) return next();
  intro();
}

// ---- before each round (or each player's turn). The clock waits here.
function intro() {
  const p = player();
  const midway = run.qi > 0;
  const standings = run.party && run.round > 0 && run.turn === firstAlive() && !midway;
  show("intro", `<div class="top"><button class="line" data-act="home">Quit</button>${
      run.party ? "" : `<span class="soft">Day ${run.day}, ${G.LEVELS[p.level].name}</span>`}</div>
    <div class="mid">
      <p class="soft">Round ${run.round + 1} of ${G.ROUNDS}: ${G.ROUND_NAMES[run.round]}</p>
      <h1 class="${run.party ? "" : "big"}">${run.party ? `Pass to ${esc(p.name)}` : `Round ${run.round + 1}`}</h1>
      <p class="stats"><span>${livesHtml(p)}</span><span class="num"><b>${n(p.score)}</b> points</span></p>
      ${run.scored === false ? `<p class="soft">Playing on for fun. Your score for the day is already set.</p>` : ""}
      <button class="go" data-act="begin">${midway ? "Carry on" : run.party ? `I'm ${esc(p.name)}, start` : "Start"}</button>
      ${standings ? `<h2 style="margin-top:36px">Scores so far</h2>${rankHtml()}` : ""}
    </div>`);
}

const firstAlive = () => run.players.findIndex((p) => p.lives > 0);
const ranked = () => [...run.players].sort((a, b) => b.score - a.score);
const rankHtml = () => `<ol class="rows rank">${ranked().map((p) =>
  `<li><span>${1 + run.players.filter((o) => o.score > p.score).length}</span><span>${esc(p.name)}${p.lives <= 0 ? ` <span class="soft">out</span>` : ""}</span><span class="num">${n(p.score)}</span></li>`).join("")}</ol>`;

// ---- a question
function question() {
  const p = player();
  const ids = p.questions[run.round];
  const q = BY_ID.get(ids[run.qi]);
  const heading = q.boss
    ? `<p class="bossline"><b>Boss question.</b> ${p.lives < G.LIVES ? "Beat it to win back a life" : `Beat it for ${G.BOSS_POINTS} extra points`}</p>`
    : "";
  shown = G.shuffle(q.options, `${run.seed}:${q.id}`);
  show("question", `
    <div class="top"><button class="line" data-act="home">Quit</button>${soundBtn()}<span class="num" id="secs"></span></div>
    <div class="timer" id="timer"><i></i></div>
    <p class="stats num"><span>${run.party ? `<b>${esc(p.name)}</b>, ` : ""}Round ${run.round + 1}, question ${run.qi + 1} of ${ids.length}</span>
      <span>${p.streak > 1 ? `Streak <b>${p.streak}</b> &nbsp; ` : ""}<b id="score">${n(p.score)}</b> &nbsp; <span id="lives">${livesHtml(p)}</span></span></p>
    ${heading}<h1 class="q">${esc(q.q)}</h1>
    <div class="opts">${shown.map((o, i) => `<button data-act="pick" data-i="${i}"><kbd aria-hidden="true">${i + 1}</kbd><span><span>${esc(o)}</span></span><span></span></button>`).join("")}</div>
    <div class="after" id="after"></div>`);
  document.body.classList.toggle("boss", q.boss);
  if (q.boss) play("boss");
  startClock(G.secondsFor(p.level, q));
}

function startClock(seconds) {
  clock = { left: seconds, total: seconds, last: performance.now() };
  clock.timer = setInterval(tick, 100);
  tick();
}
function stopClock() {
  if (clock) clearInterval(clock.timer);
  clock = null;
}
function tick() {
  const now = performance.now();
  // the clock pauses while the page is hidden, so a phone call doesn't cost a life
  if (!document.hidden) clock.left -= (now - clock.last) / 1000;
  clock.last = now;
  const left = Math.max(0, clock.left);
  const bar = document.getElementById("timer");
  bar.firstElementChild.style.transform = `scaleX(${left / clock.total})`;
  bar.classList.toggle("low", left <= 5);
  const secs = document.getElementById("secs");
  if (left > 0 && left <= 5 && secs.textContent !== String(Math.ceil(left))) play("tick");
  secs.textContent = Math.ceil(left);
  if (left <= 0) answer(null);
}
document.addEventListener("visibilitychange", () => {
  if (clock) clock.last = performance.now();
  else if (!document.hidden && screen === "home") home(); // the day may have changed
});

function answer(choice) {
  const p = player();
  const q = BY_ID.get(p.questions[run.round][run.qi]);
  const left = clock.left;
  stopClock();
  const res = G.applyAnswer(p, q, choice, left, run.round);
  run.qi++;
  save();

  app.querySelectorAll(".opts button").forEach((b, i) => {
    b.disabled = true;
    if (shown[i] === q.answer) { b.classList.add("right"); b.lastElementChild.textContent = "✓"; }
    else if (shown[i] === choice) b.children[1].firstElementChild.className = "strike draw";
  });
  document.getElementById("score").textContent = n(p.score);
  document.getElementById("lives").innerHTML = livesHtml(p);

  if (res.right) play(q.boss ? "win" : "right", p.streak);
  else play(choice === null ? "timeout" : "wrong");

  const msg = res.right && q.boss ? "Boss beaten" : res.right ? (p.streak > 2 ? `Right. ${p.streak} in a row` : "Right")
    : choice === null ? "Out of time"
    : res.baited ? "Too obvious" : "Wrong, and not even the obvious one";
  const last = p.lives <= 0 || run.qi >= p.questions[run.round].length;
  document.getElementById("after").innerHTML =
    `<div class="say"><p><span class="${res.right ? "" : "bad"}">${msg}</span><span class="num">${res.healed ? `+${res.gained} and a life back` : res.right ? `+${res.gained} points` : p.lives > 0 ? plural(p.lives, "life").replace("lifes", "lives") + " left" : "No lives left"}</span><small>${esc(q.why)}</small></p>${felix(res.right ? "yes" : "no")}</div>
     <button class="go" data-act="next">${last ? "Continue" : "Next question"}</button>`;
  live.textContent = `${msg}. ${res.right ? "" : `The answer is ${q.answer}. `}${q.why}`;
  app.querySelector("[data-act=next]").focus({ preventScroll: true });
  app.querySelector("[data-act=next]").scrollIntoView({ block: "nearest" });
}

// ---- what comes after an answer
function next() {
  const p = player();
  if (p.lives > 0 && run.qi < p.questions[run.round].length) return question();

  // this player's turn is over: find the next one still in, or the next round
  run.qi = 0;
  let { round, turn } = run;
  do {
    turn++;
    if (turn >= run.players.length) { turn = 0; round++; }
  } while (round < G.ROUNDS && run.players[turn].lives <= 0 && run.players.some((x) => x.lives > 0));

  if (round >= G.ROUNDS || run.players.every((x) => x.lives <= 0)) return finish();
  run.round = round;
  run.turn = turn;
  save();
  intro();
}

function finish() {
  store.drop("run." + run.key);
  if (run.party) return partyResult();
  const p = player();
  if (!run.scored) return playedOn();
  results[run.key] = { level: p.level, score: p.score, passed: G.roundsPassed(p), best: p.best, baited: p.baited, marks: p.marks };
  store.set("results", results);
  if (run.onTheDay) {
    dayRun = G.addDay(dayRun, run.day);
    store.set("dayRun", dayRun);
  }
  play(p.lives > 0 ? "win" : "lose");
  dailyResult(run.day, p.level);
}

// ---- endings
function dailyResult(day, lvl) {
  const r = results[`${day}-${lvl}`];
  const won = r.passed === G.ROUNDS;
  run = null;
  show("result", `<div class="top"><button class="line" data-act="home">Home</button><span class="soft">Day ${day}, ${G.LEVELS[lvl].name}</span></div>
    <div class="mid">
      <h1>${won ? "You got past all five rounds" : r.passed ? `You got past ${plural(r.passed, "round")}` : "Round 1 got you"}</h1>
      <div class="card">${marksHtml(r.marks, r.marks.map(() => G.PER_ROUND))}${felix(won ? "yes" : "no")}</div>
      <div class="facts num"><div><b>${n(r.score)}</b><span>points</span></div><div><b>${r.best}</b><span>longest streak</span></div><div><b>${r.baited}</b><span>obvious answers picked</span></div></div>
      ${day >= G.dayNumber() ? dayRunHtml(day) : ""}
      <button class="go" data-act="share" data-day="${day}" data-level="${lvl}">Share result</button>
      <div class="links" style="margin-top:6px">
        ${won ? "" : `<button class="line" data-act="play-on" data-day="${day}" data-level="${lvl}">Play on from round ${r.passed + 1}</button>`}
        ${G.dayNumber() > 1 ? `<button class="line" data-act="days">Past days</button>` : ""}
      </div>
    </div>`);
}

// Out of lives: restart from the round you were in with 3 new lives. Doesn't change the day's score.
function playOn(day, lvl) {
  const p = G.newPlayer("", lvl, G.dailyQuestions(day, lvl));
  run = { key: "play-on", day, party: false, seed: `${day}-${lvl}`, round: results[`${day}-${lvl}`].passed, turn: 0, qi: 0, scored: false, players: [p] };
  intro();
}

function playedOn() {
  const { day, round } = run;
  const p = player();
  const won = p.lives > 0;
  play(won ? "win" : "lose");
  show("result", `<div class="top"><button class="line" data-act="home">Home</button></div>
    <div class="mid">
      <h1>${won ? "You made it to the end" : `Round ${round + 1} got you`}</h1>
      <p>Your score for day ${day} stays at <b class="num">${n(results[`${day}-${p.level}`].score)}</b>.</p>
      ${won ? "" : `<button class="go" data-act="retry-round">Try round ${round + 1} again</button>`}
      <button class="line" data-act="result" data-day="${day}" data-level="${p.level}">See the day's result</button>
    </div>`);
}

function partyResult() {
  const top = ranked();
  const winners = top.filter((p) => p.score === top[0].score);
  const title = winners.length > 1 ? `${winners.map((p) => esc(p.name)).join(" and ")} draw` : `${esc(top[0].name)} wins`;
  const bait = Math.max(...run.players.map((p) => p.baited));
  const fooled = run.players.filter((p) => p.baited === bait);
  play("win");
  show("result", `<div class="top"><button class="line" data-act="home">Home</button></div>
    <div class="mid">
      <h1>${title}</h1>
      ${rankHtml()}
      <div class="say"><p>${bait ? `<span>Fooled most often: <b>${fooled.map((p) => esc(p.name)).join(", ")}</b>, with ${plural(bait, "obvious answer")}</span>` : "Nobody fell for a single obvious answer"}</p>${felix("yes")}</div>
      <button class="go" data-act="party">Play again</button>
      <button class="line" data-act="setup">Change players</button>
    </div>`);
}

async function share(btn) {
  const { day, level: lvl } = btn.dataset;
  const url = location.protocol === "https:" ? location.origin + location.pathname : "";
  const text = G.shareText(day, results[`${day}-${lvl}`], url);
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { return await navigator.share({ text }); } catch (e) { if (e.name === "AbortError") return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = "Copied, now paste it anywhere";
  } catch {
    btn.insertAdjacentHTML("afterend", `<pre>${esc(text)}</pre>`);
    btn.textContent = "Copy the text below";
    btn.disabled = true;
  }
}

// ---- input
const actions = {
  home, days, setup,
  older() { daysShown += 28; days(); },
  daily: (b) => startDaily(+b.dataset.day, b.dataset.level),
  result: (b) => dailyResult(+b.dataset.day, b.dataset.level),
  "play-on": (b) => playOn(+b.dataset.day, b.dataset.level),
  "retry-round"() {
    const { day, round } = run;
    const p = G.newPlayer("", player().level, player().questions);
    run = { ...run, day, round, turn: 0, qi: 0, players: [p] };
    intro();
  },
  add() { party.push({ name: "", level: "easy" }); setup(); document.getElementById(`name-${party.length - 1}`).focus(); },
  remove(b) { party.splice(+b.dataset.i, 1); setup(); },
  party: startParty,
  "resume-party"() {
    run = savedRun("party");
    if (player().lives <= 0 || run.qi >= player().questions[run.round].length) next(); else intro();
  },
  begin() { play("start"); question(); },
  sound() {
    soundOn = !soundOn;
    store.set("sound", soundOn);
    setSound(soundOn);
    wake();
    play("right");
    app.querySelector("[data-act=sound]").textContent = soundOn ? "Sound on" : "Sound off";
  },
  pick: (b) => clock && answer(shown[+b.dataset.i]),
  next, share,
};

app.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  wake();
  if (b && !b.disabled) actions[b.dataset.act](b);
});
app.addEventListener("input", (e) => {
  const { id, value, dataset } = e.target;
  if (e.target.name === "level") {
    level = value;
    store.set("level", level);
    const y = scrollY;
    home();
    app.querySelector("input:checked").focus({ preventScroll: true });
    scrollTo(0, y);
  } else if (id.startsWith("name-")) party[dataset.i].name = value;
  else if (id.startsWith("level-")) party[dataset.i].level = value;
  if (screen === "setup") store.set("party", party);
});
document.addEventListener("keydown", (e) => {
  wake();
  if (screen === "question" && clock && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && "1234".includes(e.key))
    answer(shown[e.key - 1]);
});

home();
