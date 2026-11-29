"use client";
import { useState } from "react";
import { Visual } from "@/components/Visual";
import type { Visual as VisualData } from "@/data/types";

const PHOTOS = {
  a: "/fixture-img/missing.png", // テストが 404 を返す
  b: "/fixture-img/ok.png", // テストが正しい画像を返す
  slow: "/fixture-img/slow.png", // テストが遅らせて返す
} as const;

export function VisualFixture() {
  const [which, setWhich] = useState<keyof typeof PHOTOS>("a");
  const visual: VisualData = { scene: "sea", seed: 3, photo: PHOTOS[which] };
  return (
    <main className="flex flex-col gap-3 p-4">
      <h1 className="text-lg font-bold">写真の読み込み(テスト用)</h1>
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-line" data-fixture-visual={which}>
        <Visual visual={visual} alt="テスト用の写真" />
      </div>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(PHOTOS) as (keyof typeof PHOTOS)[]).map((k) => (
          <button key={k} type="button" className="btn btn-sub" onClick={() => setWhich(k)} aria-pressed={which === k}>
            {k}
          </button>
        ))}
      </div>
    </main>
  );
}
