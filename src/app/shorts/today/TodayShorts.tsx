"use client";
import Link from "next/link";
import { type ReactNode, useEffect, useRef } from "react";
import { Icon } from "@/components/Icon";
import { dayNumber, prevDay, useToday } from "@/lib/day";
import { useDaily } from "@/lib/daily";
import { pickForDay, seenToday, withOpen, withSeen } from "@/lib/daily-pick";
import { track } from "@/lib/track";

const usePicks = (ids: string[]) => {
  const today = useToday();
  return { today, picks: today ? pickForDay(ids, dayNumber(today)) : [] };
};

/** 「今日 1 / 3」 */
export function TodayCounter({ id, ids }: { id: string; ids: string[] }) {
  const { picks } = usePicks(ids);
  return (
    <>
      今日 {picks.indexOf(id) + 1} / {picks.length}
    </>
  );
}

/** 今日の3本を並べ、画面に半分以上入った1本を「見た」として端末に記録する。最後に「また明日」 */
export function TodayShorts({ ids, cards }: { ids: string[]; cards: Record<string, ReactNode> }) {
  const { today, picks } = usePicks(ids);
  const [log, setLog] = useDaily();
  const logRef = useRef(log);
  useEffect(() => {
    logRef.current = log;
  }, [log]);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!today || !box.current) return;
    const opened = withOpen(logRef.current, today, prevDay(today));
    if (opened !== logRef.current) {
      logRef.current = opened;
      setLog(opened);
      track("daily_open", { from: "today_shorts" });
    }
    const io = new IntersectionObserver(
      (list) => {
        for (const e of list) {
          const id = (e.target as HTMLElement).dataset.today;
          if (!e.isIntersecting || !id) continue;
          const next = withSeen(logRef.current, today, id);
          if (next !== logRef.current) {
            logRef.current = next;
            setLog(next);
            track("today_short", { trip: id, n: next.seen.length });
          }
        }
      },
      { threshold: 0.6 },
    );
    box.current.querySelectorAll("[data-today]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [today, setLog]);

  if (!today) return <div className="h-full" aria-hidden />;
  const seen = seenToday(log, today, picks);

  return (
    <div ref={box} className="contents">
      {picks.map((id) => (
        <div key={id} data-today={id} className="h-full snap-start snap-always">
          {cards[id]}
        </div>
      ))}
      <section className="flex h-full snap-start snap-always flex-col items-center justify-center gap-4 px-6 text-center" aria-label="今日の3本はここまで" data-today-end>
        <span className="grid h-14 w-14 place-items-center rounded-full bg-shu-soft text-shu">
          <Icon name="check" className="h-7 w-7" />
        </span>
        <h2 className="text-xl font-bold">今日の{picks.length}本はここまで</h2>
        <p className="text-sm leading-relaxed text-ink2">
          見た数 <span className="num font-bold text-ink">{seen}</span> / {picks.length}。また明日、ちがう旅が届きます。
          <br />
          気になった旅は、マイ旅で見返せます。
        </p>
        <div className="flex w-full flex-col gap-2">
          <Link href="/me" className="btn btn-main">
            マイ旅を見る
          </Link>
          <Link href="/#quiz" className="btn btn-sub">
            今日の1問に答える
          </Link>
          <Link href="/shorts" className="btn btn-sub">
            ほかの旅ショートも見る
          </Link>
        </div>
      </section>
    </div>
  );
}
