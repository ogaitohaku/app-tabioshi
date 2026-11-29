// マイ旅の「決めた行き先」の受入確認。
// 受け取った人の端末・掲載が終わった候補・取り消し・再読み込み・文字200%・幅320/390/1440
// 実行: BASE=http://localhost:3100 OUT=出力先 node tests/e2e/decided.cjs
const { chromium } = require("playwright");
const B = process.env.BASE || "http://localhost:3100";
const OUT = process.env.OUT || ".";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "OK" : "NG"}  ${name}${extra ? "  ← " + extra : ""}`); };
const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const T = 1760600000;
const plan = (extra = {}) => ({ v: 1, id: "dec0demo01", title: "小樽、どこ行く?", by: "ゆう", items: ["p:otaru-canal", "p:akari"], votes: { みさき: { p: ["p:otaru-canal"], t: T } }, decided: { item: "p:otaru-canal", t: T + 10 }, ...extra });

async function ctxFor(browser, w = 390, text) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w >= 1000 ? 900 : 844 }, reducedMotion: "reduce" });
  await ctx.addInitScript(() => { try { localStorage.setItem("tabioshi.welcome", JSON.stringify({ closed: true })); } catch {} });
  if (text) await ctx.addInitScript((t) => document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${16 * t}px`)), text);
  return ctx;
}
const audit = (p) => p.evaluate(() => {
  const wide = document.documentElement.scrollWidth > innerWidth + 1;
  const box = document.querySelector("[data-me-decided]");
  const clipped = box ? [...box.querySelectorAll("*")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible").length : -1;
  const small = box ? [...box.querySelectorAll("a,button")].filter((e) => e.getBoundingClientRect().height < 44).length : -1;
  return { wide, clipped, small };
});

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  // 1. 受け取った人(みさき)の端末: 決定入りのリンクを開く → マイ旅に「ゆうさんが決めた」
  {
    const ctx = await ctxFor(browser);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.goto(`${B}/pick#p=${enc(plan())}`, { waitUntil: "networkidle" });
    await p.locator("[data-plan-decided]").waitFor();
    await p.goto(`${B}/me`, { waitUntil: "networkidle" });
    const card = p.locator("[data-me-decided]");
    ok("受け取った人: マイ旅に決めた行き先が出る", (await card.count()) === 1);
    ok("受け取った人: 「ゆうさんが決めた」と出る", (await card.innerText()).includes("ゆうさんが決めた行き先"));
    ok("同期しないことを書く", (await card.innerText()).includes("ほかの端末とは同期しません"));
    ok("予約していないことを書く", (await card.innerText()).includes("まだ予約はされていません"));
    ok("場所を保存していなくても出る(保存0件)", (await p.getByText("まだ保存した旅や場所はありません").count()) === 1);
    await p.reload({ waitUntil: "networkidle" });
    ok("再読み込みしても残る", (await p.locator("[data-me-decided]").count()) === 1);
    await ctx.close();
  }

  // 2. 決定を取り消したリンクを後から開く → 消える
  {
    const ctx = await ctxFor(browser);
    const p = await ctx.newPage();
    await p.goto(`${B}/pick#p=${enc(plan())}`, { waitUntil: "networkidle" });
    await p.locator("[data-plan-decided]").waitFor();
    await p.goto(`${B}/pick#p=${enc(plan({ decided: { item: null, t: T + 20 } }))}`, { waitUntil: "networkidle" });
    await p.getByText(/いちばん多い候補|行きたいところを選ぶ/).first().waitFor();
    await p.goto(`${B}/me`, { waitUntil: "networkidle" });
    ok("取り消したあとはマイ旅に出さない", (await p.locator("[data-me-decided]").count()) === 0);
    await ctx.close();
  }

  // 3. 掲載が終わった候補に決まっていた(端末に残っている相談)
  {
    const ctx = await ctxFor(browser);
    const p = await ctx.newPage();
    const gone = plan({ id: "dec0demo02", items: ["p:otaru-canal", "p:nakunatta"], decided: { item: "p:nakunatta", t: T } });
    await p.goto(`${B}/me`, { waitUntil: "networkidle" });
    await p.evaluate((g) => localStorage.setItem("tabioshi.plans", JSON.stringify({ me: "ゆう", plans: { x: { plan: g, at: "2026-10-16T00:00:00.000Z" } } })), gone);
    await p.reload({ waitUntil: "networkidle" });
    const t = await p.locator("[data-me-decided]").innerText();
    ok("掲載が終わった候補: 消さずに「いまは掲載されていません」と出す", t.includes("いまは掲載されていません"));
    ok("掲載が終わった候補: 相談には戻れる", (await p.locator("[data-me-decided]").getByRole("link", { name: "相談を見る" }).count()) === 1);
    await ctx.close();
  }

  // 4. 幅と文字の大きさ
  for (const [w, text] of [[320], [390], [1440], [390, 2]]) {
    const ctx = await ctxFor(browser, w, text);
    const p = await ctx.newPage();
    await p.goto(`${B}/pick#p=${enc(plan())}`, { waitUntil: "networkidle" });
    await p.locator("[data-plan-decided]").waitFor();
    await p.goto(`${B}/me`, { waitUntil: "networkidle" });
    await p.locator("[data-me-decided]").waitFor();
    const a = await audit(p);
    const name = `${w}px${text ? `・文字${text * 100}%` : ""}`;
    ok(`${name}: 横はみ出しなし・欠けなし・押せる大きさ`, !a.wide && a.clipped === 0 && a.small === 0, JSON.stringify(a));
    await p.locator("[data-me-decided]").screenshot({ path: `${OUT}/decided-card@${w}${text ? "-text" + text * 100 : ""}.png` });
    await p.screenshot({ path: `${OUT}/me-first@${w}${text ? "-text" + text * 100 : ""}.png` });
    await ctx.close();
  }

  ok("ページのエラーなし", errors.length === 0, errors.join(" / "));
  console.log(`\n${pass}/${pass + fail} OK`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
