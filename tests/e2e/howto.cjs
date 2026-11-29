// マイ旅の使い方動画の受入確認。
// 押すまで読み込まない・字幕・全文手順・速度・全画面・閉じる・読み込み失敗→再試行・キーボード・動きを減らす設定・390/1440
// 実行: BASE=http://localhost:3100 OUT=出力先 node tests/e2e/howto.cjs
const { chromium } = require("playwright");
const B = process.env.BASE || "http://localhost:3100";
const OUT = process.env.OUT || ".";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "OK" : "NG"}  ${name}${extra ? "  ← " + extra : ""}`); };

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const w of [390, 1440]) {
    const tag = `[${w}]`;
    const ctx = await browser.newContext({ viewport: { width: w, height: w >= 1000 ? 900 : 844 }, reducedMotion: "reduce" });
    await ctx.addInitScript(() => { try { localStorage.setItem("tabioshi.welcome", JSON.stringify({ closed: true })); } catch {} });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    const media = [];
    p.on("request", (r) => { if (/\/howto\/.+\.(mp4|webm)/.test(r.url())) media.push(r.url()); });
    await p.goto(`${B}/me`, { waitUntil: "networkidle" });

    const sec = p.locator("[data-howto]");
    await sec.scrollIntoViewIfNeeded();
    const cards = sec.locator("[data-howto-card]");
    ok(`${tag} 動画は3本(1目的1本)`, (await cards.count()) === 3);
    const order = await p.evaluate(() => {
      const all = [...document.querySelectorAll("main > *")];
      const i = all.findIndex((e) => e.querySelector("[data-howto]") || e.matches("[data-howto]"));
      return { i, n: all.length };
    });
    ok(`${tag} マイ旅の最下部にある(サンプル表示を除き最後の2つ)`, order.i >= order.n - 3, JSON.stringify(order));
    await p.waitForTimeout(500);
    const posters = await sec.locator("img").evaluateAll((els) => els.map((e) => e.naturalWidth));
    ok(`${tag} サムネイル(実画面)が3枚とも読める`, posters.length === 3 && posters.every((x) => x > 0), posters.join(","));
    const secs = await cards.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label").match(/(\d+):(\d\d)/)).map((m) => +m[1] * 60 + +m[2]));
    ok(`${tag} 長さは30〜60秒`, secs.every((s) => s >= 30 && s <= 60), secs.join(","));
    ok(`${tag} 押すまで動画を読み込まない`, (await p.locator("video").count()) === 0 && media.length === 0, `${media.length}件`);
    ok(`${tag} 動きを減らす設定: 動き(アニメーション)なし`, (await sec.evaluate((e) => e.getAnimations({ subtree: true }).length)) === 0);

    // 再生(押した操作から)
    await cards.first().click();
    const player = p.locator("[data-howto-player]");
    await player.waitFor();
    const v = player.locator("video");
    await p.waitForFunction(() => { const v = document.querySelector("[data-howto-player] video"); return v && v.currentTime > 0.6; }, null, { timeout: 8000 }).catch(() => {});
    const st = await v.evaluate((e) => ({ t: e.currentTime, paused: e.paused, src: e.currentSrc, muted: e.muted, rs: e.readyState }));
    ok(`${tag} 押すと再生が始まる(音なし)`, st.t > 0.5 && !st.paused && st.muted, JSON.stringify(st));
    ok(`${tag} 実際の動画ファイル(WebM か MP4)`, /\/howto\/first-trip\.(webm|mp4)$/.test(st.src), st.src);
    const cues = await v.evaluate((e) => { const t = e.textTracks[0]; return { mode: t?.mode, n: t?.cues?.length ?? 0, first: t?.cues?.[0]?.text }; });
    ok(`${tag} 字幕が出ている`, cues.mode === "showing" && cues.n >= 5, JSON.stringify(cues));
    await player.locator("[data-howto-captions]").click();
    ok(`${tag} 字幕を消せる`, (await v.evaluate((e) => e.textTracks[0].mode)) === "hidden" && (await player.locator("[data-howto-captions]").getAttribute("aria-pressed")) === "false");
    await player.locator("[data-howto-captions]").click();
    await player.locator('[data-howto-speed="1.5"]').click();
    ok(`${tag} 速さを変えられる(1.5倍)`, (await v.evaluate((e) => e.playbackRate)) === 1.5);
    await player.locator("summary").click();
    const steps = await player.locator("[data-howto-steps] li").count();
    ok(`${tag} 全文の手順(字幕と同じ数)`, steps === cues.n, `${steps}/${cues.n}`);
    await player.locator("[data-howto-fullscreen]").click();
    await p.waitForTimeout(400);
    const fs = await p.evaluate(() => document.fullscreenElement?.tagName ?? null);
    ok(`${tag} 全画面にできる`, fs === "VIDEO", String(fs));
    if (fs) await p.evaluate(() => document.exitFullscreen());
    await p.waitForTimeout(300);
    const audit = await p.evaluate(() => {
      const box = document.querySelector("[data-howto-player]");
      return {
        wide: document.documentElement.scrollWidth > innerWidth + 1,
        small: [...box.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().height < 44).map((b) => b.textContent),
      };
    });
    ok(`${tag} 横にはみ出さない・ボタンは44px以上`, !audit.wide && audit.small.length === 0, JSON.stringify(audit));
    await p.screenshot({ path: `${OUT}/howto-player@${w}.png` });
    await player.locator("[data-howto-close]").click();
    ok(`${tag} 閉じると止まり、押したカードに戻る`, (await p.locator("[data-howto-player]").count()) === 0 && (await p.evaluate(() => document.activeElement?.getAttribute("data-howto-card"))) === "first-trip");

    // キーボードだけ: Enter で開く → Esc で閉じる
    await cards.nth(1).focus();
    await p.keyboard.press("Enter");
    await player.waitFor();
    const inside = await p.evaluate(() => !!document.activeElement?.closest("[data-howto-player]"));
    await p.keyboard.press("Tab");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(200);
    ok(`${tag} キーボード: Enter で開くと動画の枠に移り、Esc で閉じる`, inside && (await p.locator("[data-howto-player]").count()) === 0 && (await p.evaluate(() => document.activeElement?.getAttribute("data-howto-card"))) === "repost");

    // 読み込み失敗 → 再試行
    await p.route(/\/howto\/achievements\.(webm|mp4)/, (r) => r.abort());
    await cards.nth(2).click();
    await p.locator("[data-howto-error]").waitFor({ timeout: 8000 }).catch(() => {});
    ok(`${tag} 読み込めないと「もう一度読み込む」が出る`, (await p.locator("[data-howto-error]").count()) === 1);
    await p.unroute(/\/howto\/achievements\.(webm|mp4)/);
    await p.locator("[data-howto-retry]").click();
    await p.waitForFunction(() => { const v = document.querySelector("[data-howto-player] video"); return v && v.currentTime > 0.3; }, null, { timeout: 8000 }).catch(() => {});
    ok(`${tag} 再試行で再生できる`, (await p.locator("[data-howto-error]").count()) === 0 && (await p.locator("[data-howto-player]").getAttribute("data-state")) === "ready");
    await p.locator("[data-howto-close]").click();

    // 一般の利用者に投稿を求めない
    await p.goto(`${B}/`, { waitUntil: "networkidle" });
    const home = await p.locator("main").innerText();
    ok(`${tag} ホームに投稿のお願いを出さない`, !/再投稿|投稿してください|作品を載せ/.test(home));
    await ctx.close();
  }
  ok("ページのエラーなし", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(`\n${pass}/${pass + fail} OK`);
  process.exit(fail ? 1 : 0);
})();
