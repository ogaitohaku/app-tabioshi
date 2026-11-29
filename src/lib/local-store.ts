"use client";
// この端末に保存する小さな設定(好み・クイズの記録など)。保存できない環境では開いている間だけ覚える。
import { useSyncExternalStore } from "react";

/** 端末に書く。書けなかったとき(容量不足・保存が許可されていない など)は false */
export function writeLocal(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** normalize を渡すと、読み込んだ中身をいまの形に直してから使う(前の版で保存した形を捨てずに読むため) */
export function createLocalStore<T>(key: string, initial: T, normalize?: (raw: unknown) => T) {
  const listeners = new Set<() => void>();
  let cache: T | undefined;
  const read = (): T => {
    if (cache !== undefined) return cache;
    try {
      const raw = localStorage.getItem(key);
      cache = !raw ? initial : normalize ? normalize(JSON.parse(raw)) : ({ ...initial, ...JSON.parse(raw) } as T);
    } catch {
      cache = initial;
    }
    return cache;
  };
  /** 書けなくても開いている間は覚えておく。端末に残せたかどうかを返す */
  const write = (next: T): boolean => {
    cache = next;
    const saved = writeLocal(key, next);
    listeners.forEach((l) => l());
    return saved;
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return function useStore() {
    const value = useSyncExternalStore(subscribe, read, () => initial);
    return [value, write] as const;
  };
}
