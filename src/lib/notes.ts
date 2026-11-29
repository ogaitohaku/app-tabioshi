// 旅ノート。旅ごとに、行った絶景・泊まった宿・寄ったお店を、日付・ひとこと・評価で残す。
// 端末の中だけに保存する(ログイン機能を入れたら、OGA共通IDでサーバーへ移す)。
// 共有はリンクの # の後ろに中身を入れて渡す(# の後ろはサーバーへ送られない)。
// 共有に入れるもの: ノートの題・タビオシに載っている場所・月まで(日にちは入れない)・ひとこと・評価。
// 共有に入れないもの: 自分で入力した場所(自宅や宿の近くが分かってしまうため)・日にち・時刻・位置情報・写真。
// このファイルは画面や端末の保存に関わらない計算だけを置く(テストしやすいように)。
import type { PlaceCategory } from "@/data/types";

export type NoteEntry = {
  id: string;
  /** タビオシに載っている場所。手入力のときは無い */
  placeId?: string;
  /** 手入力の場所の名前(共有には入れない) */
  name?: string;
  category: PlaceCategory;
  /** 行った日(YYYY-MM-DD)。時刻は持たない */
  date: string;
  memo: string;
  /** 0 = 評価なし、1〜5 */
  rating: number;
};

export type TripNote = {
  id: string;
  title: string;
  /** 作った日(YYYY-MM-DD) */
  createdAt: string;
  entries: NoteEntry[];
};

export type NotesStore = { v: 1; notes: TripNote[] };

export const NOTE_LIMITS = { notes: 30, entries: 60, title: 30, name: 30, memo: 140, shareEntries: 40 } as const;
export const DEFAULT_NOTE_TITLE = "旅ノート";
export const EMPTY_NOTES: NotesStore = { v: 1, notes: [] };

const CATS: PlaceCategory[] = ["spot", "stay", "food", "gift"];
const isCat = (c: unknown): c is PlaceCategory => typeof c === "string" && (CATS as string[]).includes(c);
const isYmd = (s: unknown): s is string => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);
const isYm = (s: unknown): s is string => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const isId = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9-]{1,40}$/.test(s);

/** 制御文字を除いて、前後の空白を取り、長さを切る */
export const clean = (s: unknown, max: number) =>
  typeof s === "string"
    ? s
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .trim()
        .slice(0, max)
    : "";

const rating = (r: unknown) => (typeof r === "number" && Number.isInteger(r) && r >= 0 && r <= 5 ? r : 0);

export function newId() {
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return [...a]
    .map((b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 10);
}

function normalizeEntry(raw: unknown): NoteEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isId(r.id) || !isCat(r.category) || !isYmd(r.date)) return null;
  const placeId = isId(r.placeId) ? r.placeId : undefined;
  const name = clean(r.name, NOTE_LIMITS.name);
  if (!placeId && !name) return null;
  const e: NoteEntry = { id: r.id, category: r.category, date: r.date, memo: clean(r.memo, NOTE_LIMITS.memo), rating: rating(r.rating) };
  if (placeId) e.placeId = placeId;
  else e.name = name;
  return e;
}

/** 端末に残した中身を確かめて、いまの形に直す。読めない項目だけを外し、ほかは残す */
export function normalizeNotes(raw: unknown): NotesStore {
  if (!raw || typeof raw !== "object") return EMPTY_NOTES;
  const list = (raw as Record<string, unknown>).notes;
  if (!Array.isArray(list)) return EMPTY_NOTES;
  const notes: TripNote[] = [];
  for (const n of list) {
    if (!n || typeof n !== "object") continue;
    const r = n as Record<string, unknown>;
    if (!isId(r.id) || notes.some((x) => x.id === r.id)) continue;
    const entries = (Array.isArray(r.entries) ? r.entries : []).map(normalizeEntry).filter((e): e is NoteEntry => Boolean(e));
    notes.push({
      id: r.id,
      title: clean(r.title, NOTE_LIMITS.title) || DEFAULT_NOTE_TITLE,
      createdAt: isYmd(r.createdAt) ? r.createdAt : (entries[0]?.date ?? "2026-01-01"),
      entries: entries.slice(0, NOTE_LIMITS.entries),
    });
    if (notes.length >= NOTE_LIMITS.notes) break;
  }
  return { v: 1, notes };
}

/** 行った日の順(同じ日は書いた順) */
export const sortedEntries = (note: TripNote) =>
  note.entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.date.localeCompare(b.e.date) || a.i - b.i)
    .map((x) => x.e);

/** 旅の期間の表示(例: 2026年11月 / 2026年11月〜12月)。日にちは出さない */
export function monthRange(dates: string[]) {
  const ms = [...new Set(dates.map((d) => d.slice(0, 7)))].sort();
  if (!ms.length) return "";
  const f = (ym: string) => `${ym.slice(0, 4)}年${Number(ym.slice(5, 7))}月`;
  const a = ms[0];
  const b = ms[ms.length - 1];
  if (a === b) return f(a);
  return a.slice(0, 4) === b.slice(0, 4) ? `${f(a)}〜${Number(b.slice(5, 7))}月` : `${f(a)}〜${f(b)}`;
}

/* ───────── 共有 ───────── */

/** 共有リンクに入る1件。場所はタビオシに載っている場所だけ。日付は月まで */
export type SharedEntry = { p: string; m: string; t: string; r: number };
export type SharedNote = { v: 1; title: string; e: SharedEntry[] };

/** 共有に入れる形にする。手入力の場所・日にち・ノートのIDは入れない */
export function toShared(note: TripNote): SharedNote {
  return {
    v: 1,
    title: note.title,
    e: sortedEntries(note)
      .filter((e): e is NoteEntry & { placeId: string } => Boolean(e.placeId))
      .slice(0, NOTE_LIMITS.shareEntries)
      .map((e) => ({ p: e.placeId, m: e.date.slice(0, 7), t: e.memo, r: e.rating })),
  };
}

/** 共有に入らない件数(手入力の場所) */
export const privateCount = (note: TripNote) => note.entries.filter((e) => !e.placeId).length;

function toBase64Url(text: string) {
  let bin = "";
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export const encodeShared = (s: SharedNote) => toBase64Url(JSON.stringify(s));

/** 受け取ったリンクの中身を確かめる。形が崩れていれば null。日にちや手入力の場所が混ざっていても読まない */
export function decodeShared(s: string): SharedNote | null {
  try {
    const r = JSON.parse(fromBase64Url(s)) as Record<string, unknown>;
    if (!r || r.v !== 1 || !Array.isArray(r.e)) return null;
    const e: SharedEntry[] = [];
    for (const x of r.e.slice(0, NOTE_LIMITS.shareEntries)) {
      if (!x || typeof x !== "object") continue;
      const y = x as Record<string, unknown>;
      if (!isId(y.p) || !isYm(y.m)) continue;
      e.push({ p: y.p, m: y.m, t: clean(y.t, NOTE_LIMITS.memo), r: rating(y.r) });
    }
    return { v: 1, title: clean(r.title, NOTE_LIMITS.title) || DEFAULT_NOTE_TITLE, e };
  } catch {
    return null;
  }
}

/** ページのURLの # 部分から共有の文字列を取り出す(#n=...) */
export function noteParam(hash: string) {
  const m = /(?:^#|&)n=([A-Za-z0-9_-]+)/.exec(hash);
  return m ? m[1] : null;
}

/* ───────── 書き換え(元のデータは変えずに、新しい中身を返す) ───────── */

export function withNewNote(store: NotesStore, title: string, today: string, id = newId()): { store: NotesStore; id: string } {
  const note: TripNote = { id, title: clean(title, NOTE_LIMITS.title) || DEFAULT_NOTE_TITLE, createdAt: today, entries: [] };
  return { store: { v: 1, notes: [note, ...store.notes].slice(0, NOTE_LIMITS.notes) }, id };
}

export type EntryInput = Omit<NoteEntry, "id">;

/** 1件足す。上限に達していたら足さずに null */
export function withEntry(store: NotesStore, noteId: string, input: EntryInput, id = newId()): NotesStore | null {
  const entry = normalizeEntry({ ...input, id });
  if (!entry) return null;
  let added = false;
  const notes = store.notes.map((n) => {
    if (n.id !== noteId || n.entries.length >= NOTE_LIMITS.entries) return n;
    added = true;
    return { ...n, entries: [...n.entries, entry] };
  });
  return added ? { v: 1, notes } : null;
}

export function withoutEntry(store: NotesStore, noteId: string, entryId: string): NotesStore {
  return { v: 1, notes: store.notes.map((n) => (n.id === noteId ? { ...n, entries: n.entries.filter((e) => e.id !== entryId) } : n)) };
}

export function withTitle(store: NotesStore, noteId: string, title: string): NotesStore {
  return { v: 1, notes: store.notes.map((n) => (n.id === noteId ? { ...n, title: clean(title, NOTE_LIMITS.title) || DEFAULT_NOTE_TITLE } : n)) };
}

export function withoutNote(store: NotesStore, noteId: string): NotesStore {
  return { v: 1, notes: store.notes.filter((n) => n.id !== noteId) };
}

/** 最近(今日・昨日)書いた記録がある = 旅の最中の目安 */
export const recentNote = (store: NotesStore, days: string[]) => store.notes.find((n) => n.entries.some((e) => days.includes(e.date)));
