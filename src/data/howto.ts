// マイ旅の最下部に出す使い方動画。1つの目的に1本、30〜60秒。
// 動画は実際の画面を操作して撮ったもの(tools/make-howto.cjs で撮り直せる)。人物・作品・お店はすべて架空。

import made from "./howto-steps.json";

export type HowTo = {
  id: string;
  title: string;
  /** 見るとできるようになること */
  goal: string;
  /** だれ向けか */
  audience: string;
  seconds: number;
  poster: string;
  mp4: string;
  webm: string;
  vtt: string;
  /** 全文の手順(字幕を読まなくても同じことができるように) */
  steps: string[];
};

const base: HowTo[] = [
  {
    id: "first-trip",
    title: "行きたい場所を保存して、同行者と決める",
    goal: "旅程から場所を保存し、相談を作って行き先を決めるまで",
    audience: "はじめての方",
    seconds: 0,
    poster: "/howto/first-trip.jpg",
    mp4: "/howto/first-trip.mp4",
    webm: "/howto/first-trip.webm",
    vtt: "/howto/first-trip.vtt",
    steps: [],
  },
  {
    id: "repost",
    title: "自分の旅動画を、場所と結びつけて再投稿する",
    goal: "端末の元動画・元の投稿URL・説明文で下書きを作り、確認して送るまで",
    audience: "旅行クリエイターの方",
    seconds: 0,
    poster: "/howto/repost.jpg",
    mp4: "/howto/repost.mp4",
    webm: "/howto/repost.webm",
    vtt: "/howto/repost.vtt",
    steps: [],
  },
  {
    id: "achievements",
    title: "実績とファンの見方",
    goal: "実績が「だれが確かめたか」で3段階に分かれていることを知る",
    audience: "旅行クリエイターの方",
    seconds: 0,
    poster: "/howto/achievements.jpg",
    mp4: "/howto/achievements.mp4",
    webm: "/howto/achievements.webm",
    vtt: "/howto/achievements.vtt",
    steps: [],
  },
];

/** 撮影のときに書き出した長さと字幕(=全文の手順)を合わせる */
export const howTos: HowTo[] = base.map((h) => {
  const m = (made as Record<string, { seconds: number; steps: string[] } | undefined>)[h.id];
  return m ? { ...h, seconds: m.seconds, steps: m.steps } : h;
});
