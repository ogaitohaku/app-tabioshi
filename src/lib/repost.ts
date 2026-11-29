// クリエイターが自分の過去作品を、出てくる場所と結びつけてタビオシに載せるための下書き。
// 元の動画・画像は本人の端末にあるファイルだけを使う。URL から動画を取ってくることはしない。
// 送り先(OGA の投稿窓口)はまだないので、送ると「未接続」で止まり、下書きは端末に残る。

export const REPOST_LIMITS = {
  videoBytes: 200 * 1024 * 1024,
  imageBytes: 20 * 1024 * 1024,
  description: 500,
  places: 10,
};

export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type RepostFile = { name: string; type: string; size: number; kind: "video" | "image" };

export type Rights = {
  /** 自分で撮影・制作した作品で、再投稿する権利がある */
  own: boolean;
  /** BGM は再利用できる(音声なし・自作・再利用が許された音源) */
  music: boolean;
  /** 写っている人に許可をもらった(または人が写っていない) */
  people: boolean;
  /** 未成年・病院・職場など、個人が特定できる情報が写っていない */
  privacy: boolean;
};

export type RepostDraft = {
  v: 1;
  id: string;
  /** 作ったクリエイター名義(この端末で作った名義の id)。違う名義の下書きは開かない */
  owner: string;
  createdAt: string;
  updatedAt: string;
  file: RepostFile | null;
  sourceUrl: string;
  description: string;
  placeIds: string[];
  rights: Rights;
  /** 送ろうとした記録。成功はまだ起きない(投稿窓口が未接続のため) */
  lastAttempt?: { at: string; result: SubmitResult["code"] };
};

export const NO_RIGHTS: Rights = { own: false, music: false, people: false, privacy: false };

const ext = (name: string) => name.toLowerCase().split(".").pop() ?? "";
const EXT_TYPE: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

const mb = (b: number) => `${Math.round(b / 1024 / 1024)}MB`;

/** 選ばれたファイルを確かめる。種類が空のとき(一部の端末)は拡張子で判断する */
export function checkFile(f: { name: string; type: string; size: number }): { ok: true; file: RepostFile } | { ok: false; error: string } {
  const type = f.type || EXT_TYPE[ext(f.name)] || "";
  const kind = VIDEO_TYPES.includes(type) ? "video" : IMAGE_TYPES.includes(type) ? "image" : null;
  if (!kind) return { ok: false, error: "この形式は使えません。動画は MP4・WebM・MOV、画像は JPEG・PNG・WebP を選んでください。" };
  if (f.size <= 0) return { ok: false, error: "ファイルが空です。別のファイルを選んでください。" };
  const max = kind === "video" ? REPOST_LIMITS.videoBytes : REPOST_LIMITS.imageBytes;
  if (f.size > max) return { ok: false, error: `${kind === "video" ? "動画" : "画像"}は${mb(max)}までです(選んだファイルは${mb(f.size)})。` };
  return { ok: true, file: { name: f.name.slice(0, 120), type, size: f.size, kind } };
}

export type Source = { platform: "tiktok" | "instagram" | "youtube"; normalized: string };
export const PLATFORM_LABEL = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube" } as const;

/** 元の投稿URLを確かめ、重複を見つけるための形にそろえる。URL から動画は取らない */
export function checkSourceUrl(input: string): { ok: true; source: Source } | { ok: false; error: string } {
  const s = input.trim();
  if (!s) return { ok: false, error: "元の投稿のURLを入れてください。" };
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return { ok: false, error: "URLの形ではありません。https:// から始まる投稿のURLを貼ってください。" };
  }
  if (u.protocol !== "https:") return { ok: false, error: "https:// から始まるURLを入れてください。" };
  const host = u.hostname.toLowerCase().replace(/^(www\.|m\.|vm\.)/, "");
  const path = u.pathname.replace(/\/+$/, "");
  let platform: Source["platform"] | null = null;
  let normalized = "";
  if (host === "tiktok.com") {
    platform = "tiktok";
    normalized = `tiktok.com${path}`;
  } else if (host === "instagram.com") {
    platform = "instagram";
    normalized = `instagram.com${path}`;
  } else if (host === "youtube.com" || host === "youtu.be") {
    platform = "youtube";
    const id = host === "youtu.be" ? path.slice(1) : u.searchParams.get("v") || path.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] || "";
    normalized = id ? `youtube:${id}` : `youtube.com${path}`;
  }
  if (!platform) return { ok: false, error: "TikTok・Instagram・YouTube の投稿URLを入れてください。" };
  if (!path || path === "/") return { ok: false, error: "アカウントのトップではなく、作品1本のURLを入れてください。" };
  return { ok: true, source: { platform, normalized: normalized.toLowerCase() } };
}

/** 同じ元URLの下書き・掲載中の作品を探す(警告用) */
export function duplicatesOf(url: string, others: { id: string; url: string; label: string }[], selfId?: string) {
  const me = checkSourceUrl(url);
  if (!me.ok) return [];
  return others.filter((o) => {
    if (o.id === selfId) return false;
    const r = checkSourceUrl(o.url);
    return r.ok && r.source.normalized === me.source.normalized;
  });
}

export type Problem = { field: "file" | "sourceUrl" | "description" | "placeIds" | "rights"; message: string };

/** 端末にあるファイル本体の状態。ready 以外は確認へ進めない */
export type FileStatus = "ready" | "restoring" | "saving" | "missing" | "save_failed" | "read_failed";

export const FILE_STATUS_MESSAGE: Record<Exclude<FileStatus, "ready">, string> = {
  restoring: "前に選んだファイルを読み戻しています。終わるまでお待ちください。",
  saving: "選んだファイルをこの端末に保存しています。終わるまでお待ちください。",
  missing: "前に選んだファイルが、この端末に見つかりませんでした。もう一度選んでください。",
  save_failed: "選んだファイルをこの端末に保存できませんでした(空き容量が足りない など)。もう一度選んでください。",
  read_failed: "前に選んだファイルを読み戻せませんでした。もう一度選んでください。",
};

/**
 * 確認画面へ進む前に足りないものを並べる。
 * ファイルは名前や大きさの記録だけでは足りず、本体が端末にあること(fileStatus が ready)を求める
 */
export function problemsOf(d: RepostDraft, fileStatus: FileStatus): Problem[] {
  const out: Problem[] = [];
  if (!d.file) out.push({ field: "file", message: "元の動画か画像を、端末から選んでください。URLだけでは作品を取り込めません。" });
  else if (fileStatus !== "ready") out.push({ field: "file", message: FILE_STATUS_MESSAGE[fileStatus] });
  const src = checkSourceUrl(d.sourceUrl);
  if (!src.ok) out.push({ field: "sourceUrl", message: src.error });
  if (!d.description.trim()) out.push({ field: "description", message: "説明文を入れてください。" });
  else if (d.description.length > REPOST_LIMITS.description) out.push({ field: "description", message: `説明文は${REPOST_LIMITS.description}文字までです。` });
  if (!d.placeIds.length) out.push({ field: "placeIds", message: "作品に出てくる場所を1つ以上選んでください。" });
  if (!Object.values(d.rights).every(Boolean)) out.push({ field: "rights", message: "権利の確認に、すべて答えてください。当てはまらないときは送れません。" });
  return out;
}

export type SubmitResult = { ok: false; code: "not_connected" | "invalid" | "forbidden" };

/**
 * 投稿窓口へ送る。ファイル本体も受け取る(記録だけでは送らない)。
 * 窓口(API)がまだないので、中身を確かめたうえで必ず「未接続」を返す。
 * 成功したように見せない。窓口ができたらここだけを差し替える
 */
export async function submitRepost(d: RepostDraft, owner: string, file: Blob | null, wait = 600): Promise<SubmitResult> {
  if (d.owner !== owner) return { ok: false, code: "forbidden" };
  const hasFile = !!file && !!d.file && file.size === d.file.size;
  if (problemsOf(d, hasFile ? "ready" : "missing").length) return { ok: false, code: "invalid" };
  await new Promise((r) => setTimeout(r, wait));
  return { ok: false, code: "not_connected" };
}

export function emptyDraft(id: string, owner: string, now = new Date().toISOString()): RepostDraft {
  return { v: 1, id, owner, createdAt: now, updatedAt: now, file: null, sourceUrl: "", description: "", placeIds: [], rights: { ...NO_RIGHTS } };
}

/** 端末に残した下書きを読む。形が崩れたものは外す(ほかは残す) */
export function normalizeDrafts(raw: unknown): RepostDraft[] {
  if (!Array.isArray(raw)) return [];
  const out: RepostDraft[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const d = r as Partial<RepostDraft>;
    if (d.v !== 1 || typeof d.id !== "string" || typeof d.owner !== "string") continue;
    out.push({
      ...emptyDraft(d.id, d.owner, typeof d.createdAt === "string" ? d.createdAt : ""),
      updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : "",
      file: d.file && typeof d.file === "object" ? d.file : null,
      sourceUrl: typeof d.sourceUrl === "string" ? d.sourceUrl : "",
      description: typeof d.description === "string" ? d.description : "",
      placeIds: Array.isArray(d.placeIds) ? d.placeIds.filter((x): x is string => typeof x === "string").slice(0, REPOST_LIMITS.places) : [],
      rights: { ...NO_RIGHTS, ...(d.rights && typeof d.rights === "object" ? d.rights : {}) },
      lastAttempt: d.lastAttempt,
    });
  }
  return out;
}

/** 開いてよい下書きか。名義が違えば中身を返さない */
export function openDraft(drafts: RepostDraft[], id: string, owner: string): { ok: true; draft: RepostDraft } | { ok: false; reason: "missing" | "forbidden" } {
  const d = drafts.find((x) => x.id === id);
  if (!d) return { ok: false, reason: "missing" };
  if (d.owner !== owner) return { ok: false, reason: "forbidden" };
  return { ok: true, draft: d };
}
