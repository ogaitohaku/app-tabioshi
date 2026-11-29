"use client";
// 毎日の記録(開いた日の連続・今日の3本で見たもの)。この端末の中だけに保存し、サーバーへは送らない。
import { createLocalStore } from "./local-store";
import { EMPTY_DAILY, normalizeDaily, type DailyLog } from "./daily-pick";

export const DAILY_KEY = "tabioshi.daily";
export const useDaily = createLocalStore<DailyLog>(DAILY_KEY, EMPTY_DAILY, normalizeDaily);
