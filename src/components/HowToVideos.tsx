"use client";
// 使い方動画。押したときだけ読み込んで再生する(自動再生しない・先に読み込まない)。
// 字幕・全文の手順・速度・全画面・閉じる・読み込み失敗からの再試行をそろえる。
import { useEffect, useRef, useState } from "react";
import type { HowTo } from "@/data/howto";
import { Icon } from "./Icon";

const SPEEDS = [0.75, 1, 1.25, 1.5];
/** 字幕(最初のトラック)を出す・隠す */
function setTrackMode(v: HTMLVideoElement | null, on: boolean) {
  const t = v?.textTracks?.[0];
  if (t) t.mode = on ? "showing" : "hidden";
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

export function HowToVideos({ items }: { items: HowTo[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const open = items.find((v) => v.id === openId);

  const close = () => {
    const id = openId;
    setOpenId(null);
    if (id) cardRefs.current[id]?.focus();
  };

  return (
    <section aria-labelledby="howto" className="flex flex-col gap-4" data-howto>
      <div>
        <h2 id="howto" className="text-lg font-bold">
          使い方動画
        </h2>
        <p className="text-sm text-ink2">1本で1つのことができるようになります。音は出ません(字幕つき)。</p>
      </div>
      {open && <Player key={open.id} item={open} onClose={close} />}
      <ul className="grid gap-3 sm:grid-cols-3">
        {items.map((v) => (
          <li key={v.id}>
            <button
              type="button"
              ref={(el) => {
                cardRefs.current[v.id] = el;
              }}
              onClick={() => setOpenId(v.id)}
              aria-pressed={openId === v.id}
              aria-label={`${v.title}(${mmss(v.seconds)})を再生する`}
              className="flex w-full gap-3 rounded-xl border border-line bg-card p-3 text-left aria-pressed:border-shu sm:flex-col"
              data-howto-card={v.id}
            >
              <span className="relative w-24 shrink-0 overflow-hidden rounded-lg bg-wash sm:w-full">
                {/* 実際の画面のサムネイル(縦長)。カードでは上の方だけ見せる */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.poster} alt="" width={390} height={844} loading="lazy" className="aspect-[3/4] w-full object-cover object-top" />
                <span className="absolute right-1.5 bottom-1.5 rounded bg-ink/80 px-1.5 text-xs leading-5 font-bold text-white num">{mmss(v.seconds)}</span>
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-xs text-mute">{v.audience}</span>
                <span className="font-bold leading-snug">{v.title}</span>
                <span className="inline-flex items-center gap-1 text-sm font-bold text-shu">
                  <Icon name="play" fill className="h-3.5 w-3.5" />
                  再生する
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Player({ item, onClose }: { item: HowTo; onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [speed, setSpeed] = useState(1);
  const [captions, setCaptions] = useState(true);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("loading");

  // 開いたら見える位置へ(動きを減らす設定ならスクロールの動きなし)。再生は「再生する」を押した操作から始める
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    boxRef.current?.focus({ preventScroll: true });
    boxRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    ref.current?.play().catch(() => {});
  }, []);

  const applyCaptions = (on: boolean) => setTrackMode(ref.current, on);
  const toggleCaptions = () => {
    setCaptions(!captions);
    applyCaptions(!captions);
  };

  const changeSpeed = (s: number) => {
    setSpeed(s);
    if (ref.current) ref.current.playbackRate = s;
  };

  const retry = () => {
    const v = ref.current;
    if (!v) return;
    setState("loading");
    v.load();
    v.playbackRate = speed;
    v.play().catch(() => {});
  };

  const fullscreen = () => {
    const v = ref.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!v) return;
    if (v.requestFullscreen) v.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
    else v.webkitEnterFullscreen?.();
  };

  const close = () => {
    ref.current?.pause();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onClose();
  };

  return (
    <div
      ref={boxRef}
      role="region"
      tabIndex={-1}
      aria-label={`使い方動画: ${item.title}`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !document.fullscreenElement) close();
      }}
      className="flex flex-col gap-3 rounded-xl border border-line bg-card p-3 outline-none focus-visible:ring-2 focus-visible:ring-shu sm:p-4"
      data-howto-player={item.id}
      data-state={state}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-mute">{item.audience}</p>
          <h3 className="font-bold leading-snug">{item.title}</h3>
          <p className="text-sm text-ink2">{item.goal}</p>
        </div>
        <button type="button" onClick={close} className="btn btn-sub shrink-0" data-howto-close>
          閉じる
        </button>
      </div>

      <div className="relative mx-auto w-full max-w-[22rem] overflow-hidden rounded-lg bg-wash">
        <video
          ref={ref}
          className="aspect-[390/844] w-full bg-wash"
          controls
          playsInline
          muted
          preload="metadata"
          poster={item.poster}
          onLoadedData={() => {
            setState("ready");
            applyCaptions(captions);
          }}
          onCanPlay={() => setState("ready")}
          onWaiting={() => setState((s) => (s === "error" ? s : "loading"))}
          onPlaying={() => setState("ready")}
          onError={() => setState("error")}
          aria-describedby={`howto-steps-${item.id}`}
        >
          <source src={item.webm} type="video/webm" />
          <source
            src={item.mp4}
            type="video/mp4"
            onError={() => setState("error")}
          />
          <track kind="captions" src={item.vtt} srcLang="ja" label="日本語" default />
        </video>
        {state === "error" && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card/95 p-4 text-center" data-howto-error>
            <p className="font-bold">動画を読み込めませんでした</p>
            <p className="text-sm text-ink2">通信を確かめて、もう一度お試しください。下の「全文の手順」でも同じことができます。</p>
            <button type="button" onClick={retry} className="btn btn-main" data-howto-retry>
              もう一度読み込む
            </button>
          </div>
        )}
        {state === "loading" && (
          <p className="pointer-events-none absolute top-2 left-2 rounded bg-card/90 px-2 text-xs leading-6 text-ink2" aria-live="polite">
            読み込み中…
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="再生の速さ" className="flex flex-wrap gap-1">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={speed === s}
              onClick={() => changeSpeed(s)}
              className={`btn min-w-11 px-3 ${speed === s ? "btn-on" : "btn-sub"}`}
              data-howto-speed={s}
            >
              {s}倍
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={captions} onClick={toggleCaptions} className={`btn px-3 ${captions ? "btn-on" : "btn-sub"}`} data-howto-captions>
          字幕
        </button>
        <button type="button" onClick={fullscreen} className="btn btn-sub px-3" data-howto-fullscreen>
          全画面
        </button>
      </div>

      <details className="rounded-lg bg-wash px-3 py-2" id={`howto-steps-${item.id}`}>
        <summary className="cursor-pointer py-1 text-sm font-bold">全文の手順({item.steps.length}つ)</summary>
        <ol className="mt-1 flex list-decimal flex-col gap-1 pb-1 pl-5 text-sm leading-relaxed" data-howto-steps>
          {item.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </details>
    </div>
  );
}
