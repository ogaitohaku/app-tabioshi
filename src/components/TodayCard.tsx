"use client";
import Link from "next/link";
import { type ReactNode, useEffect } from "react";
import { dayNumber, prevDay, useToday } from "@/lib/day";
import { useDaily } from "@/lib/daily";
import { pickForDay, seenToday, shownStreak, withOpen } from "@/lib/daily-pick";
import { recentNote } from "@/lib/notes";
import { useNotes } from "@/lib/notes-store";
import { track } from "@/lib/track";
import { useQuizRecord } from "./DailyQuiz";
import { Icon } from "./Icon";

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

/**
 * ホームの上の「今日」カード。今日の3本・今日の1問・(旅の最中なら)旅ノートの記録、を1分で済む形で並べる。
 * 連続日数は自分だけに見える。途切れても罰はなく、お金やポイントとは交換しない
 */
export function TodayCard({ ids, thumbs }: { ids: string[]; thumbs: Record<string, ReactNode> }) {
  const today = useToday();
  const [log, setLog] = useDaily();
  const [quiz] = useQuizRecord();
  const [notes] = useNotes();

  useEffect(() => {
    if (!today) return;
    const next = withOpen(log, today, prevDay(today));
    if (next !== log) {
      setLog(next);
      track("daily_open", { from: "home" });
    }
  }, [today, log, setLog]);

  if (!today) return <section className="mx-4 h-72 rounded-xl border border-line bg-card" aria-hidden />;
  const picks = pickForDay(ids, dayNumber(today));
  const seen = seenToday(log, today, picks);
  const answered = quiz.last === today;
  const yesterday = prevDay(today);
  const onTrip = recentNote(notes, [today, yesterday]);
  const streak = shownStreak(log, today, yesterday);
  const [, m, d] = today.split("-").map(Number);
  const w = WEEK[new Date(`${today}T12:00:00`).getDay()];

  const row = (href: string, icon: "play" | "check" | "pen" | "help", title: string, sub: string, done = false, key?: string) => (
    <li key={key ?? href}>
      <Link href={href} className="flex min-h-14 items-center gap-3 px-3 py-2.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${done ? "bg-shu-soft text-shu" : "bg-wash text-ink2"}`}>
          <Icon name={done ? "check" : icon} fill={icon === "play" && !done} className="h-4.5 w-4.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">{title}</span>
          <span className="block text-xs text-mute">{sub}</span>
        </span>
        <Icon name="arrow" className="h-4 w-4 shrink-0 text-mute" />
      </Link>
    </li>
  );

  return (
    <section aria-labelledby="today" className="mx-4 flex flex-col gap-3 rounded-xl border border-line bg-card p-3" data-today-card>
      <div className="flex items-end justify-between gap-3 px-1">
        <div>
          <h2 id="today" className="text-lg font-bold">
            今日のタビオシ
          </h2>
          <p className="num text-xs text-mute">
            {m}月{d}日({w}) ・ 1分で見終わります
          </p>
        </div>
        {streak > 1 && (
          <p className="rounded-full bg-shu-soft px-3 py-1 text-xs font-bold text-shu" data-open-streak>
            <span className="num text-sm">{streak}</span>日つづけて開いています
          </p>
        )}
      </div>
      <Link href="/shorts/today" className="grid grid-cols-3 gap-1.5" aria-label={`今日の${picks.length}本を見る`}>
        {picks.map((id) => (
          <span key={id} className="relative aspect-[3/4] overflow-hidden rounded-lg bg-line">
            {thumbs[id]}
          </span>
        ))}
      </Link>
      <ul className="-mx-3 divide-y divide-line border-t border-line">
        {row("/shorts/today", "play", `今日の${picks.length}本を見る`, seen >= picks.length ? "今日の分は見終わりました。また明日" : `見た数 ${seen} / ${picks.length}`, seen >= picks.length)}
        {row("/#quiz", "check", "今日の1問", answered ? "答えました。また明日" : "旅の予習クイズに答える", answered, "quiz")}
        {onTrip
          ? row(`/notes#note=${onTrip.id}`, "pen", `「${onTrip.title}」に今日の記録を書く`, "行った場所とひとことを残す")
          : row("/notes", "pen", "旅ノート", "行った場所を、旅ごとに記録してシェア")}
        {row("/help", "help", "旅先で困ったら", "荷物を置きたい・送りたい・電車の遅れ")}
      </ul>
    </section>
  );
}
