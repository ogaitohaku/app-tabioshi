"use client";
import Link from "next/link";
import { useEffect } from "react";
import type { Place } from "@/data/types";
import { CATEGORY_ICON, PrBadge } from "@/components/bits";
import { Icon } from "@/components/Icon";
import { SavePlaceButton } from "@/components/PlaceActions";
import { Visual } from "@/components/Visual";
import { decodeShared, monthRange, noteParam } from "@/lib/notes";
import { track } from "@/lib/track";
import { useHash } from "@/lib/use-hash";

/** 共有された旅ノート(読むだけ)。中身はリンクの # の後ろから読み、どこにも保存しない */
export function SharedNoteView({ places, areaOf }: { places: Place[]; areaOf: Record<string, string> }) {
  const hash = useHash();
  const raw = hash ? noteParam(hash) : null;
  const note = raw ? decodeShared(raw) : null;
  useEffect(() => {
    if (note) track("share_open", { kind: "note" });
    // 開いたときに1回だけ数える
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);

  if (hash === null) return <div className="h-64 rounded-xl border border-line bg-card" aria-hidden />;
  if (!note)
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line bg-card px-6 py-10 text-center">
        <p className="font-bold">旅ノートを読み込めませんでした</p>
        <p className="text-sm text-ink2">リンクが途中で切れているかもしれません。送ってくれた人に、もう一度送ってもらってください。</p>
        <Link href="/notes" className="btn btn-main">
          自分の旅ノートを作る
        </Link>
      </div>
    );

  const rows = note.e.map((e) => ({ e, p: places.find((p) => p.id === e.p) }));
  const gone = rows.filter((r) => !r.p).length;

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-xl border border-line bg-wash p-3 text-sm leading-relaxed text-ink2" role="status">
        友だちから届いた旅ノートです。気になる場所は「行きたい」で、あなたのマイ旅に保存できます。
      </p>
      <div>
        <h1 className="text-2xl leading-snug font-bold">{note.title}</h1>
        <p className="mt-1 text-sm text-mute">
          <span className="num">{rows.length - gone}</span>か所{note.e.length > 0 && ` ・ ${monthRange(note.e.map((e) => `${e.m}-01`))}`}
        </p>
      </div>
      <ol className="flex flex-col gap-2.5">
        {rows.map(({ e, p }, i) =>
          p ? (
            <li key={`${e.p}-${i}`} className="flex flex-col gap-2 rounded-xl border border-line bg-card p-2.5" data-shared-entry>
              <div className="flex items-center gap-3">
                <Link href={`/places/${p.id}`} className="flex min-w-0 flex-1 gap-3">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-line">
                    <Visual visual={p.visual} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-mute">
                      <Icon name={CATEGORY_ICON[p.category]} className="h-3.5 w-3.5" />
                      {areaOf[p.videoId]}
                      {p.sponsored && <PrBadge />}
                    </span>
                    <span className="block leading-snug font-bold">{p.name}</span>
                    {e.r > 0 && (
                      <span className="block text-sm text-[#E9A23B]" aria-label={`評価 ${e.r} / 5`}>
                        {"★".repeat(e.r)}
                        <span className="text-line">{"★".repeat(5 - e.r)}</span>
                      </span>
                    )}
                  </span>
                </Link>
                <SavePlaceButton placeId={p.id} iconOnly />
              </div>
              {e.t && <p className="text-sm leading-relaxed whitespace-pre-wrap">{e.t}</p>}
            </li>
          ) : null,
        )}
      </ol>
      {gone > 0 && <p className="text-xs text-mute">掲載が終わった場所が{gone}件あり、表示していません。</p>}
      <Link href="/notes" className="btn btn-main">
        <Icon name="pen" className="h-4 w-4" />
        自分も旅ノートを作る
      </Link>
    </div>
  );
}
