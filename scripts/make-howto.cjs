// 使い方動画を、実際の画面を操作して撮る。字幕(VTT)・サムネイル・全文の手順もここで作る。
// 使い方: npm run build && npx next start -p 3100 を動かしたまま
//   BASE=http://localhost:3100 SAMPLE=<架空の作品の動画> node scripts/make-howto.cjs
// 必要: playwright(chromium)、ffmpeg(libx264・libvpx-vp9)。人物・作品・お店はすべて架空のデータ。
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const B = process.env.BASE || "http://localhost:3100";
const SAMPLE = process.env.SAMPLE; // 再投稿の素材(架空の作品)
const OUT = path.join(__dirname, "../public/howto");
const META = path.join(__dirname, "../src/data/howto-steps.json");
const TMP = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "howto-"));
const MIN = 4.2; // 字幕1つを出しておく最短の秒数
const W = 390,
  H = 844;

// 押したところに丸を出す(動画で操作がわかるように)。動きを減らす設定の人も見る動画なので、丸は動かさず短く出すだけ
const TAP = () => {
  addEventListener(
    "pointerdown",
    (e) => {
      const d = document.createElement("div");
      d.style.cssText = `position:fixed;left:${e.clientX - 22}px;top:${e.clientY - 22}px;width:44px;height:44px;border-radius:50%;background:rgba(232,80,46,.28);border:2px solid #e8502e;pointer-events:none;z-index:99999`;
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 700);
    },
    true,
  );
};

async function record(id, seed, run) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, recordVideo: { dir: TMP, size: { width: W * 2, height: H * 2 } }, locale: "ja-JP", reducedMotion: "reduce" });
  await ctx.addInitScript(seed);
  await ctx.addInitScript(TAP);
  const p = await ctx.newPage();
  const t0 = Date.now();
  const cues = [];
  let start = 0;
  let poster = false;
  const api = {
    p,
    /** 字幕を1つ始める(前の字幕はここで終わる)。読み切れるよう、前の字幕から最低 MIN 秒あける */
    say: async (text) => {
      const last = cues.at(-1);
      const since = last ? (Date.now() - t0) / 1000 - last.t : Infinity;
      if (since < MIN) await p.waitForTimeout((MIN - since) * 1000);
      cues.push({ t: (Date.now() - t0) / 1000, text });
    },
    pause: (ms = 1400) => p.waitForTimeout(ms),
    begin: () => (start = (Date.now() - t0) / 1000),
    poster: async () => {
      await p.screenshot({ path: path.join(TMP, `${id}.png`) });
      poster = true;
    },
    scrollTo: async (loc) => {
      await loc.scrollIntoViewIfNeeded();
      await p.waitForTimeout(500);
    },
    tap: async (loc) => {
      await loc.scrollIntoViewIfNeeded();
      await p.waitForTimeout(350);
      await loc.click();
    },
  };
  await run(api);
  const end = (Date.now() - t0) / 1000;
  const raw = await p.video().path();
  await ctx.close();
  await b.close();
  if (!poster) throw new Error("poster missing");

  const dur = end - start;
  const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]);
  const vf = "scale=540:-2,format=yuv420p";
  ff(["-ss", start.toFixed(2), "-i", raw, "-t", dur.toFixed(2), "-vf", vf, "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-movflags", "+faststart", "-an", path.join(OUT, `${id}.mp4`)]);
  ff(["-ss", start.toFixed(2), "-i", raw, "-t", dur.toFixed(2), "-vf", vf, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "38", "-row-mt", "1", "-an", path.join(OUT, `${id}.webm`)]);
  ff(["-i", path.join(TMP, `${id}.png`), "-vf", "scale=540:-2", "-q:v", "4", path.join(OUT, `${id}.jpg`)]);

  const ts = (s) => {
    const x = Math.max(0, s);
    const hh = String(Math.floor(x / 3600)).padStart(2, "0");
    const mm = String(Math.floor((x % 3600) / 60)).padStart(2, "0");
    const ss = (x % 60).toFixed(3).padStart(6, "0");
    return `${hh}:${mm}:${ss}`;
  };
  const rel = cues.map((c) => ({ ...c, t: c.t - start }));
  const vtt = ["WEBVTT", ""];
  rel.forEach((c, i) => {
    const to = i + 1 < rel.length ? rel[i + 1].t - 0.05 : dur;
    vtt.push(String(i + 1), `${ts(c.t)} --> ${ts(to)}`, c.text, "");
  });
  fs.writeFileSync(path.join(OUT, `${id}.vtt`), vtt.join("\n"));
  return { id, seconds: Math.round(dur), steps: rel.map((c) => c.text) };
}

const fresh = () => {
  if (sessionStorage.getItem("seeded")) return;
  sessionStorage.setItem("seeded", "1");
  localStorage.clear();
  localStorage.setItem("tabioshi.welcome", JSON.stringify({ closed: true }));
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const meta = {};

  // 1. はじめての方: 保存 → 相談 → 決める
  meta["first-trip"] = await record("first-trip", fresh, async ({ p, say, pause, begin, poster, tap, scrollTo }) => {
    await p.goto(`${B}/trips/otaru`, { waitUntil: "networkidle" });
    begin();
    await say("気になる旅程を開きます。動画に出てきた場所が、回る順に並んでいます");
    await pause(2600);
    await scrollTo(p.getByRole("button", { name: "行きたいに保存" }).nth(1));
    await say("行きたい場所で「行きたいに保存」を押します");
    await pause(900);
    await tap(p.getByRole("button", { name: "行きたいに保存" }).nth(1));
    await pause(900);
    await tap(p.getByRole("button", { name: "行きたいに保存" }).nth(1));
    await pause(1400);
    await say("保存した場所は、マイ旅に並びます");
    await tap(p.locator('nav[aria-label="メイン"] a[href="/me"]'));
    await p.waitForURL(/\/me$/);
    await pause(2400);
    await say("「同行者と行き先を決める」で、保存した場所を候補にします");
    await tap(p.getByRole("link", { name: /同行者と行き先を決める/ }));
    await p.getByText("1. 候補を選ぶ").waitFor();
    await pause(1400);
    await poster();
    await say("候補を選び、相談の名前とあなたの呼び名を入れます");
    for (const k of ["p:otaru-canal", "p:kitanoshizuku"]) {
      await tap(p.locator(`[data-candidate="${k}"]`));
      await pause(600);
    }
    const t = p.getByRole("textbox", { name: /相談の名前/ });
    await t.scrollIntoViewIfNeeded();
    await t.pressSequentially("冬の小樽", { delay: 120 });
    await p.getByRole("textbox", { name: /呼び名/ }).pressSequentially("ゆう", { delay: 120 });
    await pause(800);
    await say("リンクを作り、LINE などで同行者に送ります");
    await tap(p.getByRole("button", { name: "候補のリンクを作る" }));
    await p.getByText("あなたが作った相談").waitFor();
    await pause(2600);
    await say("行きたいところを選んでもらい、そろったら「ここに決める」を押します");
    await tap(p.locator('[data-plan-item="p:otaru-canal"]').getByRole("button", { name: "行きたい" }));
    await pause(700);
    await tap(p.getByRole("button", { name: "選んだ内容をリンクに入れる" }));
    await pause(1200);
    await tap(p.getByRole("button", { name: "ここに決める" }).first());
    await p.locator("[data-plan-decided]").waitFor();
    await pause(2200);
    await say("決めた行き先はマイ旅のいちばん上に出て、地図もすぐ開けます");
    await tap(p.locator('nav[aria-label="メイン"] a[href="/me"]'));
    await p.waitForURL(/\/me$/);
    await p.locator("[data-me-decided]").waitFor();
    await pause(3600);
  });

  // 2. クリエイター: 再投稿の下書き → 確認 → 送る(窓口は未接続)
  meta.repost = await record("repost", fresh, async ({ p, say, pause, begin, poster, tap, scrollTo }) => {
    await p.goto(`${B}/me`, { waitUntil: "networkidle" });
    await p.locator("[data-creator-entry]").scrollIntoViewIfNeeded();
    begin();
    await say("マイ旅のいちばん下の「旅行クリエイターの方へ」から始めます");
    await pause(2200);
    await tap(p.locator("[data-creator-entry]"));
    await p.waitForURL(/\/creator$/);
    await pause(1600);
    await say("「作品を再投稿する」を押します。使うかどうかは自由です");
    await pause(800);
    await tap(p.locator("[data-creator-start]"));
    await p.waitForURL(/\/creator\/repost/);
    await pause(1400);
    await say("あなたの端末にある元の動画を選びます。URLだけでは取り込みません");
    await pause(1000);
    await p.locator("[data-repost-file]").setInputFiles(SAMPLE);
    await p.locator("[data-repost-file-ok]").waitFor();
    await pause(1800);
    await say("元の投稿のURLと、説明文を入れます");
    const url = p.locator("[data-repost-url]");
    await scrollTo(url);
    await url.pressSequentially("https://www.tiktok.com/@sample_tabi/video/1234567890", { delay: 25 });
    await pause(600);
    const desc = p.locator("[data-repost-desc]");
    await desc.scrollIntoViewIfNeeded();
    await desc.pressSequentially("小樽運河の夜。ガス灯がつく17時ごろがいちばんきれいでした。", { delay: 55 });
    await pause(900);
    await say("作品に出てくる場所を、載っている場所から選びます");
    for (const id of ["otaru-canal", "kitanoshizuku"]) {
      await tap(p.locator(`label:has([data-repost-place="${id}"])`));
      await pause(700);
    }
    await pause(600);
    await say("権利の確認に答えます。音楽や写っている人も確かめます");
    for (const k of ["own", "music", "people", "privacy"]) {
      await tap(p.locator(`[data-repost-right="${k}"]`));
      await pause(450);
    }
    await pause(700);
    await say("「確認へ進む」で、送る前に中身を見直します");
    await tap(p.locator("[data-repost-next]"));
    await p.locator("[data-repost-confirm]").waitFor();
    await p.evaluate(() => scrollTo(0, 0));
    await pause(1600);
    await poster();
    await pause(800);
    await say("「送る」を押します。投稿窓口はまだつながっていないので「未接続」と出ます");
    await tap(p.locator("[data-repost-send]"));
    await p.locator('[data-repost-result="not_connected"]').waitFor();
    await pause(3000);
    await say("下書きは端末に残り、クリエイターのページから続きを開けます");
    await tap(p.getByRole("button", { name: "戻る" }));
    await p.waitForURL(/\/creator$/);
    await p.locator("[data-draft-row]").first().waitFor();
    await scrollTo(p.locator("[data-creator-drafts]"));
    await pause(3200);
  });

  // 3. 実績とファンの見方(下書きが1つある状態)
  meta.achievements = await record(
    "achievements",
    () => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.clear();
      localStorage.setItem("tabioshi.welcome", JSON.stringify({ closed: true }));
      localStorage.setItem("tabioshi.creator", JSON.stringify({ id: "samplecreator1", name: "", startedAt: "2026-10-19T00:00:00.000Z" }));
      localStorage.setItem(
        "tabioshi.repostDrafts",
        JSON.stringify([
          {
            v: 1,
            id: "sampledraft01",
            owner: "samplecreator1",
            createdAt: "2026-10-19T00:00:00.000Z",
            updatedAt: "2026-10-19T00:00:00.000Z",
            file: { name: "otaru-night-sample.mp4", type: "video/mp4", size: 100489, kind: "video" },
            sourceUrl: "https://www.tiktok.com/@sample_tabi/video/1234567890",
            description: "小樽運河の夜(サンプル)",
            placeIds: ["otaru-canal", "kitanoshizuku"],
            rights: { own: true, music: true, people: true, privacy: true },
          },
        ]),
      );
    },
    async ({ p, say, pause, begin, poster, scrollTo }) => {
      await p.goto(`${B}/creator`, { waitUntil: "networkidle" });
      await scrollTo(p.locator("[data-achievements]"));
      begin();
      await say("実績は「だれが確かめたか」で3つに分けて出します。混ぜて合計しません");
      await pause(4600);
      await poster();
      await say("自己申告は、あなたが下書きで作品と結びつけた場所です");
      await scrollTo(p.locator('[data-tier="自己申告"]'));
      await pause(4600);
      await say("宿・お店の確認と、タビオシが数える実績は、仕組みがまだなく「未接続」です");
      await scrollTo(p.locator('[data-tier="サービス内検証済"]'));
      await pause(5000);
      await say("保存・相談・来店・予約は別々に数えます。保存の数から来店を推定しません");
      await scrollTo(p.locator('[data-action="予約・購入"]'));
      await pause(5600);
      await say("ファン(応援)の仕組みもまだありません。SNSのフォロワーはファンの数に入れません");
      await scrollTo(p.locator("[data-fans]"));
      await pause(5600);
      await say("プロフィールでは、SNSのフォロワーを本人申告として分けて出します");
      await p.goto(`${B}/creators/minato`, { waitUntil: "networkidle" });
      await pause(5200);
    },
  );

  for (const [id, m] of Object.entries(meta)) console.log(id, `${m.seconds}秒`, `${m.steps.length}字幕`);
  fs.writeFileSync(META, JSON.stringify(meta, null, 2) + "\n");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
