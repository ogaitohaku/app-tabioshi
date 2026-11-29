"use client";
import Link from "next/link";
import { useCreatorProfile, useRepostDrafts } from "@/lib/repost-store";
import { problemsOf } from "@/lib/repost";

/** この端末の名義で作った下書き(ほかの名義のものは出さない) */
export function CreatorDrafts() {
  const [profile] = useCreatorProfile();
  const [drafts] = useRepostDrafts();
  const mine = profile ? drafts.filter((d) => d.owner === profile.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : [];
  return (
    <section aria-labelledby="drafts" className="flex flex-col gap-3" data-creator-drafts>
      <h2 id="drafts" className="text-lg font-bold">
        あなたの下書き
      </h2>
      {mine.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-ink2">まだ下書きはありません。</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {mine.map((d) => {
            // ファイル本体があるかは開いたときに確かめる(ここでは記録だけを見る)
            const filled = problemsOf(d, "ready").length === 0;
            return (
              <li key={d.id}>
                <Link href={`/creator/repost#d=${d.id}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-line bg-card px-4 py-3" data-draft-row={d.id}>
                  <span className="min-w-0 flex-1 truncate font-bold">{d.description.trim() || d.file?.name || "(説明文なし)"}</span>
                  <span className="text-xs text-ink2">
                    {d.lastAttempt?.result === "not_connected" ? "送信待ち(窓口が未接続)" : filled ? "入力はそろっています" : "書きかけ"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-mute">下書きはこの端末だけに残ります。ほかの端末とは同期しません。</p>
    </section>
  );
}

/** 自己申告: 下書きで結びつけた場所の数(この端末の下書きから数える) */
export function LinkedPlaces({ places }: { places: { id: string; name: string }[] }) {
  const [profile] = useCreatorProfile();
  const [drafts] = useRepostDrafts();
  const ids = new Set(profile ? drafts.filter((d) => d.owner === profile.id).flatMap((d) => d.placeIds) : []);
  const names = places.filter((p) => ids.has(p.id)).map((p) => p.name);
  if (!names.length) return <span className="text-ink2">作品と結びつけた場所はまだありません</span>;
  return (
    <span data-linked-places={names.length}>
      作品と結びつけた場所 <b className="num">{names.length}</b>か所(下書き)
      <span className="mt-1 block text-xs text-ink2">{names.join("、")}</span>
    </span>
  );
}
