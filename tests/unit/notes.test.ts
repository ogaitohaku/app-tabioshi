// 旅ノートの中身と、共有リンクに入るもの・入らないものを確かめる。
// 実行: npm run test:unit
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  decodeShared,
  encodeShared,
  EMPTY_NOTES,
  monthRange,
  NOTE_LIMITS,
  noteParam,
  normalizeNotes,
  privateCount,
  recentNote,
  sortedEntries,
  toShared,
  withEntry,
  withNewNote,
  withoutEntry,
  withoutNote,
  withTitle,
} from "../../src/lib/notes.ts";

const made = withNewNote(EMPTY_NOTES, "  冬の別府  ", "2026-11-28", "note1");
const s1 = withEntry(made.store, "note1", { placeId: "beppu-ryokan", category: "stay", date: "2026-11-29", memo: "露天が最高", rating: 5 }, "e1")!;
const s2 = withEntry(s1, "note1", { name: "駅前の足湯(自宅の近く)", category: "spot", date: "2026-11-28", memo: "", rating: 0 }, "e2")!;
const s3 = withEntry(s2, "note1", { placeId: "beppu-pudding", category: "food", date: "2026-12-01", memo: "", rating: 4 }, "e3")!;
const note = s3.notes[0];

test("ノートを作ると先頭に入り、題は前後の空白を取る", () => {
  assert.equal(made.id, "note1");
  assert.equal(note.title, "冬の別府");
  assert.equal(note.entries.length, 3);
});

test("記録は行った日の順に並ぶ(同じ日は書いた順)", () => {
  assert.deepEqual(
    sortedEntries(note).map((e) => e.id),
    ["e2", "e1", "e3"],
  );
});

test("場所も名前もない記録・日付の形がおかしい記録は足さない", () => {
  assert.equal(withEntry(s3, "note1", { category: "spot", date: "2026-11-29", memo: "", rating: 0 }), null);
  assert.equal(withEntry(s3, "note1", { placeId: "x", category: "spot", date: "2026/11/29", memo: "", rating: 0 }), null);
  assert.equal(withEntry(s3, "nope", { placeId: "x", category: "spot", date: "2026-11-29", memo: "", rating: 0 }), null);
});

test("1冊の上限を超えては足さない", () => {
  let s = withNewNote(EMPTY_NOTES, "", "2026-11-29", "big").store;
  for (let i = 0; i < NOTE_LIMITS.entries; i++) s = withEntry(s, "big", { placeId: "p", category: "spot", date: "2026-11-29", memo: "", rating: 0 }, `e${i}`)!;
  assert.equal(s.notes[0].entries.length, NOTE_LIMITS.entries);
  assert.equal(s.notes[0].title, "旅ノート");
  assert.equal(withEntry(s, "big", { placeId: "p", category: "spot", date: "2026-11-29", memo: "", rating: 0 }), null);
});

test("共有には、手入力の場所・日にち・ノートIDが入らない", () => {
  const shared = toShared(note);
  assert.equal(shared.e.length, 2);
  assert.deepEqual(shared.e[0], { p: "beppu-ryokan", m: "2026-11", t: "露天が最高", r: 5 });
  assert.equal(privateCount(note), 1);
  const raw = JSON.stringify(shared);
  assert.ok(!raw.includes("足湯"));
  assert.ok(!raw.includes("2026-11-29"));
  assert.ok(!raw.includes("note1"));
});

test("共有リンクは日本語を含めて往復できる", () => {
  const enc = encodeShared(toShared(note));
  assert.match(enc, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeShared(enc), toShared(note));
  assert.equal(noteParam(`#n=${enc}`), enc);
  assert.equal(noteParam("#p=abc"), null);
});

test("壊れた共有リンク・日にちや手入力を混ぜたリンクは読まない/取り除く", () => {
  assert.equal(decodeShared("@@@"), null);
  assert.equal(decodeShared(Buffer.from(JSON.stringify({ v: 2, e: [] })).toString("base64url")), null);
  const sneaky = Buffer.from(
    JSON.stringify({ v: 1, title: "x", e: [{ p: "a", m: "2026-11-29", t: "", r: 1 }, { name: "家", m: "2026-11", t: "", r: 1 }, { p: "b", m: "2026-11", t: "ok", r: 9, at: "12:00" }] }),
  ).toString("base64url");
  assert.deepEqual(decodeShared(sneaky)?.e, [{ p: "b", m: "2026-11", t: "ok", r: 0 }]);
});

test("端末の中身が崩れていても、読める分だけ残す", () => {
  const raw = {
    notes: [
      note,
      { id: "note1", title: "重複", entries: [] },
      { id: "BAD ID", entries: [] },
      { id: "n2", title: "", entries: [{ id: "x", category: "spot", date: "2026-02-30x", memo: "" }, { id: "y", category: "boat", date: "2026-11-01", name: "a" }] },
    ],
  };
  const n = normalizeNotes(raw);
  assert.deepEqual(
    n.notes.map((x) => x.id),
    ["note1", "n2"],
  );
  assert.equal(n.notes[0].entries.length, 3);
  assert.equal(n.notes[1].title, "旅ノート");
  assert.equal(n.notes[1].entries.length, 0);
  assert.deepEqual(normalizeNotes("x"), EMPTY_NOTES);
  assert.deepEqual(normalizeNotes(null), EMPTY_NOTES);
});

test("題の変更・記録とノートの削除", () => {
  assert.equal(withTitle(s3, "note1", "春の旅").notes[0].title, "春の旅");
  assert.equal(withoutEntry(s3, "note1", "e2").notes[0].entries.length, 2);
  assert.equal(withoutNote(s3, "note1").notes.length, 0);
});

test("期間の表示は月まで", () => {
  assert.equal(monthRange(["2026-11-28", "2026-11-29"]), "2026年11月");
  assert.equal(monthRange(["2026-11-28", "2026-12-01"]), "2026年11月〜12月");
  assert.equal(monthRange(["2026-12-30", "2027-01-02"]), "2026年12月〜2027年1月");
  assert.equal(monthRange([]), "");
});

test("今日・昨日の記録があるノートを「旅の最中」とみる", () => {
  assert.equal(recentNote(s3, ["2026-11-29", "2026-11-28"])?.id, "note1");
  assert.equal(recentNote(s3, ["2026-10-01"]), undefined);
});
