"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PlaceCategory } from "@/data/types";
import { day } from "@/lib/day";
import { withEntry, withNewNote } from "@/lib/notes";
import { useNotes } from "@/lib/notes-store";
import { track } from "@/lib/track";
import { Icon } from "./Icon";

/**
 * 場所を旅ノートに足す。どのノートに入れるかを下から出る小さな画面で選ぶ(ノートが無ければ、その場で作る)。
 * 行った日は今日で入る。ひとこと・評価はノートの画面であとから書ける
 */
export function AddToNoteButton({ placeId, category, name, iconOnly = false }: { placeId: string; category: PlaceCategory; name: string; iconOnly?: boolean }) {
  const [store, setStore] = useNotes();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<{ id: string; title: string; saved: boolean } | null>(null);
  const [title, setTitle] = useState("");
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  function add(noteId: string, base = store) {
    const next = withEntry(base, noteId, { placeId, category, date: day(), memo: "", rating: 0 });
    const note = (next ?? base).notes.find((n) => n.id === noteId);
    if (!next || !note) {
      setDone({ id: noteId, title: note?.title ?? "", saved: false });
      return;
    }
    const saved = setStore(next);
    track("log_add", { from: "place", kind: category });
    setDone({ id: noteId, title: note.title, saved });
  }

  function addToNew() {
    const made = withNewNote(store, title, day());
    track("note_create", { from: "place" });
    add(made.id, made.store);
    setTitle("");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDone(null);
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-label={iconOnly ? "旅ノートに追加" : undefined}
        title={iconOnly ? "旅ノートに追加" : undefined}
        className={`btn btn-sub shrink-0 ${iconOnly ? "w-11 px-0" : ""}`}
      >
        <Icon name="pen" className={iconOnly ? "h-5 w-5" : "h-4 w-4"} />
        {!iconOnly && "旅ノートに追加"}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/20" onClick={() => setOpen(false)}>
          <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-note-title"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[80vh] w-full max-w-[480px] flex-col gap-3 overflow-y-auto rounded-t-xl border border-line bg-card p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] outline-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p id="add-note-title" className="font-bold">
                  旅ノートに追加
                </p>
                <p className="truncate text-sm text-ink2">{name}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="閉じる" className="grid h-11 w-11 shrink-0 place-items-center rounded-full">
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>

            {done ? (
              <div className="flex flex-col gap-3" role="status">
                {done.title ? (
                  <p className="rounded-xl bg-shu-soft p-3 text-sm font-bold text-ink">
                    「{done.title}」に追加しました(行った日は今日)。
                    {!done.saved && <span className="mt-1 block font-normal text-ink2">この端末に保存できませんでした。画面を閉じると消えます。</span>}
                  </p>
                ) : (
                  <p className="rounded-xl bg-wash p-3 text-sm text-ink2">このノートはいっぱいです(1冊60件まで)。別のノートを選んでください。</p>
                )}
                <Link href={`/notes#note=${done.id}`} className="btn btn-main">
                  ノートを開いて、ひとことを書く
                </Link>
                <button type="button" onClick={() => setOpen(false)} className="btn btn-sub">
                  閉じる
                </button>
              </div>
            ) : (
              <>
                {store.notes.length > 0 && (
                  <ul className="flex flex-col gap-2">
                    {store.notes.map((n) => (
                      <li key={n.id}>
                        <button type="button" onClick={() => add(n.id)} className="btn btn-sub w-full justify-between">
                          <span className="truncate">{n.title}</span>
                          <span className="num shrink-0 text-xs font-normal text-mute">{n.entries.length}件</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <form
                  className="flex flex-col gap-2 rounded-xl bg-wash p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addToNew();
                  }}
                >
                  <label htmlFor="new-note-title" className="text-sm font-bold">
                    新しい旅ノートを作って追加
                  </label>
                  <input
                    id="new-note-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={30}
                    placeholder="例:冬の別府ふたり旅"
                    className="h-11 rounded-xl border border-line bg-card px-3 text-base"
                  />
                  <button type="submit" className={`btn ${store.notes.length ? "btn-sub" : "btn-main"}`}>
                    <Icon name="plus" className="h-4 w-4" />
                    作って追加
                  </button>
                </form>
                <p className="text-xs leading-relaxed text-mute">旅ノートはこの端末の中だけに保存されます。行った日は今日の日付で入ります(時刻は残しません)。</p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
