"use client";
import { useEffect, useRef, useState } from "react";
import type { Visual as VisualData } from "@/data/types";
import { drawScene } from "@/lib/scenes";

/**
 * 写真があれば写真、なければイメージ画像を、親の大きさいっぱいに表示する。
 * 比率は親の枠で決める(大きい写真 4:3、一覧の小さい写真 1:1)。写真は focus の位置を残して切り取る。
 * 写真が読み込めなかったとき(404・通信切れ)は、空白や壊れた画像の印を出さず、同じ場面のイメージ画像に切り替える。
 * 失敗は「その写真のURL」にだけ結び付ける。別の写真に差し替わったら、その写真をあらためて読み込む
 */
export function Visual({ visual, alt = "", className = "" }: { visual: VisualData; alt?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const photo = visual.photo && visual.photo !== failedSrc ? visual.photo : undefined;
  const imgRef = useRef<HTMLImageElement>(null);

  // 画面を組み立てる前(ブラウザが先に HTML を表示している間)に失敗した写真は onError が届かないので、表示した直後に確かめる
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setFailedSrc(img.getAttribute("src"));
  }, [photo]);

  useEffect(() => {
    if (photo) return;
    const cv = ref.current;
    if (!cv) return;
    let last = "";
    const paint = () => {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(r.width * dpr);
      const h = Math.round(r.height * dpr);
      const key = `${w}x${h}`;
      if (key === last) return;
      last = key;
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext("2d");
      if (ctx) drawScene(ctx, w, h, visual.scene, visual.seed, visual.view);
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(cv);
    return () => ro.disconnect();
  }, [photo, visual.scene, visual.seed, visual.view]);

  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        // 写真が替わったら作り直す(読み込み中に前の写真が残って、別の場所の写真に見えないように)
        key={photo}
        ref={imgRef}
        src={photo}
        // 失敗したのは、いま img に入っている URL(差し替え直後に古い URL の失敗が届いても、新しい写真を消さない)。
        // 代わりの絵に切り替わると img がなくなるので、何度も呼ばれない
        onError={(e) => setFailedSrc(e.currentTarget.getAttribute("src"))}
        alt={alt}
        style={visual.focus ? { objectPosition: visual.focus } : undefined}
        className={`h-full w-full object-cover ${className}`}
        loading="lazy"
        decoding="async"
      />
    );
  }
  return <canvas ref={ref} role="img" aria-label={alt || undefined} className={`block h-full w-full ${className}`} />;
}
