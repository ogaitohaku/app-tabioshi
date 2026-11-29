"use client";
// 再投稿の下書き → 確認 → 送る。送り先(OGA の投稿窓口)はまだないので「未接続」で止まり、下書きは残る。
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  checkFile,
  checkSourceUrl,
  duplicatesOf,
  emptyDraft,
  FILE_STATUS_MESSAGE,
  IMAGE_TYPES,
  openDraft,
  PLATFORM_LABEL,
  problemsOf,
  REPOST_LIMITS,
  submitRepost,
  VIDEO_TYPES,
  type FileStatus,
  type Problem,
  type RepostDraft,
  type Rights,
  type SubmitResult,
} from "@/lib/repost";
import { createQueue } from "@/lib/idb";
import { deleteDraftFile, getDraftFile, newId, putDraftFile, useCreatorProfile, useRepostDrafts } from "@/lib/repost-store";

export type PlaceOption = { id: string; name: string; area: string; category: string };
export type Work = { id: string; url: string; label: string };

const onHash = (l: () => void) => {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
};

const RIGHTS: { key: keyof Rights; label: string }[] = [
  { key: "own", label: "自分で撮影・制作した作品で、タビオシに載せる権利がある" },
  { key: "music", label: "BGM・音声は再利用できる(音声なし・自作・再利用が許された音源)" },
  { key: "people", label: "写っている人に、載せる許可をもらった(または人が写っていない)" },
  { key: "privacy", label: "未成年・病院・職場の情報や、住所・自宅がわかるものが写っていない" },
];

export function RepostForm({ places, works }: { places: PlaceOption[]; works: Work[] }) {
  const hash = useSyncExternalStore(
    onHash,
    () => location.hash,
    () => "",
  );
  const hashId = hash.match(/^#d=([0-9a-z]{6,24})$/)?.[1] ?? null;
  return <Editor key={hashId ?? "new"} initialId={hashId} places={places} works={works} />;
}

function Editor({ initialId, places, works }: { initialId: string | null; places: PlaceOption[]; works: Work[] }) {
  const router = useRouter();
  const [profile, setProfile] = useCreatorProfile();
  const [drafts, setDrafts] = useRepostDrafts();
  const [id, setId] = useState<string | null>(initialId);
  const [view, setView] = useState<"edit" | "confirm">("edit");
  const [fileError, setFileError] = useState("");
  // ファイル本体の状態。記録(名前・大きさ)があっても、本体を読み戻すか保存し終えるまでは ready にしない
  const [fileStatus, setFileStatus] = useState<FileStatus>("restoring");
  // 文字の下書きを端末に残せたか(failed のときも入力は画面に残す)
  const [textSave, setTextSave] = useState<"idle" | "saved" | "failed">("idle");
  const [preview, setPreview] = useState<{ url: string; kind: "video" | "image" } | null>(null);
  const [showProblems, setShowProblems] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const sendingRef = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // 選び直しのたびに増やす。古い読み戻し・保存の結果で、新しいファイルの状態を上書きしない
  const pickSeq = useRef(0);
  const fileBlob = useRef<Blob | null>(null);
  const [writeQueue] = useState(createQueue);

  const owner = profile?.id ?? "";
  const opened = initialId ? openDraft(drafts, initialId, owner) : null;
  const stored = id ? drafts.find((d) => d.id === id && d.owner === owner) : undefined;
  const draft: RepostDraft = stored ?? emptyDraft(id ?? "", owner, "");

  // 端末に残した元ファイルを読み戻す(再読み込みしても選び直さなくて済むように)
  const fileKey = stored?.file ? `${stored.id}:${stored.file.name}:${stored.file.size}` : "";
  useEffect(() => {
    if (!fileKey || !stored?.file || pickSeq.current > 0) return; // この画面で選んだあとは読み戻さない
    const seq = pickSeq.current;
    const meta = stored.file;
    let url = "";
    let alive = true;
    getDraftFile(stored.owner, stored.id)
      .then((blob) => {
        if (!alive || pickSeq.current !== seq) return;
        if (!blob || blob.size !== meta.size) {
          setFileStatus("missing");
          return;
        }
        fileBlob.current = blob;
        url = URL.createObjectURL(blob);
        setPreview({ url, kind: meta.kind });
        setFileStatus("ready");
      })
      .catch(() => {
        if (alive && pickSeq.current === seq) setFileStatus("read_failed");
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
    // fileKey が変わったときだけ読み直す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileKey]);

  if (initialId && opened && !opened.ok) {
    return (
      <div role="alert" className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4" data-draft-refused={opened.reason}>
        <p className="font-bold">{opened.reason === "forbidden" ? "この下書きは開けません" : "下書きが見つかりません"}</p>
        <p className="text-sm text-ink2">
          {opened.reason === "forbidden"
            ? "下書きは、作った人の名義でだけ開けます。ほかの人の下書きの中身は表示しません。"
            : "消したか、別の端末で作った下書きかもしれません。下書きはこの端末だけに残ります。"}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-main" onClick={() => (location.hash = "")}>
            新しく作る
          </button>
          <Link href="/creator" className="btn btn-sub">
            クリエイターのページへ
          </Link>
        </div>
      </div>
    );
  }

  /** 書くたびに端末へ残す。最初に書いた時点で名義と下書きIDを作る */
  const save = (patch: Partial<RepostDraft>) => {
    const o = owner || newId();
    let did = id;
    if (!did) {
      did = newId();
      setId(did);
      history.replaceState(history.state, "", `#d=${did}`);
    }
    const now = new Date().toISOString();
    const base = drafts.find((d) => d.id === did && d.owner === o) ?? emptyDraft(did, o, now);
    const next = { ...base, ...patch, id: did, owner: o, updatedAt: now };
    const savedDraft = setDrafts([next, ...drafts.filter((d) => d.id !== did)]);
    const savedProfile = owner ? true : setProfile({ id: o, name: "", startedAt: now });
    setTextSave(savedDraft && savedProfile ? "saved" : "failed");
    setResult(null);
    return next;
  };

  /** 文字の下書きをもう一度端末に書く(容量を空けたあとなど) */
  const retryTextSave = () => {
    const okDrafts = setDrafts(drafts);
    const okProfile = profile ? setProfile(profile) : true;
    setTextSave(okDrafts && okProfile ? "saved" : "failed");
  };

  const pickFile = async (f: File | undefined) => {
    setFileError("");
    if (!f) return;
    const r = checkFile(f);
    if (!r.ok) {
      setFileError(r.error);
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    const seq = ++pickSeq.current;
    const next = save({ file: r.file });
    fileBlob.current = null;
    setFileStatus("saving");
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview({ url: URL.createObjectURL(f), kind: r.file.kind });
    try {
      // 前の書き込みが終わってから書く。確定(commit)するまで待つ
      await writeQueue(() => putDraftFile(next.owner, next.id, f));
      if (pickSeq.current !== seq) return; // もっと新しいファイルが選ばれている
      fileBlob.current = f;
      setFileStatus("ready");
    } catch {
      if (pickSeq.current === seq) setFileStatus("save_failed");
    }
  };

  const problems = problemsOf(draft, fileStatus);
  const problemOf = (f: Problem["field"]) => (showProblems ? problems.find((p) => p.field === f)?.message : undefined);
  const myDrafts = drafts.filter((d) => d.owner === owner);
  const dups = duplicatesOf(draft.sourceUrl, [...myDrafts.map((d) => ({ id: d.id, url: d.sourceUrl, label: "あなたの別の下書き" })), ...works], draft.id);
  const src = checkSourceUrl(draft.sourceUrl);
  const byArea = places.reduce<Record<string, PlaceOption[]>>((m, p) => ((m[p.area] ??= []).push(p), m), {});
  const latestOther = !id ? myDrafts.filter((d) => !d.lastAttempt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] : undefined;

  const toConfirm = () => {
    setShowProblems(true);
    if (problems.length) {
      document.getElementById(`f-${problems[0].field}`)?.focus();
      return;
    }
    setView("confirm");
    requestAnimationFrame(() => document.getElementById("confirm-title")?.focus());
  };

  const send = async () => {
    if (sendingRef.current) return; // 二重送信しない
    if (fileStatus !== "ready" || !fileBlob.current) {
      setView("edit");
      setShowProblems(true);
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setAttempts((n) => n + 1);
    try {
      const r = await submitRepost(draft, owner, fileBlob.current);
      setResult(r);
      save({ lastAttempt: { at: new Date().toISOString(), result: r.code } });
      setResult(r);
    } catch {
      setResult({ ok: false, code: "not_connected" });
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const remove = async () => {
    if (!id) return;
    setDrafts(drafts.filter((d) => d.id !== id));
    await deleteDraftFile(owner, id).catch(() => {});
    router.push("/creator");
  };

  if (view === "confirm") {
    return (
      <div className="flex flex-col gap-5" data-repost-confirm data-attempts={attempts}>
        <h2 id="confirm-title" tabIndex={-1} className="text-xl font-bold outline-none">
          内容を確かめる
        </h2>
        <dl className="flex flex-col gap-4 rounded-xl border border-line bg-card p-4">
          <div>
            <dt className="text-xs text-mute">元の作品(この端末のファイル)</dt>
            <dd className="mt-1 flex flex-col gap-2">
              {preview && <Preview {...preview} />}
              <span className="text-sm break-all">{draft.file?.name}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-mute">元の投稿</dt>
            <dd className="text-sm break-all">
              {src.ok && <span className="mr-1 font-bold">{PLATFORM_LABEL[src.source.platform]}</span>}
              {draft.sourceUrl}
            </dd>
            {dups.length > 0 && <DupWarning dups={dups} />}
          </div>
          <div>
            <dt className="text-xs text-mute">説明文</dt>
            <dd className="text-sm leading-relaxed whitespace-pre-wrap">{draft.description}</dd>
          </div>
          <div>
            <dt className="text-xs text-mute">出てくる場所(自己申告)</dt>
            <dd className="text-sm">{places.filter((p) => draft.placeIds.includes(p.id)).map((p) => p.name).join("、")}</dd>
          </div>
          <div>
            <dt className="text-xs text-mute">権利の確認</dt>
            <dd className="text-sm">4つすべて「はい」</dd>
          </div>
        </dl>

        {result?.code === "not_connected" && (
          <div role="alert" className="flex flex-col gap-2 rounded-xl border border-line bg-wash p-4" data-repost-result="not_connected">
            <p className="font-bold">まだ送れません(投稿窓口が未接続)</p>
            <p className="text-sm leading-relaxed text-ink2">
              OGA の投稿窓口がまだつながっていないため、作品は送られていません。
              {textSave === "failed" ? "下書きはまだこの端末に保存できていません(画面を閉じると消えます)。" : "下書きはこの端末に残っています。"}
              窓口がつながったら、ここからもう一度送れます。
            </p>
          </div>
        )}
        {result && result.code !== "not_connected" && (
          <div role="alert" className="rounded-xl border border-line bg-wash p-4 text-sm" data-repost-result={result.code}>
            {result.code === "forbidden" ? "この下書きは、作った人の名義でしか送れません。" : "足りない項目があります。戻って直してください。"}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={send} disabled={sending} aria-disabled={sending} className="btn btn-main" data-repost-send>
            {sending ? "送っています…" : result ? "もう一度送る" : "送る"}
          </button>
          <button
            type="button"
            onClick={() => {
              setView("edit");
              setResult(null);
            }}
            className="btn btn-sub"
            data-repost-back
          >
            戻って直す
          </button>
        </div>
        <p className="text-xs leading-relaxed text-mute">送っても、TikTok・Instagram・YouTube 側の投稿は変わりません。</p>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        toConfirm();
      }}
      noValidate
      data-repost-form
      data-draft-id={id ?? ""}
    >
      {latestOther && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-card px-4 py-3" data-resume>
          <p className="text-sm">書きかけの下書きがあります。</p>
          <a href={`#d=${latestOther.id}`} className="btn btn-sub">
            続きを書く
          </a>
        </div>
      )}
      {id && <TextSaveStatus state={textSave} onRetry={retryTextSave} />}

      {showProblems && problems.length > 0 && (
        <div role="alert" className="rounded-xl border border-shu bg-shu-soft p-4 text-sm" data-problems={problems.length}>
          <p className="font-bold">まだ確認へ進めません({problems.length}つ)</p>
          <ul className="mt-1 list-disc pl-5">
            {problems.map((p) => (
              <li key={p.field}>{p.message}</li>
            ))}
          </ul>
        </div>
      )}

      <Field
        n={1}
        title="元の作品を選ぶ"
        id="f-file"
        error={fileError || problemOf("file")}
        note={draft.file && fileStatus !== "ready" && !problemOf("file") ? FILE_STATUS_MESSAGE[fileStatus] : ""}
      >
        <p className="text-sm text-ink2">
          あなたの端末にある、元の動画か画像を選びます。動画は MP4・WebM・MOV({Math.round(REPOST_LIMITS.videoBytes / 1048576)}MBまで)、画像は JPEG・PNG・WebP(
          {Math.round(REPOST_LIMITS.imageBytes / 1048576)}MBまで)。
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="btn btn-sub cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-shu">
            <input
              ref={fileInput}
              id="f-file"
              type="file"
              accept={[...VIDEO_TYPES, ...IMAGE_TYPES, ".mov"].join(",")}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = ""; // 同じファイルを選び直しても反応するように(保存に失敗したあとなど)
                pickFile(f);
              }}
              className="sr-only"
              data-repost-file
            />
            {draft.file ? "ファイルを選び直す" : "ファイルを選ぶ"}
          </label>
          {!draft.file && <span className="text-sm text-mute">まだ選んでいません</span>}
        </div>
        {draft.file && (
          <div className="flex flex-col gap-2" data-repost-file-ok data-file-status={fileStatus}>
            {preview && <Preview {...preview} />}
            <p className="text-sm break-all">
              選んだファイル: {draft.file.name}({Math.max(1, Math.round(draft.file.size / 1024))}KB)
            </p>
          </div>
        )}
      </Field>

      <Field n={2} title="元の投稿のURL" id="f-sourceUrl" error={problemOf("sourceUrl")}>
        <p className="text-sm text-ink2">TikTok・Instagram・YouTube の、その作品1本のURLです。URLから動画は取り込みません(出典として載せます)。</p>
        <input
          id="f-sourceUrl"
          type="url"
          inputMode="url"
          autoComplete="off"
          value={draft.sourceUrl}
          onChange={(e) => save({ sourceUrl: e.target.value })}
          placeholder="https://www.tiktok.com/@…/video/…"
          className="min-h-11 w-full rounded-lg border border-line bg-paper px-3"
          data-repost-url
        />
        {draft.sourceUrl && src.ok && <p className="text-sm text-ink2">{PLATFORM_LABEL[src.source.platform]}の投稿として載せます。</p>}
        {dups.length > 0 && <DupWarning dups={dups} />}
      </Field>

      <Field n={3} title="説明文" id="f-description" error={problemOf("description")}>
        <textarea
          id="f-description"
          rows={4}
          maxLength={REPOST_LIMITS.description + 50}
          value={draft.description}
          onChange={(e) => save({ description: e.target.value })}
          className="w-full rounded-lg border border-line bg-paper px-3 py-2 leading-relaxed"
          data-repost-desc
        />
        <p className={`text-right text-xs num ${draft.description.length > REPOST_LIMITS.description ? "text-shu" : "text-mute"}`}>
          {draft.description.length} / {REPOST_LIMITS.description}
        </p>
      </Field>

      <Field n={4} title="作品に出てくる場所" id="f-placeIds" error={problemOf("placeIds")}>
        <p className="text-sm text-ink2">タビオシに載っている場所から選びます。自宅や、いまいる場所は選べません。</p>
        <div id="f-placeIds" tabIndex={-1} className="flex flex-col gap-3 outline-none">
          {Object.entries(byArea).map(([area, list]) => (
            <fieldset key={area} className="flex flex-col gap-1">
              <legend className="mb-1 text-xs font-bold text-mute">{area}</legend>
              <div className="flex flex-wrap gap-2">
                {list.map((p) => {
                  const on = draft.placeIds.includes(p.id);
                  return (
                    <label key={p.id} className={`btn cursor-pointer px-3 ${on ? "btn-on" : "btn-sub"}`}>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={() =>
                          save({ placeIds: on ? draft.placeIds.filter((x) => x !== p.id) : [...draft.placeIds, p.id].slice(0, REPOST_LIMITS.places) })
                        }
                        data-repost-place={p.id}
                      />
                      {p.name}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </Field>

      <Field n={5} title="権利の確認" id="f-rights" error={problemOf("rights")}>
        <div id="f-rights" tabIndex={-1} className="flex flex-col gap-2 outline-none">
          {RIGHTS.map((r) => (
            <label key={r.key} className="flex min-h-11 items-start gap-3 rounded-lg border border-line bg-paper px-3 py-2.5">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-shu"
                checked={draft.rights[r.key]}
                onChange={(e) => save({ rights: { ...draft.rights, [r.key]: e.target.checked } })}
                data-repost-right={r.key}
              />
              <span className="text-sm leading-relaxed">{r.label}</span>
            </label>
          ))}
        </div>
        <p className="text-xs leading-relaxed text-mute">当てはまらないものがあるときは送れません。他人の作品の収集や、透かし(ロゴ)の除去はしないでください。</p>
      </Field>

      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-main" data-repost-next>
          確認へ進む
        </button>
        {id &&
          (confirmDelete ? (
            <span className="flex flex-wrap gap-2">
              <button type="button" onClick={remove} className="btn btn-sub" data-repost-delete-yes>
                はい、消す
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="btn btn-sub">
                やめる
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="btn btn-sub" data-repost-delete>
              この下書きを消す
            </button>
          ))}
      </div>
    </form>
  );
}

function Field({ n, title, id, error, note, children }: { n: number; title: string; id: string; error?: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="font-bold">
        <span className="mr-2 text-shu num">{n}</span>
        {title}
      </h2>
      {children}
      {error && (
        <p className="text-sm font-bold text-shu" data-field-error={id}>
          {error}
        </p>
      )}
      {note && <p className="text-sm text-ink2">{note}</p>}
    </section>
  );
}

function Preview({ url, kind }: { url: string; kind: "video" | "image" }) {
  return kind === "video" ? (
    <video src={`${url}#t=0.5`} controls muted playsInline preload="metadata" className="max-h-72 w-auto max-w-full rounded-lg bg-wash" data-repost-preview="video" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="選んだ画像" className="max-h-72 w-auto max-w-full rounded-lg bg-wash" data-repost-preview="image" />
  );
}

function DupWarning({ dups }: { dups: Work[] }) {
  return (
    <p role="status" className="rounded-lg border border-shu bg-shu-soft px-3 py-2 text-sm" data-dup-warning>
      同じ元URLが、{[...new Set(dups.map((d) => d.label))].join("・")}にもあります。同じ作品を二重に載せないか確かめてください。
    </p>
  );
}

/** 文字の下書きを端末に残せたか。残せないときは隠さずに伝え、入力はそのまま使えるようにする */
function TextSaveStatus({ state, onRetry }: { state: "idle" | "saved" | "failed"; onRetry: () => void }) {
  if (state === "failed")
    return (
      <div role="alert" className="flex flex-col gap-2 rounded-xl border border-shu bg-shu-soft p-4" data-text-save="failed">
        <p className="font-bold">入力をこの端末に保存できませんでした</p>
        <p className="text-sm leading-relaxed">
          空き容量が足りないか、ブラウザが保存を許可していない可能性があります。入力は画面に残っているので、このまま続けられます。ただし、画面を閉じたり再読み込みしたりすると消えます。
        </p>
        <div>
          <button type="button" className="btn btn-sub" onClick={onRetry} data-text-retry>
            もう一度保存する
          </button>
        </div>
      </div>
    );
  return (
    <p role="status" className="text-xs text-mute" data-text-save={state === "saved" ? "saved" : "stored"}>
      {state === "saved" ? "この端末に保存しました。" : "この端末に保存されている下書きです。"}
    </p>
  );
}
