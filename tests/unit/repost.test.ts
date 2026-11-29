// 再投稿の下書き: ファイル・元URL・重複・足りない項目・他人の下書き・送信(未接続)を確かめる。
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkFile,
  checkSourceUrl,
  duplicatesOf,
  emptyDraft,
  FILE_STATUS_MESSAGE,
  normalizeDrafts,
  openDraft,
  problemsOf,
  REPOST_LIMITS,
  submitRepost,
  type RepostDraft,
} from "../../src/lib/repost.ts";

const ready = (over: Partial<RepostDraft> = {}): RepostDraft => ({
  ...emptyDraft("d1", "me"),
  file: { name: "a.mp4", type: "video/mp4", size: 1000, kind: "video" },
  sourceUrl: "https://www.tiktok.com/@tabi/video/123",
  description: "小樽の夜",
  placeIds: ["otaru-canal"],
  rights: { own: true, music: true, people: true, privacy: true },
  ...over,
});

test("ファイル: 形式・容量・空を確かめる(種類が空なら拡張子で判断)", () => {
  assert.equal(checkFile({ name: "a.mp4", type: "video/mp4", size: 10 }).ok, true);
  assert.equal(checkFile({ name: "a.MOV", type: "", size: 10 }).ok, true);
  assert.equal(checkFile({ name: "a.gif", type: "image/gif", size: 10 }).ok, false);
  assert.equal(checkFile({ name: "a.pdf", type: "application/pdf", size: 10 }).ok, false);
  assert.equal(checkFile({ name: "a.mp4", type: "video/mp4", size: 0 }).ok, false);
  const big = checkFile({ name: "a.mp4", type: "video/mp4", size: REPOST_LIMITS.videoBytes + 1 });
  assert.equal(big.ok, false);
  assert.match((big as { error: string }).error, /200MBまで/);
  assert.equal(checkFile({ name: "a.jpg", type: "image/jpeg", size: REPOST_LIMITS.imageBytes + 1 }).ok, false);
  assert.equal(checkFile({ name: "a.jpg", type: "image/jpeg", size: REPOST_LIMITS.imageBytes }).ok, true);
});

test("元URL: 3つのSNSの作品1本だけ。https のみ。アカウントのトップは不可", () => {
  assert.equal(checkSourceUrl("").ok, false);
  assert.equal(checkSourceUrl("tiktok").ok, false);
  assert.equal(checkSourceUrl("http://www.tiktok.com/@a/video/1").ok, false);
  assert.equal(checkSourceUrl("https://example.com/v/1").ok, false);
  assert.equal(checkSourceUrl("https://www.instagram.com/").ok, false);
  const t = checkSourceUrl("https://www.tiktok.com/@a/video/1?lang=ja");
  assert.ok(t.ok && t.source.platform === "tiktok" && t.source.normalized === "tiktok.com/@a/video/1");
  const y1 = checkSourceUrl("https://youtu.be/AbC123");
  const y2 = checkSourceUrl("https://www.youtube.com/watch?v=AbC123&t=10");
  const y3 = checkSourceUrl("https://m.youtube.com/shorts/AbC123");
  assert.ok(y1.ok && y2.ok && y3.ok && y1.source.normalized === y2.source.normalized && y2.source.normalized === y3.source.normalized);
});

test("重複: 書き方が違っても同じ作品なら見つける。自分自身は除く", () => {
  const others = [
    { id: "d1", url: "https://www.tiktok.com/@a/video/1", label: "自分" },
    { id: "d2", url: "https://tiktok.com/@a/video/1/", label: "あなたの別の下書き" },
    { id: "d3", url: "https://tiktok.com/@a/video/2", label: "別" },
  ];
  const d = duplicatesOf("https://m.tiktok.com/@a/video/1?x=1", others, "d1");
  assert.deepEqual(
    d.map((x) => x.id),
    ["d2"],
  );
  assert.deepEqual(duplicatesOf("not a url", others), []);
});

test("足りない項目: 添付なし・URLだけ・権利の未回答では確認へ進めない", () => {
  assert.deepEqual(problemsOf(ready(), "ready"), []);
  assert.deepEqual(
    problemsOf(ready({ file: null }), "ready").map((p) => p.field),
    ["file"],
  );
  const urlOnly = { ...emptyDraft("x", "me"), sourceUrl: "https://www.tiktok.com/@a/video/1" };
  assert.deepEqual(
    problemsOf(urlOnly, "ready").map((p) => p.field),
    ["file", "description", "placeIds", "rights"],
  );
  assert.deepEqual(
    problemsOf(ready({ rights: { own: true, music: false, people: true, privacy: true } }), "ready").map((p) => p.field),
    ["rights"],
  );
  assert.deepEqual(
    problemsOf(ready({ description: "あ".repeat(REPOST_LIMITS.description + 1) }), "ready").map((p) => p.field),
    ["description"],
  );
});

const blob = new Blob([new Uint8Array(1000)], { type: "video/mp4" });

test("送信: 窓口が未接続なので成功を返さない。他人名義・不足は送らない", async () => {
  assert.deepEqual(await submitRepost(ready(), "me", blob, 0), { ok: false, code: "not_connected" });
  assert.deepEqual(await submitRepost(ready(), "someone", blob, 0), { ok: false, code: "forbidden" });
  assert.deepEqual(await submitRepost(ready({ file: null }), "me", blob, 0), { ok: false, code: "invalid" });
  // 記録だけあって本体がない・大きさが違う → 送らない
  assert.deepEqual(await submitRepost(ready(), "me", null, 0), { ok: false, code: "invalid" });
  assert.deepEqual(await submitRepost(ready(), "me", new Blob([new Uint8Array(5)]), 0), { ok: false, code: "invalid" });
});

test("ファイル本体: 記録だけでは確認へ進めない(復元中・欠落・保存失敗・読み戻し失敗を分けて伝える)", () => {
  for (const st of ["restoring", "saving", "missing", "save_failed", "read_failed"] as const) {
    const ps = problemsOf(ready(), st);
    assert.deepEqual(ps.map((p) => p.field), ["file"], st);
    assert.equal(ps[0].message, FILE_STATUS_MESSAGE[st]);
  }
  assert.equal(new Set(Object.values(FILE_STATUS_MESSAGE)).size, 5);
});

test("他人の下書き: 中身を返さない。読み込みで崩れた項目だけ外す", () => {
  const list = normalizeDrafts([ready(), { ...ready(), id: "d2", owner: "other" }, { v: 2, id: "x" }, null, "x"]);
  assert.equal(list.length, 2);
  assert.equal(openDraft(list, "d1", "me").ok, true);
  assert.deepEqual(openDraft(list, "d2", "me"), { ok: false, reason: "forbidden" });
  assert.deepEqual(openDraft(list, "zz", "me"), { ok: false, reason: "missing" });
});
