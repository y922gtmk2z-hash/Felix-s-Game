// Pure game rules: no DOM, no storage, so they can be tested with `npm test`.
import { TIERS } from "./questions.js";

export const ROUNDS = 5;
export const PER_ROUND = 5;
export const LIVES = 3;
export const MAX_PLAYERS = 6;

export const BOSS_SECONDS = 10; // extra time, as there is more to read
export const BOSS_POINTS = 100;

// Seconds per question, and which tier each question comes from, round by round.
// The last question of every round is a boss: tier 4 is gentle, tier 5 is hard.
export const LEVELS = {
  easy:   { name: "Easy",   seconds: 30, mix: [[1,1,1,1,4], [1,1,1,2,4], [1,1,1,2,4], [1,1,2,2,4], [1,2,2,2,4]] },
  medium: { name: "Medium", seconds: 20, mix: [[1,1,2,2,4], [1,2,2,2,4], [2,2,2,2,5], [2,2,2,3,5], [2,3,3,3,5]] },
  hard:   { name: "Hard",   seconds: 15, mix: [[2,2,2,3,5], [2,2,3,3,5], [2,3,3,3,5], [2,3,3,3,5], [3,3,3,3,5]] },
};

export const ROUND_NAMES = ["Warm-up", "Getting sly", "Second-guess yourself", "Trust nothing", "Obviously wrong"];

// ---- seeded randomness: the same seed gives everyone the same shuffle
export function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, seed) {
  const a = [...list];
  const rand = rng(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---- days. Day 1 is 25 December 2026, by the player's own calendar.
const DAY_MS = 86400000;
const FIRST_DAY = Date.UTC(2026, 11, 25);

export const dayNumber = (d = new Date()) =>
  Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST_DAY) / DAY_MS) + 1);

export const dayLabel = (n) =>
  new Date(FIRST_DAY + (n - 1) * DAY_MS).toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
  });

// ---- choosing questions. Both return 5 rounds of question ids.

// Walks through a fixed shuffle of each tier, so a question only comes back
// once every other question in that tier has been used.
export function dailyQuestions(day, level) {
  const { mix } = LEVELS[level];
  const next = {};
  for (const tier of Object.keys(TIERS).map(Number)) {
    const pool = shuffle(TIERS[tier], `${level}-${tier}`);
    const perDay = mix.flat().filter((t) => t === tier).length;
    let i = (day - 1) * perDay;
    next[tier] = () => pool[i++ % pool.length].id;
  }
  return mix.map((round) => round.map((tier) => next[tier]()));
}

// Fewer questions each as the group grows. Every turn still ends with a boss.
export const perTurn = (players) => (players <= 2 ? 5 : players === 3 ? 4 : 3);
const SLOTS = { 5: [0, 1, 2, 3, 4], 4: [0, 2, 3, 4], 3: [0, 3, 4] };

// No question is dealt twice in a game. Ids in `avoid` are used only as a last resort.
export function partyQuestions(levels, seed, avoid = []) {
  const skip = new Set(avoid);
  const deck = {};
  for (const tier of Object.keys(TIERS)) {
    const pool = shuffle(TIERS[tier], `${seed}-${tier}`).map((q) => q.id);
    deck[tier] = [...pool.filter((id) => !skip.has(id)), ...pool.filter((id) => skip.has(id))];
  }
  const slots = SLOTS[perTurn(levels.length)];
  const hands = levels.map(() => []);
  for (let r = 0; r < ROUNDS; r++) {
    levels.forEach((level, p) => {
      hands[p].push(slots.map((s) => deck[LEVELS[level].mix[r][s]].shift()));
    });
  }
  return hands;
}

// ---- a player and what one answer does to them
export const newPlayer = (name, level, questions) => ({
  name, level, questions, lives: LIVES, score: 0, streak: 0, best: 0, baited: 0,
  marks: questions.map(() => ""), // one string per round: 1 right, 0 wrong
});

export const secondsFor = (level, question) => LEVELS[level].seconds + (question.boss ? BOSS_SECONDS : 0);

export const points = (secondsLeft, seconds, streak) =>
  100 + Math.round((50 * Math.max(0, secondsLeft)) / seconds) + 10 * Math.min(streak - 1, 10);

// `choice` is the option picked, or null when time ran out. Changes the player.
export function applyAnswer(player, question, choice, secondsLeft, round) {
  const right = choice === question.answer;
  player.marks[round] += right ? "1" : "0";
  if (!right) {
    player.lives--;
    player.streak = 0;
    const baited = choice === question.trap;
    if (baited) player.baited++;
    return { right, baited, gained: 0, healed: false };
  }
  player.streak++;
  player.best = Math.max(player.best, player.streak);
  const gained = points(secondsLeft, secondsFor(player.level, question), player.streak) + (question.boss ? BOSS_POINTS : 0);
  player.score += gained;
  const healed = question.boss && player.lives < LIVES;
  if (healed) player.lives++;
  return { right, baited: false, gained, healed };
}

// Rounds got through: all its questions answered. Losing the last life on a
// round's final question doesn't count as getting past it.
export function roundsPassed(player) {
  const played = player.marks.filter((m) => m).length;
  const full = player.marks.filter((m, r) => m.length === player.questions[r].length).length;
  return player.lives <= 0 && full === played ? full - 1 : full;
}

// ---- days in a row. `s` is { last, count, best }; only a challenge started on
// its own day counts, so catching up on past days doesn't.
export function addDay(s, day) {
  if (s && day <= s.last) return s;
  const count = s && day === s.last + 1 ? s.count + 1 : 1;
  return { last: day, count, best: Math.max(count, s?.best ?? 0) };
}
// yesterday's run is still alive until today ends
export const daysInARow = (s, today) => (s && s.last >= today - 1 ? s.count : 0);

export function shareText(day, result, url) {
  const rows = result.marks
    .filter((m) => m)
    .map((m) => [...m].map((c) => (c === "1" ? "⬜" : "🟥")).join(""));
  const line = `${result.passed} of ${ROUNDS} rounds, ${result.score.toLocaleString("en-GB")} points`;
  return [`Obviously Wrong, day ${day} (${LEVELS[result.level].name})`, line, ...rows, url].filter(Boolean).join("\n");
}
