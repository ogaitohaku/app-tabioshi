"use client";
// 端末の時計で決める「今日」。サーバーで作るページには日付を入れない(作った日のまま固まるため)。
import { useSyncExternalStore } from "react";

/** この端末の日付(YYYY-MM-DD) */
export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** 日付の通し番号(毎日ひとつずつ増える)。「今日の3本」「今日の1問」の選び方に使う */
export const dayNumber = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};

/** 前の日(YYYY-MM-DD) */
export const prevDay = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return day(new Date(y, m - 1, d - 1));
};

const noop = () => () => {};
/** 画面を開いた端末の今日。サーバーで作るときは null */
export const useToday = () =>
  useSyncExternalStore(
    noop,
    () => day(),
    () => null,
  );
