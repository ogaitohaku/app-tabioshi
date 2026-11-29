// 写真の読み込み失敗と差し替えを、本物の Visual(テスト用画面)で確かめる。
// 準備: TABIOSHI_FIXTURES=1 npm run build && npx next start -p 3100
// 実行: BASE=http://localhost:3100 OUT=出力先 OKPNG=正しい画像のパス node tests/e2e/visual-fallback.cjs
// 画像はこのテストがその場で返す: missing.png → 404、ok.png → 正しい画像、slow.png → 2.5秒遅れて正しい画像
const { chromium } = require("playwright");
const fs = require("fs");
const B = process.env.BASE || "http://localhost:3100";
const OUT = process.env.OUT || ".";
const PNG = fs.readFileSync(process.env.OKPNG);
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "OK" : "NG"}  ${name}${extra ? "  ← " + extra : ""}`); };

const state = (p) => p.evaluate(() => {
  const box = document.querySelector("[data-fixture-visual]");
  const img = box.querySelector("img");
  const cv = box.querySelector("canvas");
  const r = box.getBoundingClientRect();
  return {
    shows: img ? (img.complete && img.naturalWidth > 0 ? "photo" : img.complete ? "broken" : "loading") : cv ? "scene" : "none",
    src: img?.getAttribute("src") ?? null,
    w: Math.round(r.width), h: Math.round(r.height),
    wide: document.documentElement.scrollWidth > innerWidth + 1,
  };
});

// 写真の読み込みが終わるのを待つ(写真が出ないまま=不具合のときは5秒で打ち切って、判定で NG にする)
const imgDone = (p) => p.waitForFunction(() => document.querySelector("[data-fixture-visual] img")?.complete, null, { timeout: 5000 }).catch(() => {});

(async () => {
  const browser = await chromium.launch();
  for (const w of [390, 1440]) {
    console.log(`\n--- ${w}px ---`);
    const ctx = await browser.newContext({ viewport: { width: w, height: w > 1000 ? 900 : 844 }, reducedMotion: "reduce" });
    const hits = { missing: 0, ok: 0, slow: 0 };
    let releaseSlow;
    await ctx.route("**/fixture-img/*.png", async (route) => {
      const name = route.request().url().split("/").pop().replace(".png", "");
      hits[name]++;
      if (name === "missing") return route.fulfill({ status: 404, body: "not found" });
      if (name === "slow") await new Promise((r) => (releaseSlow = r));
      return route.fulfill({ status: 200, contentType: "image/png", body: PNG });
    });
    const p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("console", (m) => m.type() === "error" && !/404|Failed to load resource/.test(m.text()) && errors.push(m.text()));
    const shot = (n) => p.locator("main").screenshot({ path: `${OUT}/${n}@${w}.png` });

    await p.goto(`${B}/test-fixtures/visual`, { waitUntil: "networkidle" });
    await p.waitForTimeout(300);
    let s = await state(p);
    ok("1. 最初の写真が404: 壊れた画像の印ではなく、同じ場面のイメージ画像", s.shows === "scene", JSON.stringify(s));
    ok("   404 の読み込みは1回だけ(onError がくり返されない)", hits.missing === 1, `missing=${hits.missing}`);
    ok("   枠は 4:3 のまま・横はみ出しなし", Math.abs(s.w / s.h - 4 / 3) < 0.02 && !s.wide, `${s.w}x${s.h}`);
    await shot("1-404-scene");

    await p.getByRole("button", { name: "b", exact: true }).click();
    await imgDone(p);
    s = await state(p);
    ok("2. 404 のあと正しい写真Bに差し替え: Bが表示される(前の失敗を引きずらない)", s.shows === "photo" && s.src.endsWith("ok.png"), JSON.stringify(s));
    await shot("2-photo-b");

    await p.getByRole("button", { name: "a", exact: true }).click();
    await p.waitForTimeout(200);
    s = await state(p);
    ok("3. Aに戻す: イメージ画像(同じ画面の中では、失敗が分かっている写真を読み直さない)", s.shows === "scene" && hits.missing === 1, `${JSON.stringify(s)} missing=${hits.missing}`);
    await p.getByRole("button", { name: "b", exact: true }).click();
    await imgDone(p);
    ok("   もう一度Bに: Bが表示される", (await state(p)).shows === "photo");

    await p.getByRole("button", { name: "slow", exact: true }).click();
    await p.waitForTimeout(300);
    s = await state(p);
    ok("4. 遅い写真の読み込み中: 壊れた印は出さない(灰色の枠のまま)", s.shows === "loading", JSON.stringify(s));
    await shot("4-slow-loading");
    if (releaseSlow) releaseSlow();
    await p.waitForFunction(() => document.querySelector("[data-fixture-visual] img")?.naturalWidth > 0, null, { timeout: 5000 }).catch(() => {});
    ok("   読み込み後: 写真が表示される", (await state(p)).shows === "photo");

    await p.reload({ waitUntil: "networkidle" });
    await p.waitForTimeout(300);
    s = await state(p);
    ok("5. 再読み込み: Aをもう一度読みに行き(再試行)、404ならイメージ画像", s.shows === "scene" && hits.missing === 2, `${JSON.stringify(s)} missing=${hits.missing}`);

    ok("6. ページのエラーなし(無限ループなし)", errors.length === 0, errors.join(" / "));
    await ctx.close();
  }
  // 本番のビルド(TABIOSHI_FIXTURES なし)ではこの画面は 404 になることは、別に確かめる
  console.log(`\n${pass}/${pass + fail} OK`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
