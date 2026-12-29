import test from "node:test";
import assert from "node:assert/strict";
import { TIERS, BY_ID } from "../js/questions.js";
import * as G from "../js/game.js";

const all = Object.values(TIERS).flat();

test("every question is unique and has four different options", () => {
  const plain = all.filter((q) => !q.boss);
  const bosses = all.filter((q) => q.boss);
  assert.equal(new Set(plain.map((q) => q.q)).size, plain.length);
  assert.equal(new Set(bosses.map((q) => q.answer)).size, bosses.length);
  for (const q of all) {
    assert.equal(q.options.length, 4, q.q);
    assert.ok(q.options.every((o) => o && o.length <= 60), q.q);
    assert.ok(q.why.length > 10 && q.why.length <= 92, `${q.q} ${q.why}`);
    assert.equal(new Set(q.options.map((o) => o.toLowerCase())).size, 4, q.q);
  }
});

test("a daily is 5 rounds of 5 and the same for everyone", () => {
  for (const level in G.LEVELS) {
    const a = G.dailyQuestions(9, level);
    assert.deepEqual(a.map((r) => r.length), [5, 5, 5, 5, 5]);
    assert.deepEqual(a, G.dailyQuestions(9, level));
    a.flat().forEach((id) => assert.ok(BY_ID.has(id)));
  }
});

test("no question repeats within any 14 days on the same difficulty", () => {
  for (const level in G.LEVELS)
    for (let start = 1; start < 40; start++) {
      const ids = [];
      for (let d = start; d < start + 14; d++) ids.push(...G.dailyQuestions(d, level).flat());
      assert.equal(new Set(ids).size, ids.length, `${level} from day ${start}`);
    }
});

test("day numbers follow the local calendar", () => {
  assert.equal(G.dayNumber(new Date(2026, 11, 25, 0, 1)), 1);
  assert.equal(G.dayNumber(new Date(2026, 11, 25, 23, 59)), 1);
  assert.equal(G.dayNumber(new Date(2027, 0, 1)), 8);
  assert.equal(G.dayNumber(new Date(2020, 0, 1)), 1);
  assert.match(G.dayLabel(1), /Fri.*25 Dec/);
});

test("a party never deals a question twice, whatever the group", () => {
  for (const level in G.LEVELS)
    for (let n = 2; n <= G.MAX_PLAYERS; n++) {
      const ids = G.partyQuestions(Array(n).fill(level), `s${n}`).flat(2);
      assert.equal(ids.length, n * 5 * G.perTurn(n));
      assert.ok(ids.every((id) => BY_ID.has(id)));
      assert.equal(new Set(ids).size, ids.length);
    }
});

test("a party keeps clear of today's daily questions", () => {
  const today = Object.keys(G.LEVELS).flatMap((l) => G.dailyQuestions(3, l).flat());
  const dealt = G.partyQuestions(["easy", "easy"], "x", today).flat(2);
  assert.ok(dealt.every((id) => !today.includes(id)));
});

test("every round and every party turn ends with its only boss", () => {
  const ok = (ids) => ids.map((id) => BY_ID.get(id).boss).indexOf(true) === ids.length - 1;
  for (const level in G.LEVELS) {
    assert.ok(G.dailyQuestions(4, level).every(ok));
    for (let n = 2; n <= 6; n++) assert.ok(G.partyQuestions(Array(n).fill(level), n).flat().every(ok));
  }
});

test("a boss gives a life back, but never more than three, and costs one if missed", () => {
  const p = G.newPlayer("A", "easy", G.dailyQuestions(1, "easy"));
  const boss = TIERS[4][0];
  assert.deepEqual(G.applyAnswer(p, boss, boss.answer, 40, 0), { right: true, baited: false, gained: 250, healed: false });
  assert.equal(p.lives, 3);
  G.applyAnswer(p, boss, null, 0, 0);
  assert.equal(p.lives, 2);
  assert.equal(G.applyAnswer(p, boss, boss.answer, 0, 0).healed, true);
  assert.equal(p.lives, 3);
});

test("days in a row", () => {
  let s = G.addDay(null, 5);
  s = G.addDay(s, 5);
  assert.equal(s.count, 1);
  s = G.addDay(G.addDay(s, 6), 7);
  assert.deepEqual(s, { last: 7, count: 3, best: 3 });
  assert.equal(G.daysInARow(s, 8), 3);
  assert.equal(G.daysInARow(s, 9), 0);
  assert.deepEqual(G.addDay(s, 9), { last: 9, count: 1, best: 3 });
  assert.equal(G.daysInARow(null, 5), 0);
});

test("answers change score, streak and lives", () => {
  const p = G.newPlayer("A", "medium", G.dailyQuestions(1, "medium"));
  const q = BY_ID.get(p.questions[0][0]);
  assert.equal(G.applyAnswer(p, q, q.answer, 20, 0).gained, 150);
  assert.equal(G.applyAnswer(p, q, q.answer, 0, 0).gained, 110);
  assert.equal(G.applyAnswer(p, q, q.trap, 10, 0).baited, true);
  assert.equal(G.applyAnswer(p, q, null, 0, 0).baited, false);
  assert.deepEqual([p.score, p.streak, p.best, p.lives, p.baited], [260, 0, 2, 1, 1]);
  assert.equal(p.marks[0], "1100");
});

test("a round only counts as passed if you survive it", () => {
  const p = G.newPlayer("A", "easy", G.dailyQuestions(1, "easy"));
  p.marks = ["11111", "11011", "00", "", ""]; p.lives = 0;
  assert.equal(G.roundsPassed(p), 2);
  p.marks = ["11111", "11000", "", "", ""];
  assert.equal(G.roundsPassed(p), 1);
  p.marks = ["11111", "11111", "11111", "11111", "00111"]; p.lives = 1;
  assert.equal(G.roundsPassed(p), 5);
});
