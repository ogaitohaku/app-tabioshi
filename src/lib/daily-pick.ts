// 「今日の3本」と「開いた日の連続」。画面や端末の保存に関わらない計算だけを置く(テストしやすいように)。

/** 1日に出す本数。延々と見続ける作りにしないため、少ない本数で区切る */
export const TODAY_COUNT = 3;

/** 日付の通し番号から、その日の動画を選ぶ。同じ日は同じ並び、毎日少しずつずれる */
export function pickForDay<T>(items: readonly T[], dayNo: number, count = TODAY_COUNT): T[] {
  if (!items.length) return [];
  const n = Math.min(count, items.length);
  const start = (((dayNo * n) % items.length) + items.length) % items.length;
  return Array.from({ length: n }, (_, i) => items[(start + i) % items.length]);
}

export type DailyLog = {
  /** 最後に開いた日(YYYY-MM-DD) */
  last: string | null;
  /** 続けて開いた日数。途切れても罰はない(また1から) */
  streak: number;
  best: number;
  /** その日に見た「今日の3本」の動画ID */
  seenDay: string | null;
  seen: string[];
};

export const EMPTY_DAILY: DailyLog = { last: null, streak: 0, best: 0, seenDay: null, seen: [] };

/** 前の版で保存した形や崩れた中身も、捨てずにいまの形へ直す */
export function normalizeDaily(raw: unknown): DailyLog {
  if (!raw || typeof raw !== "object") return EMPTY_DAILY;
  const r = raw as Record<string, unknown>;
  const ymd = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 100000 ? v : 0);
  const streak = count(r.streak);
  return {
    last: ymd(r.last),
    streak,
    best: Math.max(count(r.best), streak),
    seenDay: ymd(r.seenDay),
    seen: Array.isArray(r.seen) ? [...new Set(r.seen.filter((x): x is string => typeof x === "string" && x.length <= 40))].slice(0, 20) : [],
  };
}

/** 今日開いたことを記録する。同じ日に何度開いても1回。昨日も開いていれば連続が伸びる */
export function withOpen(log: DailyLog, today: string, yesterday: string): DailyLog {
  if (log.last === today) return log;
  const streak = log.last === yesterday ? log.streak + 1 : 1;
  return { ...log, last: today, streak, best: Math.max(log.best, streak) };
}

/** 今日見た動画を記録する(日付が変わったら空から) */
export function withSeen(log: DailyLog, today: string, id: string): DailyLog {
  const seen = log.seenDay === today ? log.seen : [];
  if (seen.includes(id)) return log;
  return { ...log, seenDay: today, seen: [...seen, id] };
}

/** 今日の分として見た数 */
export const seenToday = (log: DailyLog, today: string, ids: readonly string[]) =>
  log.seenDay === today ? ids.filter((id) => log.seen.includes(id)).length : 0;

/** 表示する連続日数(昨日も今日も開いていなければ 0) */
export const shownStreak = (log: DailyLog, today: string, yesterday: string) => (log.last === today || log.last === yesterday ? log.streak : 0);
