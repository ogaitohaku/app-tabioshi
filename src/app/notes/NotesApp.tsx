"use client";
import Link from "next/link";
import { useState } from "react";
import type { Place, PlaceCategory } from "@/data/types";
import { CATEGORY_ICON } from "@/components/bits";
import { Icon } from "@/components/Icon";
import { RouteMap } from "@/components/RouteMap";
import { Visual } from "@/components/Visual";
import { day, useToday } from "@/lib/day";
import { useMyPlaces } from "@/lib/my-places";
import {
  encodeShared,
  monthRange,
  NOTE_LIMITS,
  type NoteEntry,
  privateCount,
  sortedEntries,
  toShared,
  type TripNote,
  withEntry,
  withNewNote,
  withoutEntry,
  withoutNote,
  withTitle,
} from "@/lib/notes";
import { useNotes } from "@/lib/notes-store";
import { track } from "@/lib/track";
import { useHash } from "@/lib/use-hash";

type Props = { places: Place[]; areaOf: Record<string, string> };

const CAT_LABEL: Record<PlaceCategory, string> = { spot: "絶景・名所", stay: "宿", food: "お店・グルメ", gift: "お土産" };
const CATS: PlaceCategory[] = ["spot", "stay", "food", "gift"];

const noteIdOf = (hash: string | null) => (hash ? (/(?:^#|&)note=([a-z0-9-]+)/.exec(hash)?.[1] ?? null) : null);
/** 日付の表示(例: 11月29日)。この端末の中でだけ出す */
const md = (ymd: string) => `${Number(ymd.slice(5, 7))}月${Number(ymd.slice(8, 10))}日`;

/** 旅ノート。一覧と、1冊の中身(# の後ろの note= で切り替える) */
export function NotesApp(props: Props) {
  const hash = useHash();
  const [store] = useNotes();
  const today = useToday();
  if (hash === null || !today) return <div className="h-64 rounded-xl border border-line bg-card" aria-hidden />;
  const id = noteIdOf(hash);
  const note = id ? store.notes.find((n) => n.id === id) : undefined;
  if (id && !note)
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line bg-card px-6 py-10 text-center">
        <p className="font-bold">このノートは、この端末には見つかりません</p>
        <p className="text-sm text-ink2">旅ノートは書いた端末の中だけに保存されます。消したか、別の端末で書いたノートかもしれません。</p>
        <Link href="/notes" className="btn btn-main">
          旅ノートの一覧へ
        </Link>
      </div>
    );
  return note ? <NoteDetail {...props} note={note} today={today} /> : <NoteList today={today} />;
}

function NoteList({ today }: { today: string }) {
  const [store, setStore] = useNotes();
  const [title, setTitle] = useState("");
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">旅ノート</h1>
        <p className="mt-1 text-sm leading-relaxed text-ink2">旅ごとに、行った絶景・泊まった宿・寄ったお店を、日付とひとことで残せます。リンクで友だちにシェアもできます。</p>
      </div>
      <form
        className="flex flex-col gap-2 rounded-xl border border-line bg-card p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const made = withNewNote(store, title, today);
          setStore(made.store);
          track("note_create", { from: "list" });
          setTitle("");
          location.hash = `note=${made.id}`;
        }}
      >
        <label htmlFor="note-title" className="text-sm font-bold">
          新しい旅ノート
        </label>
        <input
          id="note-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={NOTE_LIMITS.title}
          placeholder="例:冬の別府ふたり旅"
          className="h-11 rounded-xl border border-line bg-card px-3 text-base"
        />
        <button type="submit" className="btn btn-main" disabled={store.notes.length >= NOTE_LIMITS.notes}>
          <Icon name="plus" className="h-4 w-4" />
          ノートを作る
        </button>
        {store.notes.length >= NOTE_LIMITS.notes && <p className="text-xs text-mute">ノートは{NOTE_LIMITS.notes}冊までです。古いノートを消すと作れます。</p>}
      </form>

      {store.notes.length ? (
        <ul className="flex flex-col gap-2.5" aria-label="旅ノートの一覧">
          {store.notes.map((n) => (
            <li key={n.id}>
              <Link href={`/notes#note=${n.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-card p-3" data-note={n.id}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-shu-soft text-shu">
                  <Icon name="pen" className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{n.title}</span>
                  <span className="block text-xs text-mute">
                    <span className="num">{n.entries.length}</span>件{n.entries.length > 0 && ` ・ ${monthRange(n.entries.map((e) => e.date))}`}
                  </span>
                </span>
                <Icon name="arrow" className="h-4 w-4 shrink-0 text-mute" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-line bg-card p-4 text-sm leading-relaxed text-ink2">
          まだノートはありません。場所のページの「旅ノートに追加」からも作れます。
        </p>
      )}
    </div>
  );
}

function NoteDetail({ note, places, areaOf, today }: Props & { note: TripNote; today: string }) {
  const [store, setStore] = useNotes();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(note.title);
  const [removing, setRemoving] = useState(false);
  const place = (id?: string) => (id ? places.find((p) => p.id === id) : undefined);
  const entries = sortedEntries(note);
  const stops = entries.map((e) => place(e.placeId)).filter((p, i, a): p is Place => Boolean(p) && a.indexOf(p) === i);
  const days = [...new Set(entries.map((e) => e.date))];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link href="/notes" className="text-xs font-bold text-shu">
          旅ノートの一覧
        </Link>
        {renaming ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setStore(withTitle(store, note.id, name));
              setRenaming(false);
            }}
          >
            <label htmlFor="rename" className="sr-only">
              ノートの名前
            </label>
            <input id="rename" value={name} onChange={(e) => setName(e.target.value)} maxLength={NOTE_LIMITS.title} className="h-11 min-w-0 flex-1 rounded-xl border border-line px-3 text-base" />
            <button type="submit" className="btn btn-main">
              決定
            </button>
          </form>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 text-2xl leading-snug font-bold">{note.title}</h1>
            <button type="button" onClick={() => setRenaming(true)} className="btn btn-sub w-11 px-0" aria-label="ノートの名前を変える" title="名前を変える">
              <Icon name="pen" className="h-5 w-5" />
            </button>
          </div>
        )}
        <p className="text-sm text-mute">
          <span className="num">{note.entries.length}</span>件{days.length > 0 && ` ・ ${monthRange(days)}`}
        </p>
      </div>

      {stops.length >= 2 && (
        <section aria-label="行った場所の地図" className="flex flex-col gap-1">
          <RouteMap stops={stops} />
          <p className="text-xs text-mute">タビオシに載っている場所だけを、行った順に結んでいます。</p>
        </section>
      )}

      {entries.length ? (
        <ol className="flex flex-col gap-4" aria-label="記録">
          {days.map((d) => (
            <li key={d} className="flex flex-col gap-2">
              <h2 className="num text-sm font-bold text-ink2">{md(d)}</h2>
              <ul className="flex flex-col gap-2">
                {entries
                  .filter((e) => e.date === d)
                  .map((e) => (
                    <EntryRow key={e.id} entry={e} place={place(e.placeId)} area={areaOf[place(e.placeId)?.videoId ?? ""]} onRemove={() => setStore(withoutEntry(store, note.id, e.id))} />
                  ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-xl border border-dashed border-line bg-card p-4 text-sm leading-relaxed text-ink2">まだ記録はありません。下の「記録を足す」から書けます。</p>
      )}

      <AddEntry note={note} places={places} today={today} />
      <ShareNote note={note} />

      <Link href="/help" className="flex items-center gap-3 rounded-xl border border-line bg-card p-3">
        <Icon name="help" className="h-5 w-5 shrink-0 text-ink2" />
        <span className="min-w-0 flex-1 text-sm font-bold">旅先で困ったとき(荷物・遅れ・忘れ物)</span>
        <Icon name="arrow" className="h-4 w-4 shrink-0 text-mute" />
      </Link>

      <div className="border-t border-line pt-4">
        {removing ? (
          <div className="flex flex-col gap-2 rounded-xl bg-wash p-3" role="alert">
            <p className="text-sm font-bold">「{note.title}」を消しますか?元に戻せません。</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setRemoving(false)} className="btn btn-sub">
                やめる
              </button>
              <button
                type="button"
                onClick={() => {
                  setStore(withoutNote(store, note.id));
                  location.hash = "";
                }}
                className="btn btn-sub text-shu"
              >
                消す
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setRemoving(true)} className="btn btn-sub w-full text-ink2">
            <Icon name="trash" className="h-4 w-4" />
            このノートを消す
          </button>
        )}
      </div>
    </div>
  );
}

function EntryRow({ entry, place, area, onRemove }: { entry: NoteEntry; place?: Place; area?: string; onRemove: () => void }) {
  const title = place?.name ?? entry.name ?? "";
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-line bg-card p-2.5" data-entry={entry.id}>
      <div className="flex gap-3">
        {place ? (
          <Link href={`/places/${place.id}`} className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-line">
            <Visual visual={place.visual} />
          </Link>
        ) : (
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-wash text-ink2">
            <Icon name={CATEGORY_ICON[entry.category]} className="h-6 w-6" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-mute">
            <Icon name={CATEGORY_ICON[entry.category]} className="h-3.5 w-3.5" />
            {CAT_LABEL[entry.category]}
            {area && ` ・ ${area}`}
            {!place && <span className="rounded-full bg-wash px-1.5 text-ink2 ring-1 ring-line">自分で入力・共有しない</span>}
          </p>
          {place ? (
            <Link href={`/places/${place.id}`} className="block leading-snug font-bold">
              {title}
            </Link>
          ) : (
            <p className="leading-snug font-bold">{title}</p>
          )}
          {entry.rating > 0 && (
            <p className="text-sm text-[#E9A23B]" aria-label={`評価 ${entry.rating} / 5`}>
              {"★".repeat(entry.rating)}
              <span className="text-line">{"★".repeat(5 - entry.rating)}</span>
            </p>
          )}
        </div>
        <button type="button" onClick={onRemove} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-mute" aria-label={`「${title}」の記録を消す`}>
          <Icon name="trash" className="h-4 w-4" />
        </button>
      </div>
      {entry.memo && <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink">{entry.memo}</p>}
    </li>
  );
}

function AddEntry({ note, places, today }: { note: TripNote; places: Place[]; today: string }) {
  const [store, setStore] = useNotes();
  const [mine] = useMyPlaces();
  const [placeId, setPlaceId] = useState("");
  const [custom, setCustom] = useState("");
  const [category, setCategory] = useState<PlaceCategory>("spot");
  const [date, setDate] = useState(today);
  const [rating, setRating] = useState(0);
  const [memo, setMemo] = useState("");
  const [msg, setMsg] = useState("");
  // 自分の場所(行った・行きたい)を上に。ほかの掲載中の場所はその下
  const mineIds = new Set([...Object.keys(mine.visited), ...Object.keys(mine.saved)]);
  const ordered = [...places.filter((p) => mineIds.has(p.id)), ...places.filter((p) => !mineIds.has(p.id))];
  const chosen = places.find((p) => p.id === placeId);
  const full = note.entries.length >= NOTE_LIMITS.entries;

  return (
    <section aria-labelledby="add-entry" className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4">
      <h2 id="add-entry" className="text-lg font-bold">
        記録を足す
      </h2>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const next = withEntry(store, note.id, {
            ...(chosen ? { placeId: chosen.id } : { name: custom }),
            category: chosen ? chosen.category : category,
            date: date || day(),
            memo,
            rating,
          });
          if (!next) return setMsg(chosen || custom.trim() ? "足せませんでした(1冊60件まで)。" : "場所を選ぶか、名前を入力してください。");
          const saved = setStore(next);
          track("log_add", { from: "note", kind: chosen ? chosen.category : category, custom: !chosen });
          setMsg(saved ? "記録しました。" : "記録しました。ただし、この端末に保存できませんでした(画面を閉じると消えます)。");
          setPlaceId("");
          setCustom("");
          setRating(0);
          setMemo("");
        }}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="entry-place" className="text-sm font-bold">
            場所
          </label>
          <select id="entry-place" value={placeId} onChange={(e) => setPlaceId(e.target.value)} className="h-11 rounded-xl border border-line bg-card px-3 text-base">
            <option value="">載っていない場所(自分で入力)</option>
            {ordered.map((p) => (
              <option key={p.id} value={p.id}>
                {mineIds.has(p.id) ? "★ " : ""}
                {p.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-mute">★ は「行きたい」「行った」に入れた場所です。</p>
        </div>
        {!chosen && (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="entry-name" className="text-sm font-bold">
                場所の名前
              </label>
              <input
                id="entry-name"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                maxLength={NOTE_LIMITS.name}
                placeholder="例:駅前の足湯"
                className="h-11 rounded-xl border border-line bg-card px-3 text-base"
              />
              <p className="text-xs text-mute">自分で入力した場所は、シェアのリンクには入りません(自宅や宿の近くが分からないように)。</p>
            </div>
            <fieldset className="flex flex-col gap-1">
              <legend className="text-sm font-bold">種類</legend>
              <div className="grid grid-cols-2 gap-2">
                {CATS.map((c) => (
                  <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`btn ${category === c ? "btn-on" : "btn-sub"}`}>
                    <Icon name={CATEGORY_ICON[c]} className="h-4 w-4" />
                    {CAT_LABEL[c]}
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <div className="flex flex-col gap-1">
          <label htmlFor="entry-date" className="text-sm font-bold">
            行った日
          </label>
          <input id="entry-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="h-11 rounded-xl border border-line bg-card px-3 text-base" />
          <p className="text-xs text-mute">時刻は残しません。シェアのリンクには「月」までしか入りません。</p>
        </div>
        <fieldset className="flex flex-col gap-1">
          <legend className="text-sm font-bold">評価(なくてもOK)</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={rating >= n}
                aria-label={`${n}つ星`}
                onClick={() => setRating(rating === n ? 0 : n)}
                className={`grid h-11 w-11 place-items-center rounded-full text-xl ${rating >= n ? "text-[#E9A23B]" : "text-line"}`}
              >
                ★
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1">
          <label htmlFor="entry-memo" className="text-sm font-bold">
            ひとこと
          </label>
          <textarea
            id="entry-memo"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            maxLength={NOTE_LIMITS.memo}
            rows={3}
            placeholder="例:夕方の景色がいちばんきれいだった"
            className="rounded-xl border border-line bg-card p-3 text-base leading-relaxed"
          />
          <p className="num text-right text-xs text-mute">
            {memo.length} / {NOTE_LIMITS.memo}
          </p>
        </div>
        <p className="rounded-xl bg-wash p-3 text-xs leading-relaxed text-ink2">
          ほかの人の顔・車のナンバー・お店の中のようすを書いたり撮ったりするときは、相手やお店のルールに気をつけてください。写真は、いまは記録できません。
        </p>
        <button type="submit" className="btn btn-main" disabled={full}>
          <Icon name="plus" className="h-4 w-4" />
          記録する
        </button>
        {msg && (
          <p className="text-sm font-bold text-ink" role="status">
            {msg}
          </p>
        )}
      </form>
    </section>
  );
}

function ShareNote({ note }: { note: TripNote }) {
  const [copied, setCopied] = useState(false);
  const shared = toShared(note);
  const hidden = privateCount(note);
  const url = () => {
    const u = new URL("/notes/view", location.origin);
    u.searchParams.set("ref", "share");
    u.hash = `n=${encodeShared(shared)}`;
    return u.toString();
  };

  async function onShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title: note.title, text: `${note.title}|タビオシの旅ノート`, url: url() });
        track("log_share", { via: "native", count: shared.e.length });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    copy();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      track("log_share", { via: "copy", count: shared.e.length });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby="share-note" className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4">
      <h2 id="share-note" className="text-lg font-bold">
        旅ノートをシェア
      </h2>
      <ul className="flex flex-col gap-1 text-sm leading-relaxed text-ink2">
        <li>入るもの:ノートの名前、タビオシに載っている場所({shared.e.length}件)、行った月、ひとこと、評価</li>
        <li>入らないもの:日にち・時刻、いまいる場所、写真{hidden > 0 && `、自分で入力した場所(${hidden}件)`}</li>
        <li>リンクを受け取った人は、だれでも中身を見られます。LINE などで送ると、そのサービスにもリンクが渡ります。</li>
      </ul>
      {shared.e.length ? (
        <div className="grid grid-cols-2 gap-2">
          <a
            href={`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(typeof location === "undefined" ? "" : url())}`}
            onClick={(e) => {
              e.currentTarget.href = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url())}`;
              track("log_share", { via: "line", count: shared.e.length });
            }}
            target="_blank"
            rel="noopener"
            className="btn btn-sub"
          >
            <span className="grid h-6 shrink-0 place-items-center rounded-md bg-[#06C755] px-1 text-xs font-bold text-white">LINE</span>
            LINEで送る
          </a>
          <button type="button" onClick={onShare} className="btn btn-sub">
            <Icon name={copied ? "check" : "share"} className="h-4 w-4" />
            {copied ? "コピーしました" : "リンクを共有"}
          </button>
        </div>
      ) : (
        <p className="text-sm text-mute">タビオシに載っている場所を1件以上記録すると、シェアできます。</p>
      )}
    </section>
  );
}
