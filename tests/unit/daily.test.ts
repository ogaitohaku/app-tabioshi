// 「今日の3本」の選び方と、開いた日の連続の数え方を確かめる。
// 実行: npm run test:unit
import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_DAILY, normalizeDaily, pickForDay, seenToday, shownStreak, withOpen, withSeen } from "../../src/lib/daily-pick.ts";

const ids = ["a", "b", "c", "d", "e", "f"];

test("同じ日は同じ3本、次の日はちがう3本", () => {
  assert.deepEqual(pickForDay(ids, 100), pickForDay(ids, 100));
  assert.equal(pickForDay(ids, 100).length, 3);
  assert.notDeepEqual(pickForDay(ids, 100), pickForDay(ids, 101));
  assert.equal(new Set(pickForDay(ids, 7)).size, 3);
});

test("動画が3本より少なければ、あるだけ(重ならない)", () => {
  assert.deepEqual(pickForDay(["a", "b"], 5).sort(), ["a", "b"]);
  assert.deepEqual(pickForDay([], 5), []);
});

test("開いた日の連続: 同じ日は1回、昨日も開いていれば伸びる、空いたら1から", () => {
  const d1 = withOpen(EMPTY_DAILY, "2026-11-28", "2026-11-27");
  assert.equal(d1.streak, 1);
  assert.equal(withOpen(d1, "2026-11-28", "2026-11-27"), d1);
  const d2 = withOpen(d1, "2026-11-29", "2026-11-28");
  assert.equal(d2.streak, 2);
  assert.equal(d2.best, 2);
  const d3 = withOpen(d2, "2026-12-05", "2026-12-04");
  assert.equal(d3.streak, 1);
  assert.equal(d3.best, 2);
  assert.equal(shownStreak(d2, "2026-11-30", "2026-11-29"), 2);
  assert.equal(shownStreak(d2, "2026-12-01", "2026-11-30"), 0);
});

test("見た印は日付が変わると空から", () => {
  const a = withSeen(EMPTY_DAILY, "2026-11-29", "a");
  const b = withSeen(a, "2026-11-29", "b");
  assert.equal(withSeen(b, "2026-11-29", "a"), b);
  assert.equal(seenToday(b, "2026-11-29", ["a", "b", "c"]), 2);
  assert.equal(seenToday(b, "2026-11-30", ["a", "b", "c"]), 0);
  assert.deepEqual(withSeen(b, "2026-11-30", "c").seen, ["c"]);
});

test("崩れた保存内容は捨てずに直す", () => {
  assert.deepEqual(normalizeDaily(null), EMPTY_DAILY);
  const n = normalizeDaily({ last: "2026-11-29", streak: 3, best: 1, seenDay: "bad", seen: ["a", "a", 3] });
  assert.equal(n.best, 3);
  assert.equal(n.seenDay, null);
  assert.deepEqual(n.seen, ["a"]);
});
