// 下書きの保存: 端末に書けたかを正しく返す・ファイルは確定まで待つ・古い書き込みで新しいものを上書きしない
import assert from "node:assert/strict";
import { test } from "node:test";
import { createQueue, settle } from "../../src/lib/idb.ts";
import { writeLocal } from "../../src/lib/local-store.ts";

function stub() {
  const tx = { oncomplete: null, onabort: null, onerror: null, error: null } as unknown as Parameters<typeof settle>[0] & { error: unknown };
  const req = { onsuccess: null, result: "k1", error: null } as unknown as Parameters<typeof settle<string>>[1];
  const fire = (h: unknown) => (h as (e: Event) => void)?.({} as Event);
  return { tx, req, fire };
}

test("IDB: 確定(complete)して初めて成功", async () => {
  const { tx, req, fire } = stub();
  const p = settle(tx, req);
  fire(req.onsuccess);
  fire(tx.oncomplete);
  assert.equal(await p, "k1");
});

test("IDB: リクエストが成功しても、そのあと取り消し(abort)なら失敗", async () => {
  const { tx, req, fire } = stub();
  const p = settle(tx, req);
  fire(req.onsuccess);
  (tx as { error: unknown }).error = new Error("QuotaExceededError");
  fire(tx.onerror);
  fire(tx.onabort);
  await assert.rejects(p, /QuotaExceeded/);
});

test("IDB: 確定前に成功扱いしない", async () => {
  const { tx, req, fire } = stub();
  let done = false;
  settle(tx, req).then(() => (done = true), () => (done = true));
  fire(req.onsuccess);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(done, false);
});

test("書き込みの順番: 遅い古い書き込みのあとに新しい書き込みが入る(古いもので上書きしない)", async () => {
  const q = createQueue();
  const store: string[] = [];
  const slow = q(() => new Promise<void>((r) => setTimeout(() => (store.push("old"), r()), 30)));
  const fast = q(async () => void store.push("new"));
  await Promise.all([slow, fast]);
  assert.deepEqual(store, ["old", "new"]);
  // 前が失敗しても次は書く
  const failed = q(() => Promise.reject(new Error("x")));
  const after = q(async () => void store.push("after"));
  await assert.rejects(failed);
  await after;
  assert.equal(store.at(-1), "after");
});

test("文字の保存: 容量不足などで書けないと false(黙って成功扱いしない)", () => {
  const g = globalThis as { localStorage?: unknown };
  const saved = g.localStorage;
  const mem = new Map<string, string>();
  g.localStorage = { setItem: (k: string, v: string) => void mem.set(k, v) };
  assert.equal(writeLocal("a", { x: 1 }), true);
  assert.equal(mem.get("a"), '{"x":1}');
  g.localStorage = { setItem: () => { throw new DOMException("full", "QuotaExceededError"); } };
  assert.equal(writeLocal("a", { x: 2 }), false);
  g.localStorage = saved;
});
