"use client";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Visual } from "@/components/Visual";
import type { PlanCandidate } from "@/lib/content";
import { googleMapsPlaceUrl } from "@/lib/geo";
import { decidedPlans, encodePlan } from "@/lib/plan";
import { usePlansStore } from "@/lib/plans-store";

/**
 * マイ旅のいちばん上に「決めた行き先」を出す。
 * 旅行の前日や現地で、相談を探し直さずに、決めた場所の地図・住所・旅程へすぐ行けるようにする。
 * 中身はこの端末に残っている相談だけ(サーバーには保存せず、ほかの端末とは同期しない)。予約はしていない。
 */
export function DecidedTrips({ candidates }: { candidates: PlanCandidate[] }) {
  const [store] = usePlansStore();
  const map = new Map(candidates.map((c) => [c.key, c]));
  const list = decidedPlans(store).slice(0, 3);
  if (!list.length) return null;

  return (
    <section aria-labelledby="decided" className="flex flex-col gap-2" data-me-decided>
      <h2 id="decided" className="text-lg font-bold">
        決めた行き先
      </h2>
      <ul className="flex flex-col gap-2">
        {list.map(({ plan, item }) => {
          const c = map.get(item);
          const who = plan.by && plan.by === store.me ? "あなた" : plan.by ? `${plan.by}さん` : "相談した人";
          const planHref = `/pick#p=${encodePlan(plan)}`;
          return (
            <li key={`${plan.id}:${plan.items.join(",")}`} className="flex flex-col gap-3 rounded-xl border border-shu bg-card p-3" data-decided-item={item}>
              <p className="text-xs font-bold text-ink2">
                「{plan.title}」で{who}が決めた行き先
              </p>
              {c ? (
                <>
                  <Link href={c.href} className="flex gap-3">
                    <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-line">
                      <Visual visual={c.visual} alt="" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-ink2">
                        {c.kind === "trip" ? "旅" : c.note} ・ {c.area}
                      </span>
                      <span className="block leading-snug font-bold">{c.title}</span>
                      {c.address && <span className="mt-0.5 block text-xs text-ink2">{c.address}</span>}
                    </span>
                  </Link>
                  {/* 文字を大きくしたときは1列に並べ替える(ボタンの中で文字が縦に折れないように) */}
                  <div className="flex flex-wrap gap-2 [&>*]:min-w-[8rem] [&>*]:flex-1">
                    {c.lngLat ? (
                      <a href={googleMapsPlaceUrl(c.lngLat)} target="_blank" rel="noopener" className="btn btn-main">
                        <Icon name="map" className="h-4 w-4" />
                        地図で開く
                      </a>
                    ) : (
                      <Link href={c.href} className="btn btn-main">
                        旅程と宿を見る
                      </Link>
                    )}
                    {c.kind === "place" ? (
                      <Link href={c.href} className="btn btn-sub">
                        場所のページ
                      </Link>
                    ) : (
                      <a href={planHref} className="btn btn-sub">
                        相談を見る
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-ink2">決めた候補は、いまは掲載されていません。相談の中には残っています。</p>
              )}
              <p className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-ink2">
                <span>まだ予約はされていません。</span>
                {(!c || c.kind === "place") && (
                  <a href={planHref} className="inline-flex min-h-11 items-center font-bold text-shu underline">
                    相談を見る
                  </a>
                )}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-ink2">この端末で開いた相談の分だけです。ほかの端末とは同期しません。</p>
    </section>
  );
}
