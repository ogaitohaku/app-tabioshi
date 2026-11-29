import type { Metadata } from "next";
import { BackBar } from "@/components/BackBar";
import { SampleNote } from "@/components/bits";
import { allPlaces, allVideos } from "@/lib/content";
import { SharedNoteView } from "./SharedNoteView";

export const metadata: Metadata = {
  title: "旅ノート(共有)",
  description: "友だちの旅ノート。行った場所とひとことが見られます。",
  robots: { index: false },
  // 中身は # の後ろにあり、サーバーには届かない。外へ出るときも、どこから来たかを送らない
  referrer: "same-origin",
};

export default function SharedNote() {
  return (
    <main className="flex flex-col gap-4 pb-10">
      <BackBar title="旅ノート" />
      <div className="flex flex-col gap-4 px-4">
        <SharedNoteView places={allPlaces()} areaOf={Object.fromEntries(allVideos().map((v) => [v.id, v.area]))} />
        <SampleNote />
      </div>
    </main>
  );
}
