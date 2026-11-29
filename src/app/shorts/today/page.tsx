import type { Metadata } from "next";
import { ShortCard } from "@/components/ShortCard";
import { allVideos } from "@/lib/content";
import { TodayCounter, TodayShorts } from "./TodayShorts";

export const metadata: Metadata = { title: "今日の3本" };

/**
 * 今日の3本。毎日ちがう3本だけを出し、見終わったら「また明日」で区切る(延々と見続ける作りにしない)。
 * どの3本かは端末の日付で決めるので、カードは全部作っておき、画面で3本を選ぶ
 */
export default function TodayShortsPage() {
  const videos = allVideos();
  const ids = videos.map((v) => v.id);
  return (
    <main className="fixed inset-x-0 top-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom,0px))] mx-auto max-w-[480px] snap-y snap-mandatory overflow-y-auto bg-paper">
      <h1 className="sr-only">今日の3本</h1>
      <TodayShorts
        ids={ids}
        cards={Object.fromEntries(videos.map((v) => [v.id, <ShortCard key={v.id} video={v} counter={<TodayCounter id={v.id} ids={ids} />} />]))}
      />
    </main>
  );
}
