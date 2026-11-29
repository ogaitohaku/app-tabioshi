import type { Metadata } from "next";
import Link from "next/link";
import { DecidedTrips } from "./DecidedTrips";
import { MyTravel } from "./MyTravel";
import { SampleNote } from "@/components/bits";
import { Icon } from "@/components/Icon";
import { HowToVideos } from "@/components/HowToVideos";
import { TypeEntry } from "@/components/TypeEntry";
import { allAreas, allCreators, allHowTos, allPlaces, allTravelTypes, allVideos, planCandidates } from "@/lib/content";

export const metadata: Metadata = { title: "マイ旅" };

export default function MyTrips() {
  return (
    <main className="flex flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top,0px)+20px)] pb-10">
      <h1 className="text-2xl font-bold">マイ旅</h1>
      <p className="text-sm text-ink2">コピーした旅と「行きたい」で保存した場所が並びます。旅先では、いまいる場所から近い順に見返せます。</p>
      <DecidedTrips candidates={planCandidates()} />
      <Link href="/notes" className="flex items-center gap-3 rounded-xl border border-line bg-card p-4" data-notes-entry>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-shu-soft text-shu">
          <Icon name="pen" className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">旅ノート</span>
          <span className="block text-sm text-ink2">行った絶景・宿・お店を旅ごとに記録して、リンクでシェアできます</span>
        </span>
        <Icon name="arrow" className="h-4 w-4 shrink-0 text-mute" />
      </Link>
      <Link href="/pick" className="flex items-center gap-3 rounded-xl border border-line bg-card p-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-shu-soft text-shu">
          <Icon name="share" className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">同行者と行き先を決める</span>
          <span className="block text-sm text-ink2">保存した旅を候補にして LINE で送り、行きたいところを選んでもらえます</span>
        </span>
        <Icon name="arrow" className="h-4 w-4 shrink-0 text-mute" />
      </Link>
      <MyTravel videos={allVideos()} places={allPlaces()} areas={allAreas()} creators={allCreators()} />
      <Link href="/help" className="flex items-center gap-3 rounded-xl border border-line bg-card p-4">
        <Icon name="help" className="h-5 w-5 shrink-0 text-ink2" />
        <span className="min-w-0 flex-1 font-bold">旅先で困ったとき(荷物・遅れ・忘れ物)</span>
        <Icon name="arrow" className="h-4 w-4 shrink-0 text-mute" />
      </Link>
      <div className="-mx-4 mt-4">
        <TypeEntry names={Object.fromEntries(allTravelTypes().map((t) => [t.code, t.name]))} />
      </div>
      <div className="mt-6 border-t border-line pt-8">
        <HowToVideos items={allHowTos()} />
      </div>
      <Link href="/creator" className="flex items-center gap-3 rounded-xl border border-line bg-card p-4" data-creator-entry>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">旅行クリエイターの方へ</span>
          <span className="block text-sm text-ink2">自分の旅動画を、出てくる場所と結びつけて載せる準備ができます(使うかどうかは自由です)</span>
        </span>
        <Icon name="arrow" className="h-4 w-4 shrink-0 text-mute" />
      </Link>
      <SampleNote />
    </main>
  );
}
