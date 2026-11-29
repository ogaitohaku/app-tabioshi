import type { Metadata } from "next";
import { RepostForm } from "./RepostForm";
import { BackBar } from "@/components/BackBar";
import { allAreas, allPlaces, allVideos, CATEGORY_LABEL, getVideo } from "@/lib/content";

export const metadata: Metadata = { title: "作品を再投稿する", robots: { index: false } };

export default function RepostPage() {
  const areaName = new Map(allAreas().map((a) => [a.id, a.name]));
  const places = allPlaces().map((p) => ({
    id: p.id,
    name: p.name,
    area: areaName.get(getVideo(p.videoId)?.areaId ?? "") ?? "その他",
    category: CATEGORY_LABEL[p.category],
  }));
  // 掲載中の作品の元URL(同じ作品の二重掲載を警告するため)
  const works = allVideos().flatMap((v) => (v.source ? [{ id: `video:${v.id}`, url: v.source.url, label: "掲載中の作品" }] : []));
  return (
    <main className="pb-10">
      <BackBar title="作品を再投稿する" />
      <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pt-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">作品を再投稿する</h1>
          <p className="leading-relaxed text-ink2">
            あなたがSNSに出した旅の作品を、出てくる場所と結びつけて下書きにします。確認してから送ります。
          </p>
        </header>
        <RepostForm places={places} works={works} />
      </div>
    </main>
  );
}
