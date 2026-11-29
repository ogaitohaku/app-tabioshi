"use client";
// ページのURLの # の後ろ(サーバーへは送られない)。開いている画面を切り替えるのに使う
import { useSyncExternalStore } from "react";

const subscribe = (l: () => void) => {
  addEventListener("hashchange", l);
  return () => removeEventListener("hashchange", l);
};

export const useHash = () =>
  useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => null,
  );
