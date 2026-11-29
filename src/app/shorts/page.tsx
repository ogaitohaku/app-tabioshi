import type { Metadata } from "next";
import Link from "next/link";
import { ShortCard } from "@/components/ShortCard";
import { allVideos } from "@/lib/content";

export const metadata: Metadata = { title: "旅ショート" };

/** TikTok のように1本ずつ縦にスワイプする。白地で、画像は暗く重ねず、文字は画像の外に置く(OGA 統一ルール B) */
export default function Shorts() {
  const videos = allVideos();
  return (
    <main className="fixed inset-x-0 top-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom,0px))] mx-auto max-w-[480px] snap-y snap-mandatory overflow-y-auto bg-paper">
      <h1 className="sr-only">旅ショート</h1>
      {videos.map((v, i) => (
        <ShortCard
          key={v.id}
          video={v}
          counter={`${i + 1} / ${videos.length}`}
          hint={i === 0 && videos.length > 1 ? "上にスワイプすると、次の旅に切り替わります。" : undefined}
          badge={
            i === 0 ? (
              <Link href="/shorts/today" className="inline-flex h-11 items-center rounded-full px-1 font-bold text-shu underline">
                今日の3本
              </Link>
            ) : undefined
          }
        />
      ))}
    </main>
  );
}
