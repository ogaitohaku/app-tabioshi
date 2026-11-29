import type { Metadata } from "next";
import Link from "next/link";
import { CreatorDrafts, LinkedPlaces } from "./CreatorHome";
import { BackBar } from "@/components/BackBar";
import { SampleNote } from "@/components/bits";
import { allPlaces } from "@/lib/content";

export const metadata: Metadata = { title: "旅行クリエイターの方へ", robots: { index: false } };

const TIERS = [
  { name: "自己申告", who: "あなたが言っていること", example: "作品と場所の結びつけ、SNSでのフォロワー数" },
  { name: "相手確認", who: "宿・お店が確かめたこと", example: "「この作品で紹介された」と宿が認めた" },
  { name: "サービス内検証済", who: "タビオシが自分で数えたこと", example: "下の「行動」の数" },
];

const ACTIONS = [
  { name: "保存(行きたい)", means: "行きたいと思った", not: "行った・来店した" },
  { name: "旅程コピー", means: "旅の計画に使おうとした", not: "予約した" },
  { name: "相談の候補", means: "同行者と比べられた", not: "決まった" },
  { name: "相談で決定", means: "行き先に選ばれた", not: "実際に行った" },
  { name: "来店", means: "宿・お店が確かめた来訪", not: "保存の数から推定した数" },
  { name: "予約・購入", means: "予約サイトからの報告", not: "紹介リンクが押された数" },
];

export default function CreatorHome() {
  const places = allPlaces().map((p) => ({ id: p.id, name: p.name }));
  return (
    <main className="pb-10">
      <BackBar title="旅行クリエイターの方へ" />
      <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 pt-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">旅行クリエイターの方へ</h1>
          <p className="leading-relaxed text-ink2">
            これまでに出した旅の動画を、出てくる場所と結びつけてタビオシに載せる準備ができます。見た人はそのまま場所を保存し、同行者と行き先を決められます。
          </p>
          <p className="text-sm text-mute">使うかどうかは自由です。旅を探すだけなら、ここは使いません。</p>
          <div className="pt-2">
            <Link href="/creator/repost" className="btn btn-main" data-creator-start>
              作品を再投稿する
            </Link>
          </div>
        </header>

        <CreatorDrafts />

        <section aria-labelledby="links" className="flex flex-col gap-3">
          <h2 id="links" className="text-lg font-bold">
            SNSとの公式連携
          </h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-card">
            {["TikTok", "Instagram", "YouTube"].map((n) => (
              <li key={n} className="flex items-center justify-between gap-3 px-4 py-3" data-official-link={n}>
                <span className="font-bold">{n}</span>
                <span className="rounded border border-line px-2 text-xs leading-6 text-ink2">未接続</span>
              </li>
            ))}
          </ul>
          <p className="text-sm leading-relaxed text-ink2">
            いまはどのSNSともつながっていません。作品は、あなたの端末にある元のファイルから載せます。URLを貼っても、そこから動画を取ってくることはしません。
          </p>
          <p className="text-xs leading-relaxed text-mute">
            参考: TikTok の Display API はタビオシの中で作品を表示するためのもの、Content Posting API は TikTok へ投稿するためのものです。どちらも、TikTok からタビオシへ動画を取り込む仕組みではありません。
          </p>
        </section>

        <section aria-labelledby="results" className="flex flex-col gap-4" data-achievements>
          <div>
            <h2 id="results" className="text-lg font-bold">
              実績とファン
            </h2>
            <p className="text-sm leading-relaxed text-ink2">実績は「だれが確かめたか」で3つに分けて出します。混ぜて合計しません。</p>
          </div>
          <ol className="grid gap-3 sm:grid-cols-3">
            {TIERS.map((t, i) => (
              <li key={t.name} className="flex flex-col gap-2 rounded-xl border border-line bg-card p-4" data-tier={t.name}>
                <p className="text-xs text-mute">段階 {i + 1}</p>
                <p className="font-bold">{t.name}</p>
                <p className="text-sm text-ink2">{t.who}</p>
                <p className="text-xs text-mute">例: {t.example}</p>
                <div className="mt-auto border-t border-line pt-2 text-sm" data-tier-value>
                  {i === 0 ? <LinkedPlaces places={places} /> : <span className="text-ink2">未接続(数える仕組みがまだありません)</span>}
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-col gap-2">
            <h3 className="font-bold">数える行動(別々に数えます)</h3>
            <div className="overflow-x-auto rounded-xl border border-line bg-card">
              <table className="w-full min-w-[30rem] text-left text-sm">
                <thead className="text-xs text-mute">
                  <tr className="border-b border-line">
                    <th className="px-3 py-2 font-bold">行動</th>
                    <th className="px-3 py-2 font-bold">表すこと</th>
                    <th className="px-3 py-2 font-bold">表さないこと</th>
                    <th className="px-3 py-2 font-bold">いま</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {ACTIONS.map((a) => (
                    <tr key={a.name} data-action={a.name}>
                      <td className="px-3 py-2 font-bold">{a.name}</td>
                      <td className="px-3 py-2">{a.means}</td>
                      <td className="px-3 py-2 text-ink2">{a.not}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-ink2">未接続</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-line bg-card p-4" data-fans>
            <h3 className="font-bold">ファン(応援)</h3>
            <p className="text-sm leading-relaxed text-ink2">
              タビオシの中であなたを応援する仕組みは、まだありません。SNSのフォロワー数はファンの数として扱わず、プロフィールでは「SNSでの数(本人申告)」として分けて出します。
            </p>
          </div>
          <p className="text-xs leading-relaxed text-mute">
            ファンの数や売上の見込みは出しません。来店は宿・お店の確認がないかぎり数えず、保存の数から推定しません。住所やいまいる場所は公開しません。
          </p>
        </section>
        <SampleNote />
      </div>
    </main>
  );
}
