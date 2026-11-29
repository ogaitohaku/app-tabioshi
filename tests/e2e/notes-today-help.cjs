// 第1版の新機能の確認: 旅ノート(記録と共有)・旅ショートの保存と「今日の3本」・「今日」カード・困りごと案内。
// 実行: npx next start -p 3100 のあと  BASE=http://localhost:3100 node tests/e2e/notes-today-help.cjs
// (Playwright は package.json に入れていない。グローバルに入っているものを NODE_PATH で使う)
const { chromium } = require("playwright");
const B = process.env.BASE || "http://localhost:3100";
const results = [];
const ok = (name, pass, info = "") => results.push({ name, pass: !!pass, info });

// これまでの版で保存されているはずの端末内データ(この形のまま残ることを確かめる)
const OLD = {
  "tabioshi.savedTrips": JSON.stringify(["beppu"]),
  "tabioshi.dailyQuiz": JSON.stringify({ last: "2026-10-01", streak: 4, best: 6, picked: null }),
  "tabioshi.myPlaces": JSON.stringify({ saved: { "otaru-canal": "2026-10-01T00:00:00.000Z" }, visited: {} }),
  "tabioshi.welcome": JSON.stringify({ closed: true }),
};
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = ymd(new Date());
const yesterday = ymd(new Date(Date.now() - 86400000));

async function sizes(page) {
  return page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll("main button, main a.btn, main [aria-pressed], [role=dialog] button")) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && r.height < 44) bad.push(`${el.tagName} ${Math.round(r.height)}px "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 16)}"`);
    }
    for (const el of document.querySelectorAll("main *")) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own && !el.closest(".sr-only,svg") && el.getBoundingClientRect().width && parseFloat(getComputedStyle(el).fontSize) < 12) bad.push("small " + el.textContent.trim().slice(0, 16));
    }
    return { bad, wide: document.documentElement.scrollWidth > innerWidth + 1 };
  });
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, permissions: ["clipboard-read", "clipboard-write"] });
  await ctx.addInitScript(
    ([old, y]) => {
      if (!sessionStorage.getItem("seeded")) {
        for (const [k, v] of Object.entries(old)) localStorage.setItem(k, v);
        localStorage.setItem("tabioshi.daily", JSON.stringify({ last: y, streak: 3, best: 3, seenDay: null, seen: [] }));
        sessionStorage.setItem("seeded", "1");
      }
    },
    [OLD, yesterday],
  );
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/insights|Failed to load resource/.test(m.text()) && errs.push(m.text()));

  // 1. 「今日」カード
  await page.goto(B + "/", { waitUntil: "networkidle" });
  const card = page.locator("[data-today-card]");
  ok("今日: ホームにカードが出る", await card.count());
  ok("今日: 3本のサムネイル", (await card.locator("a[aria-label^='今日の'] > span").count()) === 3);
  ok("今日: 昨日まで3日 → 今日開いて4日", (await card.locator("[data-open-streak]").textContent())?.includes("4日"), await card.locator("[data-open-streak]").textContent());
  ok("今日: 今日の1問・旅ノート・困ったら の入口", (await card.locator("a[href='/#quiz']").count()) && (await card.locator("a[href='/notes']").count()) && (await card.locator("a[href='/help']").count()));
  ok("今日: 見た数 0 / 3", (await card.textContent()).includes("見た数 0 / 3"));
  const s1 = await sizes(page);
  ok("今日: 小さすぎる文字・ボタンなし、横にはみ出さない", !s1.bad.length && !s1.wide, s1.bad.slice(0, 3).join(" / "));

  // 2. 今日の3本
  await page.goto(B + "/shorts/today", { waitUntil: "networkidle" });
  const arts = page.locator("[data-today]");
  ok("今日の3本: 3本だけ並ぶ", (await arts.count()) === 3);
  ok("今日の3本: 最後に「ここまで」", await page.locator("[data-today-end]").count());
  ok("今日の3本: 数え方「今日 1 / 3」", (await arts.first().textContent()).includes("今日 1 / 3"));
  const main = page.locator("main");
  for (let i = 1; i <= 3; i++) {
    await main.evaluate((m, i) => m.scrollTo(0, m.clientHeight * i), i);
    await page.waitForTimeout(400);
  }
  ok("今日の3本: 最後まで見ると 3 / 3", (await page.locator("[data-today-end]").textContent()).includes("見た数 3 / 3"));
  const daily = await page.evaluate(() => JSON.parse(localStorage.getItem("tabioshi.daily")));
  ok("今日の3本: 見た印は動画IDだけ(時刻を持たない)", daily.seen.length === 3 && daily.seenDay && !JSON.stringify(daily).includes("T"), JSON.stringify(daily));
  await page.goto(B + "/", { waitUntil: "networkidle" });
  ok("今日: ホームに戻ると見終わった表示", (await card.textContent()).includes("今日の分は見終わりました"));

  // 3. 旅ショート: 右下の保存・共有・今日の3本
  await page.goto(B + "/shorts", { waitUntil: "networkidle" });
  const first = page.locator("article").first();
  ok("ショート: 先頭に「今日の3本」", await first.locator("a[href='/shorts/today']").count());
  ok("ショート: 共有ボタン", await first.getByRole("button", { name: "共有" }).count());
  const id = await first.getAttribute("data-short");
  const rail = first.locator("button[aria-label='マイ旅に保存'], button[aria-label='マイ旅から外す']");
  const before = await rail.getAttribute("aria-pressed");
  await rail.click();
  const after = await rail.getAttribute("aria-pressed");
  const copy = await first.locator("button", { hasText: /まるごとコピー|コピー済み/ }).getAttribute("aria-pressed");
  ok("ショート: 保存を押すと下の「まるごとコピー」も同じ状態", before !== after && copy === after, `${id} ${before}→${after} / copy=${copy}`);
  await rail.click();
  ok("ショート: 宿のカードの横に「行きたい」", await first.locator("button[aria-label='行きたいに保存'], button[aria-label='行きたいから外す']").count());
  const s3 = await sizes(page);
  ok("ショート: 横にはみ出さない", !s3.wide);

  // 4. 場所 → 旅ノートに追加(その場で新しいノート)
  await page.goto(B + "/places/otaru-canal", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "旅ノートに追加" }).click();
  const dlg = page.getByRole("dialog");
  ok("ノート: 追加の画面が開く", await dlg.count());
  await dlg.locator("#new-note-title").fill("冬の小樽");
  await dlg.getByRole("button", { name: "作って追加" }).click();
  ok("ノート: 「冬の小樽」に追加", (await dlg.getByRole("status").textContent()).includes("「冬の小樽」に追加しました"));
  const s4 = await sizes(page);
  ok("ノート: 追加の画面のボタンは 44px 以上", !s4.bad.length, s4.bad.slice(0, 3).join(" / "));
  await dlg.getByRole("link", { name: /ノートを開いて/ }).click();
  await page.waitForURL(/\/notes#note=/);
  await page.waitForSelector("[data-entry]");
  ok("ノート: 開くと1件(行った日は今日)", (await page.locator("[data-entry]").count()) === 1);

  // 手入力の場所(共有には入らない)
  await page.locator("#entry-name").fill("宿の近くのベンチ");
  await page.getByRole("button", { name: /お店・グルメ/ }).click();
  await page.getByRole("button", { name: "4つ星" }).click();
  await page.locator("#entry-memo").fill("ここで夕日を見た");
  await page.getByRole("button", { name: "記録する" }).click();
  ok("ノート: 手入力の場所を記録", (await page.locator("[data-entry]").count()) === 2);
  ok("ノート: 手入力には「共有しない」の印", (await page.locator("[data-entry]", { hasText: "宿の近くのベンチ" }).textContent()).includes("共有しない"));
  // 載っている場所(昨日)
  await page.locator("#entry-place").selectOption({ index: 2 });
  await page.locator("#entry-date").fill(yesterday);
  await page.locator("#entry-memo").fill("また来たい");
  await page.getByRole("button", { name: "記録する" }).click();
  ok("ノート: 3件・日付ごとに見出し", (await page.locator("[data-entry]").count()) === 3 && (await page.locator("ol[aria-label='記録'] > li").count()) === (yesterday === today ? 1 : 2));
  const s5 = await sizes(page);
  ok("ノート: 小さすぎる文字・ボタンなし、横にはみ出さない", !s5.bad.length && !s5.wide, s5.bad.slice(0, 3).join(" / "));

  // 共有リンク
  await page.getByRole("button", { name: /リンクを共有|コピーしました/ }).click();
  await page.waitForTimeout(300);
  const link = await page.evaluate(() => navigator.clipboard.readText());
  ok("共有: /notes/view#n=… の形", /\/notes\/view\?ref=share#n=[A-Za-z0-9_-]+$/.test(link), link.slice(0, 60));
  const payload = Buffer.from(link.split("#n=")[1], "base64url").toString("utf8");
  ok("共有: 手入力の場所・日にち・時刻が入っていない", !payload.includes("ベンチ") && !payload.includes(today) && !payload.includes(yesterday) && !/T\d\d:/.test(payload), payload);
  ok("共有: 場所は2件・月まで", JSON.parse(payload).e.length === 2 && JSON.parse(payload).e.every((e) => /^\d{4}-\d{2}$/.test(e.m)));

  // 受け取った人(別の端末)
  const other = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const op = await other.newPage();
  op.on("pageerror", (e) => errs.push("other: " + e.message));
  await op.goto(link.replace(/^https?:\/\/[^/]+/, B), { waitUntil: "networkidle" });
  ok("受け取り: 題と2件が見える", (await op.locator("h1").textContent()) === "冬の小樽" && (await op.locator("[data-shared-entry]").count()) === 2);
  ok("受け取り: 「行きたい」で自分のマイ旅に保存できる", await op.locator("[data-shared-entry] button[aria-label='行きたいに保存']").count());
  ok("受け取り: 端末に旅ノートを保存しない", (await op.evaluate(() => localStorage.getItem("tabioshi.notes"))) === null);
  await op.goto(B + "/notes/view#n=@@@", { waitUntil: "networkidle" });
  ok("受け取り: 壊れたリンクは案内を出す", (await op.textContent("main")).includes("読み込めませんでした"));
  await other.close();

  // 5. 困りごと案内
  await page.goto(B + "/help", { waitUntil: "networkidle" });
  ok("困りごと: 4つの状況", (await page.locator("[data-help]").count()) === 4);
  ok("困りごと: 預からない・運ばないと明記", (await page.textContent("main")).includes("荷物を預かったり運んだりはしません"));
  ok("困りごと: 提携先は準備中(作った名前を出さない)", (await page.locator("[data-partner-pending]").count()) === 2);
  ok("困りごと: 119・110", (await page.locator("a[href='tel:119']").count()) && (await page.locator("a[href='tel:110']").count()));
  await page.locator("[data-help='luggage-keep']").getByRole("button", { name: "文例をコピー" }).click();
  await page.waitForTimeout(200);
  ok("困りごと: 文例をコピーできる(日英)", (await page.evaluate(() => navigator.clipboard.readText())).includes("Could you keep our luggage"));
  const s6 = await sizes(page);
  ok("困りごと: 小さすぎる文字・ボタンなし、横にはみ出さない", !s6.bad.length && !s6.wide, s6.bad.slice(0, 3).join(" / "));
  await page.goto(B + "/trips/otaru", { waitUntil: "networkidle" });
  ok("困りごと: 旅程から入れる", await page.locator("main a[href='/help']").count());
  await page.goto(B + "/places/otaru-canal", { waitUntil: "networkidle" });

  // 6. 旅の最中なら、今日カードが旅ノートへ誘う
  await page.goto(B + "/", { waitUntil: "networkidle" });
  ok("今日: 旅の最中は「冬の小樽」に今日の記録を書く", (await card.textContent()).includes("「冬の小樽」に今日の記録を書く"));

  // 7. マイ旅
  await page.goto(B + "/me", { waitUntil: "networkidle" });
  ok("マイ旅: 旅ノートの入口", await page.locator("[data-notes-entry]").count());
  ok("マイ旅: 保存した場所の行に「旅ノートに追加」", await page.locator("[data-place] button[aria-label='旅ノートに追加']").count());

  // 8. これまでの保存内容はそのまま
  const kept = await page.evaluate((keys) => Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)])), Object.keys(OLD));
  const savedTrips = JSON.parse(kept["tabioshi.savedTrips"]);
  ok(
    "引き継ぎ: これまでのキーはそのまま",
    savedTrips.includes("beppu") && kept["tabioshi.dailyQuiz"] === OLD["tabioshi.dailyQuiz"] && JSON.parse(kept["tabioshi.myPlaces"]).saved["otaru-canal"] && kept["tabioshi.welcome"] === OLD["tabioshi.welcome"],
    JSON.stringify(kept).slice(0, 120),
  );

  // 9. PC 幅
  const pc = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pp = await pc.newPage();
  for (const path of ["/", "/shorts/today", "/notes", "/help"]) {
    await pp.goto(B + path, { waitUntil: "networkidle" });
    const s = await sizes(pp);
    ok(`PC幅 ${path}: 横にはみ出さない`, !s.wide);
  }
  await pc.close();

  ok("ページのエラーなし", !errs.length, errs.slice(0, 3).join(" / "));
  await browser.close();
  for (const r of results) console.log(`${r.pass ? "OK" : "NG"}  ${r.name}${r.info ? `  ← ${r.info}` : ""}`);
  const pass = results.filter((r) => r.pass).length;
  console.log(`\n${pass}/${results.length} OK`);
  process.exit(pass === results.length ? 0 : 1);
})();
