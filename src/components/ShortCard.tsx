import Link from "next/link";
import type { ReactNode } from "react";
import type { Video } from "@/data/types";
import { PrBadge } from "./bits";
import { CopyTripButton } from "./CopyTripButton";
import { Icon } from "./Icon";
import { SavePlaceButton } from "./PlaceActions";
import { SaveTripButton } from "./SaveTripButton";
import { ShareButton } from "./ShareButton";
import { Visual } from "./Visual";
import { getCreator, IS_SAMPLE, stayOfVideo } from "@/lib/content";
import { bookingLink } from "@/lib/booking";
import { yen } from "@/lib/format";

/**
 * 旅ショートの1本(画面の高さいっぱい)。白地で、画像は暗く重ねず、文字は画像の外に置く(OGA 統一ルール B)。
 * 右下: 旅程・元の動画・保存。上: 共有。下: 動画に出てくる宿(PR 表示つき)と、まるごとコピー
 */
export function ShortCard({ video: v, counter, hint, badge }: { video: Video; counter: ReactNode; hint?: string; badge?: ReactNode }) {
  const c = getCreator(v.creatorId);
  const stay = stayOfVideo(v.id);
  return (
    <article className="flex h-full snap-start snap-always flex-col gap-2.5 px-3 pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-3" aria-label={v.title} data-short={v.id}>
      <div className="flex items-center justify-between gap-2">
        <Link href={`/creators/${v.creatorId}`} className="flex min-h-11 min-w-0 items-center gap-2">
          <span className="h-9 w-9 shrink-0 overflow-hidden rounded-full ring-1 ring-line">{c && <Visual visual={c.visual} />}</span>
          <span className="truncate text-sm font-bold">{c?.name}</span>
        </Link>
        <span className="flex shrink-0 items-center gap-2 text-xs text-mute">
          {badge}
          {IS_SAMPLE && <span className="rounded-full bg-wash px-2 py-0.5 font-bold text-ink2 ring-1 ring-line">サンプル</span>}
          <span className="num">{counter}</span>
          <ShareButton title={v.title} path={`/trips/${v.id}`} kind="short" iconOnly />
        </span>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-line">
        <Visual visual={v.visual} alt={`${v.area}の風景(イメージ)`} />
        <span className="absolute top-2.5 left-2.5 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-ink">{v.area}</span>
        <div className="absolute right-2.5 bottom-2.5 flex flex-col gap-2.5">
          <Link href={`/trips/${v.id}`} aria-label="旅程を見る" className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink ring-1 ring-line">
            <Icon name="map" className="h-5 w-5" />
          </Link>
          {v.source && (
            <a href={v.source.url} target="_blank" rel="noopener" aria-label="元の動画を見る" className="grid h-11 w-11 place-items-center rounded-full bg-white text-shu ring-1 ring-line">
              <Icon name="play" fill className="ml-0.5 h-5 w-5" />
            </a>
          )}
          <SaveTripButton videoId={v.id} />
        </div>
      </div>

      <p className="line-clamp-2 text-sm leading-relaxed">{v.caption}</p>
      <p className="-mt-1.5 truncate text-xs text-mute">
        出典:{c?.name ?? "不明"}の投稿 ・ {v.postedAt}
        {!v.source && "(元の投稿リンク未登録)"}
      </p>
      {hint && <p className="-mt-1 text-xs text-mute">{hint}</p>}
      {stay?.stay && (
        <div className="flex items-center gap-2">
          <Link href={`/places/${stay.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-line bg-card p-2">
            <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg">
              <Visual visual={stay.visual} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold">{stay.name}</span>
                {stay.sponsored && <PrBadge />}
              </span>
              <span className="block text-xs text-mute">
                {stay.stay.kind} ・ 1人 <span className="num">{yen(stay.stay.pricePerNight / 2)}</span>〜
              </span>
            </span>
            {bookingLink(stay.stay.booking) ? (
              <span className="shrink-0 rounded-full bg-shu px-3 py-2 text-xs font-bold text-white">空室を見る</span>
            ) : (
              <span className="shrink-0 rounded-full bg-wash px-3 py-2 text-xs font-bold text-ink2 ring-1 ring-line">宿を見る</span>
            )}
          </Link>
          <SavePlaceButton placeId={stay.id} iconOnly />
        </div>
      )}
      <div className="[&>button]:w-full">
        <CopyTripButton videoId={v.id} />
      </div>
    </article>
  );
}
