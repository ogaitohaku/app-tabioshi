import type { Metadata } from "next";
import { BackBar } from "@/components/BackBar";
import { SampleNote } from "@/components/bits";
import { allPlaces, allVideos } from "@/lib/content";
import { NotesApp } from "./NotesApp";

export const metadata: Metadata = {
  title: "旅ノート",
  description: "旅ごとに、行った絶景・泊まった宿・寄ったお店を記録して、リンクでシェアできます。",
  robots: { index: false },
};

export default function Notes() {
  const videos = allVideos();
  return (
    <main className="flex flex-col gap-4 pb-10">
      <BackBar title="旅ノート" />
      <div className="flex flex-col gap-4 px-4">
        <NotesApp places={allPlaces()} areaOf={Object.fromEntries(videos.map((v) => [v.id, v.area]))} />
        <SampleNote />
      </div>
    </main>
  );
}
