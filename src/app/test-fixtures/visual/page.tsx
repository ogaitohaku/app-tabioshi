import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VisualFixture } from "./VisualFixture";

// テスト専用の画面(写真の読み込み失敗と差し替えを、本物の Visual で確かめる)。
// TABIOSHI_FIXTURES=1 でビルドしたときだけ開ける。ふだんのビルド(本番)では 404。
// 写真の中身はテストがその場で返す(公開素材やサンプルデータは変えない)。
export const metadata: Metadata = { title: "テスト用", robots: { index: false, follow: false } };

export default function Page() {
  if (process.env.TABIOSHI_FIXTURES !== "1") notFound();
  return <VisualFixture />;
}
