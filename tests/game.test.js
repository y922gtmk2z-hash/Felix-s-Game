import test from "node:test";
import assert from "node:assert/strict";
import { TIERS, BY_ID } from "../js/questions.js";
import * as G from "../js/game.js";

const all = Object.values(TIERS).flat();

test("every question is unique and has four different options", () => {
  assert.equal(new Set(all.map((q) => q.q)).size, all.length);
  for (const q of all) {
    assert.equal(q.options.length, 4, q.q);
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

test("no question repeats within any 7 days on the same difficulty", () => {
  for (const level in G.LEVELS)
    for (let start = 1; start < 40; start++) {
      const ids = [];
      for (let d = start; d < start + 7; d++) ids.push(...G.dailyQuestions(d, level).flat());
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
