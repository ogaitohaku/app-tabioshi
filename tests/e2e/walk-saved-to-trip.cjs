// 最初の利用者の流れを実際に操作する:
// 動画で気になった場所を3か所保存 → 同行者に相談 → 同行者が回答して送り返す → 決める → 再読み込み → 前日/現地でマイ旅から見返す
// 実行: BASE=http://localhost:3100 OUT=出力先 node tests/e2e/walk-saved-to-trip.cjs
const { chromium } = require("playwright");
const B = process.env.BASE || "http://localhost:3100";
const OUT = process.env.OUT || ".";
const W = Number(process.env.W || 390);
const log = [];
const step = (s) => { log.push(s); console.log(s); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: W >= 1000 ? 900 : 844 }, deviceScaleFactor: W >= 1000 ? 1 : 2, reducedMotion: "reduce" });
  await ctx.addInitScript(() => { try { localStorage.setItem("tabioshi.welcome", JSON.stringify({ closed: true })); } catch {} });
  const p = await ctx.newPage();
  const shot = (n) => p.screenshot({ path: `${OUT}/${n}@${W}.png`, fullPage: true });

  // 1. 動画で気になった場所を3か所保存
  for (const id of ["otaru-canal", "kitanoshizuku", "akari"]) {
    await p.goto(`${B}/places/${id}`, { waitUntil: "networkidle" });
    await p.getByRole("button", { name: /^行きたい/ }).first().click();
  }
  step("1. 場所を3か所「行きたい」に保存");

  // 2. マイ旅から相談を作る
  await p.goto(`${B}/me`, { waitUntil: "networkidle" });
  await p.getByRole("link", { name: /同行者と行き先を決める/ }).click();
  await p.waitForURL(/\/pick/);
  for (const k of ["p:otaru-canal", "p:kitanoshizuku", "p:akari"]) await p.locator(`[data-candidate="${k}"]`).click();
  await p.getByRole("textbox", { name: /相談の名前/ }).fill("小樽、どこ行く?");
  await p.getByRole("textbox", { name: /呼び名/ }).fill("ゆう");
  await p.getByRole("button", { name: "候補のリンクを作る" }).click();
  await p.getByText("あなたが作った相談").waitFor();
  const ownUrl = p.url();
  step("2. マイ旅 →「同行者と行き先を決める」→ 候補3つを選んで相談を作る");

  // 3. 同行者(別の端末)が回答して送り返す
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const m = await ctx2.newPage();
  await m.goto(ownUrl, { waitUntil: "networkidle" });
  await m.getByRole("textbox", { name: /呼び名/ }).fill("みさき");
  await m.locator('[data-plan-item="p:otaru-canal"]').getByRole("button", { name: "行きたい" }).click();
  await m.locator('[data-plan-item="p:akari"]').getByRole("button", { name: "行きたい" }).click();
  await m.getByRole("button", { name: "選んだ内容をリンクに入れる" }).click();
  await m.getByRole("button", { name: "リンクに入っています" }).waitFor();
  const back = m.url();
  await ctx2.close();
  step("3. みさき(別の端末)が2か所に「行きたい」を押して送り返す");

  // 4. ゆうが返事を開いて、自分も選び、決める
  await p.goto(back, { waitUntil: "networkidle" });
  await p.locator('[data-plan-item="p:otaru-canal"]').getByRole("button", { name: "行きたい" }).click();
  await p.getByRole("button", { name: "選んだ内容をリンクに入れる" }).click();
  await p.getByRole("button", { name: "ここに決める" }).click();
  await p.locator("[data-plan-decided]").waitFor();
  await shot("4-decided");
  step("4. ゆうが返事を開き、自分も選んで「ここに決める」");

  // 5. 再読み込みしても決定が残るか
  await p.reload({ waitUntil: "networkidle" });
  const decidedAfterReload = await p.locator("[data-plan-decided]").getAttribute("data-plan-decided");
  step(`5. 再読み込み: 決定=${decidedAfterReload}`);

  // 6. 前日・現地: アプリを開き直して「マイ旅」から決めた場所へ
  await p.goto(`${B}/me`, { waitUntil: "networkidle" });
  await shot("6-me");
  const meText = await p.locator("main", { hasText: "保存した場所" }).innerText();
  const showsDecision = /決めた|決定/.test(meText);
  step(`6. マイ旅を開く: 決めた行き先の表示=${showsDecision ? "あり" : "なし"}`);
  const decidedRow = p.locator('[data-place="otaru-canal"]').first();
  step(`   マイ旅の「小樽運河の夜景ポイント」の行に決定の印=${/決め/.test(await decidedRow.innerText()) ? "あり" : "なし"}`);

  // 決めた場所の地図まで、何回押すか(いまある道筋で)
  const card = p.locator("[data-me-decided]");
  if (await card.count()) {
    const mapHref = await card.getByRole("link", { name: "地図で開く" }).getAttribute("href");
    step(`7. マイ旅のいちばん上の「決めた行き先」から、地図(外部)まで 1 回。地図リンク=${mapHref}`);
    step(`   一覧の行の印=${await p.locator('[data-place="otaru-canal"] [data-decided-badge]').count() ? "あり" : "なし"}`);
    await card.getByRole("link", { name: "場所のページ" }).click();
    await p.waitForURL(/\/places\/otaru-canal/);
    await p.goBack();
    await p.locator("[data-me-decided]").waitFor();
    step("   「場所のページ」→ 戻る で、マイ旅の「決めた行き先」に戻れる");
    await card.getByRole("link", { name: "相談を見る" }).click();
    await p.locator("[data-plan-decided]").waitFor();
    step("   「相談を見る」で決定済みの相談が開く(リンクの票はそのまま)");
    await p.getByRole("link", { name: /これまでの相談/ }).click();
    await p.getByText("1. 候補を選ぶ").waitFor();
    // 「これまでの相談」は端末の保存から組み立てるので、表示されるまで少し待つ
    await p.locator("[data-past-decided]").first().waitFor({ timeout: 5000 }).catch(() => {});
    step(`   /pick の「これまでの相談」に決めた行き先=${await p.locator("[data-past-decided]").count() ? "あり" : "なし"}`);
  } else {
    let taps = 0;
    await p.getByRole("link", { name: /同行者と行き先を決める/ }).click(); taps++;
    await p.getByText("1. 候補を選ぶ").waitFor();
    step(`   /pick の「これまでの相談」に決めた行き先=${await p.locator("[data-past-decided]").count() ? "あり" : "なし(題と人数だけ)"}`);
    await p.getByRole("link", { name: /小樽、どこ行く/ }).click(); taps++;
    await p.locator("[data-plan-decided]").waitFor();
    await p.locator("[data-plan-decided]").getByRole("link", { name: /場所を見る/ }).click(); taps++;
    await p.waitForURL(/\/places\/otaru-canal/);
    taps++; // 地図で開く
    await shot("7-place");
    step(`7. 決めた場所の地図(外部)まで、マイ旅から ${taps} 回押す(マイ旅 → 相談一覧 → 相談 → 場所 → 地図)`);
  }
  require("fs").writeFileSync(`${OUT}/walk@${W}.txt`, log.join("\n") + "\n");
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
