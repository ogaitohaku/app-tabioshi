"use client";
// 再投稿の下書きをこの端末に残す。中身(文字)は localStorage、元のファイルは IndexedDB に置く。
// サーバーには送らない。クリエイター名義もこの端末の中だけ(ログインはまだない)。
import { settle } from "./idb";
import { createLocalStore } from "./local-store";
import { normalizeDrafts, type RepostDraft } from "./repost";

export type CreatorProfile = { id: string; name: string; startedAt: string };

export const CREATOR_KEY = "tabioshi.creator";
export const DRAFTS_KEY = "tabioshi.repostDrafts";

export const useCreatorProfile = createLocalStore<CreatorProfile | null>(CREATOR_KEY, null, (raw) => {
  const r = raw as Partial<CreatorProfile> | null;
  return r && typeof r.id === "string" ? { id: r.id, name: typeof r.name === "string" ? r.name.slice(0, 20) : "", startedAt: String(r.startedAt ?? "") } : null;
});

export const useRepostDrafts = createLocalStore<RepostDraft[]>(DRAFTS_KEY, [], normalizeDrafts);

export function newId(len = 12) {
  const a = new Uint8Array(len);
  crypto.getRandomValues(a);
  return [...a].map((b) => (b % 36).toString(36)).join("");
}

const DB = "tabioshi-media";
const STORE = "repostFiles";

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no-idb"));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  try {
    const tx = d.transaction(STORE, mode);
    return await settle(tx, fn(tx.objectStore(STORE)));
  } finally {
    d.close();
  }
}

/** 下書きのファイルを置く。確定するまで待つ。キーは「名義:下書きID」(違う名義のファイルは読まない) */
export const putDraftFile = (owner: string, id: string, blob: Blob) => run("readwrite", (s) => s.put(blob, `${owner}:${id}`));
export const getDraftFile = (owner: string, id: string) => run<Blob | undefined>("readonly", (s) => s.get(`${owner}:${id}`) as IDBRequest<Blob | undefined>);
export const deleteDraftFile = (owner: string, id: string) => run("readwrite", (s) => s.delete(`${owner}:${id}`));
