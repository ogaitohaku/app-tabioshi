// クリエイターの再投稿下書きと実績の受入確認。
// 添付なし・形式・容量・URLだけ・重複URL・再読み込みでの復帰(ファイルも)・二重送信・送信失敗からの再試行・他人の下書き・
// 未接続の表示・実績の3段階・SNSの数を実績に入れない・390/1440・キーボード
// 実行: BASE=http://localhost:3100 SAMPLE=架空の作品の動画 OUT=出力先 node tests/e2e/repost.cjs
const { chromium } = require("playwright");
const B = process.env.BASE || "http://localhost:3100";
const OUT = process.env.OUT || ".";
const SAMPLE = process.env.SAMPLE;
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "OK" : "NG"}  ${name}${extra ? "  ← " + extra : ""}`); };
const URL1 = "https://www.tiktok.com/@sample_tabi/video/1234567890";

async function fill(p, { url = URL1, desc = "小樽運河の夜(テスト)", places = ["otaru-canal"] } = {}) {
  await p.locator("[data-repost-file]").setInputFiles(SAMPLE);
  await p.locator("[data-repost-file-ok]").waitFor();
  await p.locator("[data-repost-url]").fill(url);
  await p.locator("[data-repost-desc]").fill(desc);
  for (const id of places) await p.locator(`label:has([data-repost-place="${id}"])`).click();
  for (const k of ["own", "music", "people", "privacy"]) await p.locator(`[data-repost-right="${k}"]`).check();
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const w of [390, 1440]) {
    const tag = `[${w}]`;
    const ctx = await browser.newContext({ viewport: { width: w, height: w >= 1000 ? 900 : 844 }, reducedMotion: "reduce" });
    await ctx.addInitScript(() => { try { localStorage.setItem("tabioshi.welcome", JSON.stringify({ closed: true })); } catch {} });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));

    // クリエイターのページ: 実績の3段階・未接続・SNSの数を入れない
    await p.goto(`${B}/creator`, { waitUntil: "networkidle" });
    ok(`${tag} 実績は3段階に分かれる`, (await p.locator("[data-tier]").count()) === 3);
    ok(`${tag} 相手確認・検証済は「未接続」`, (await p.locator('[data-tier="相手確認"]').innerText()).includes("未接続") && (await p.locator('[data-tier="サービス内検証済"]').innerText()).includes("未接続"));
    ok(`${tag} 行動は6種類を別々に(すべて未接続)`, (await p.locator("[data-action]").count()) === 6 && (await p.locator("[data-action]").allInnerTexts()).every((t) => t.includes("未接続")));
    const ach = await p.locator("[data-achievements]").innerText();
    ok(`${tag} 実績にSNSの数(○万)や売上を出さない`, !/\d+(\.\d+)?万|円/.test(ach));
    ok(`${tag} SNSの公式連携は3つとも未接続`, (await p.locator("[data-official-link]").allInnerTexts()).every((t) => t.includes("未接続")) && (await p.locator("[data-official-link]").count()) === 3);
    ok(`${tag} 公式連携の接続ボタン(OAuth)を出さない`, (await p.locator('[data-official-link] a, [data-official-link] button').count()) === 0);
    await p.screenshot({ path: `${OUT}/creator@${w}.png`, fullPage: true });

    await p.locator("[data-creator-start]").click();
    await p.waitForURL(/\/creator\/repost/);
    await p.locator("[data-repost-form]").waitFor();

    // 添付なし・URLだけ
    await p.locator("[data-repost-url]").fill(URL1);
    await p.locator("[data-repost-next]").click();
    const probs = await p.locator("[data-problems]").getAttribute("data-problems");
    ok(`${tag} URLだけでは確認へ進めない(添付なしを含む)`, probs === "4" && (await p.locator('[data-field-error="f-file"]').count()) === 1, probs);
    ok(`${tag} 足りない項目へ移る(キーボードで直せる)`, (await p.evaluate(() => document.activeElement?.id)) === "f-file");

    // 形式違い・容量超え
    await p.locator("[data-repost-file]").setInputFiles({ name: "memo.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    ok(`${tag} 形式違いを断る`, (await p.locator('[data-field-error="f-file"]').innerText()).includes("この形式は使えません"));
    await p.locator("[data-repost-file]").setInputFiles({ name: "big.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(21 * 1024 * 1024, 1) });
    ok(`${tag} 容量超えを断る`, (await p.locator('[data-field-error="f-file"]').innerText()).includes("20MBまで"));

    // 書いて再読み込み → ファイルも戻る
    await fill(p);
    const draftId = await p.locator("[data-repost-form]").getAttribute("data-draft-id");
    await p.reload({ waitUntil: "networkidle" });
    await p.locator("[data-repost-preview]").waitFor({ timeout: 5000 }).catch(() => {});
    ok(`${tag} 再読み込みで下書きが戻る(ファイル・URL・説明・場所・権利)`,
      (await p.locator("[data-repost-preview]").count()) === 1 &&
      (await p.locator("[data-repost-url]").inputValue()) === URL1 &&
      (await p.locator("[data-repost-desc]").inputValue()).includes("テスト") &&
      (await p.locator('[data-repost-place="otaru-canal"]').isChecked()) &&
      (await p.locator('[data-repost-right="privacy"]').isChecked()),
      draftId);

    // キーボード: 権利の確認をスペースで切り替えられる
    await p.locator('[data-repost-right="music"]').focus();
    await p.keyboard.press("Space");
    const off = !(await p.locator('[data-repost-right="music"]').isChecked());
    await p.keyboard.press("Space");
    ok(`${tag} キーボードで権利の確認を切り替えられる`, off && (await p.locator('[data-repost-right="music"]').isChecked()));

    // 確認 → 二重送信しない → 未接続 → 再試行
    await p.locator("[data-repost-next]").click();
    await p.locator("[data-repost-confirm]").waitFor();
    ok(`${tag} 確認画面に元の作品のプレビュー`, (await p.locator("[data-repost-confirm] [data-repost-preview]").count()) === 1);
    await p.locator("[data-repost-send]").evaluate((b) => { b.click(); b.click(); b.click(); });
    await p.locator('[data-repost-result="not_connected"]').waitFor();
    ok(`${tag} 3回押しても送るのは1回`, (await p.locator("[data-repost-confirm]").getAttribute("data-attempts")) === "1");
    const res = await p.locator("[data-repost-result]").innerText();
    ok(`${tag} 窓口が未接続と出る(成功に見せない)`, res.includes("未接続") && !/送りました|完了|成功/.test(res));
    await p.locator("[data-repost-send]").click();
    await p.waitForTimeout(900);
    ok(`${tag} 失敗のあと、もう一度送れる`, (await p.locator("[data-repost-confirm]").getAttribute("data-attempts")) === "2" && (await p.locator('[data-repost-result="not_connected"]').count()) === 1);
    await p.screenshot({ path: `${OUT}/repost-confirm@${w}.png`, fullPage: true });
    await p.locator("[data-repost-back]").click();
    ok(`${tag} 戻って直せる(中身はそのまま)`, (await p.locator("[data-repost-desc]").inputValue()).includes("テスト"));

    // 同じ元URLの別の下書き → 警告
    await p.goto(`${B}/creator`, { waitUntil: "networkidle" });
    ok(`${tag} 下書きが「送信待ち(未接続)」で残る`, (await p.locator(`[data-draft-row="${draftId}"]`).innerText()).includes("送信待ち"));
    ok(`${tag} 自己申告: 結びつけた場所の数`, (await p.locator("[data-linked-places]").getAttribute("data-linked-places")) === "1");
    await p.goto(`${B}/creator/repost`, { waitUntil: "networkidle" });
    await p.locator("[data-repost-url]").fill("https://tiktok.com/@sample_tabi/video/1234567890/?lang=ja");
    ok(`${tag} 同じ元URLを警告する(書き方が違っても)`, (await p.locator("[data-dup-warning]").count()) === 1);

    // 他人の下書き: 中身を出さない
    await p.evaluate(() => {
      const list = JSON.parse(localStorage.getItem("tabioshi.repostDrafts") || "[]");
      list.push({ v: 1, id: "otherdraft01", owner: "someoneelse1", createdAt: "", updatedAt: "", file: null, sourceUrl: "https://www.instagram.com/p/xyz", description: "他人のひみつの説明", placeIds: [], rights: {} });
      localStorage.setItem("tabioshi.repostDrafts", JSON.stringify(list));
    });
    await p.goto(`${B}/creator/repost#d=otherdraft01`, { waitUntil: "networkidle" });
    await p.reload({ waitUntil: "networkidle" });
    await p.locator("[data-draft-refused]").waitFor({ timeout: 5000 }).catch(() => {});
    ok(`${tag} 他人の下書きは開かない・中身を出さない`, (await p.locator('[data-draft-refused="forbidden"]').count()) === 1 && !(await p.locator("body").innerText()).includes("他人のひみつ"));
    await p.goto(`${B}/creator`, { waitUntil: "networkidle" });
    ok(`${tag} 下書き一覧に他人の下書きを出さない`, !(await p.locator("[data-creator-drafts]").innerText()).includes("他人のひみつ"));

    // 端末からファイルが消えていたら、選び直しを頼む
    await p.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase("tabioshi-media"); q.onsuccess = q.onerror = q.onblocked = () => r(); }));
    await p.goto(`${B}/creator/repost#d=${draftId}`, { waitUntil: "networkidle" });
    await p.reload({ waitUntil: "networkidle" });
    await p.getByText("見つかりませんでした").waitFor({ timeout: 5000 }).catch(() => {});
    ok(`${tag} ファイルが消えていたら選び直しを頼む`, (await p.getByText("見つかりませんでした").count()) === 1);

    const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    ok(`${tag} 横にはみ出さない`, !wide);
    await p.screenshot({ path: `${OUT}/repost-form@${w}.png`, fullPage: true });

    // プロフィール: SNSのフォロワーは本人申告として分ける
    await p.goto(`${B}/creators/minato`, { waitUntil: "networkidle" });
    const prof = await p.locator("main").innerText();
    ok(`${tag} プロフィール: SNSのフォロワーと明記し、実績に入れないと書く`, prof.includes("SNSのフォロワー") && prof.includes("実績には入れていません"));
    await ctx.close();
  }
  ok("ページのエラーなし", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(`\n${pass}/${pass + fail} OK`);
  process.exit(fail ? 1 : 0);
})();
