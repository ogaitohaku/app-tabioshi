// 再投稿の下書きの保存の確かさ。
// 正常に保存→再読み込みで戻る・文字が保存できない(容量不足)・ファイルの書き込みが確定前に取り消される・
// 端末からファイルが消えた・読み戻し中・選び直しで戻る・続けて選び直したとき古い結果で上書きしない
// 実行: BASE=http://localhost:3100 SAMPLE=架空の作品の動画 node tests/e2e/draft-durability.cjs
const { chromium } = require("playwright");
const B = process.env.BASE || "http://localhost:3100";
const SAMPLE = process.env.SAMPLE;
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "OK" : "NG"}  ${name}${extra ? "  ← " + extra : ""}`); };
const URL1 = "https://www.instagram.com/p/sample_tabi_01/";

// テストのときだけ、保存の失敗を起こせるようにする(フラグは localStorage の __t_* で切り替え)
const faults = () => {
  try { localStorage.setItem("tabioshi.welcome", JSON.stringify({ closed: true })); } catch {}
  const flag = (k) => { try { return Storage.prototype.getItem.call(localStorage, k) === "1"; } catch { return false; } };
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (k === "tabioshi.repostDrafts" && flag("__t_fullText")) throw new DOMException("full", "QuotaExceededError");
    return set.call(this, k, v);
  };
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (...a) {
    const req = put.apply(this, a);
    if (flag("__t_abortPut")) { const tx = this.transaction; req.addEventListener("success", () => tx.abort()); }
    return req;
  };
  const open = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (...a) { return flag("__t_hangOpen") ? {} : open.apply(this, a); };
};
const setFlag = (p, k, on) => p.evaluate(([k, on]) => (on ? localStorage.setItem(k, "1") : localStorage.removeItem(k)), [k, on]);
const status = (p) => p.locator("[data-repost-file-ok]").getAttribute("data-file-status");
const waitStatus = (p, s) => p.locator(`[data-repost-file-ok][data-file-status="${s}"]`).waitFor({ timeout: 8000 }).catch(() => {});
async function fillRest(p, desc = "小樽運河の夜(保存の試験)") {
  await p.locator("[data-repost-url]").fill(URL1);
  await p.locator("[data-repost-desc]").fill(desc);
  if (!(await p.locator('[data-repost-place="otaru-canal"]').isChecked())) await p.locator('label:has([data-repost-place="otaru-canal"])').click();
  for (const k of ["own", "music", "people", "privacy"]) await p.locator(`[data-repost-right="${k}"]`).check();
}
async function tryConfirm(p) {
  await p.locator("[data-repost-next]").click();
  await p.waitForTimeout(300);
  return (await p.locator("[data-repost-confirm]").count()) === 1;
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const w of [390, 1440]) {
    const tag = `[${w}]`;
    const ctx = await browser.newContext({ viewport: { width: w, height: w >= 1000 ? 900 : 844 }, reducedMotion: "reduce" });
    await ctx.addInitScript(faults);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));

    // 1) 正常に保存 → 再読み込みで戻る
    await p.goto(`${B}/creator/repost`, { waitUntil: "networkidle" });
    await p.locator("[data-repost-file]").setInputFiles(SAMPLE);
    await waitStatus(p, "ready");
    await fillRest(p);
    ok(`${tag} 正常: ファイルは保存し終えてから ready`, (await status(p)) === "ready");
    ok(`${tag} 正常: 文字は「この端末に保存しました」`, (await p.locator('[data-text-save="saved"]').count()) === 1);
    const id1 = await p.locator("[data-repost-form]").getAttribute("data-draft-id");
    await p.reload({ waitUntil: "networkidle" });
    await waitStatus(p, "ready");
    ok(`${tag} 再読み込み: ファイル本体と文字が戻る`, (await status(p)) === "ready" && (await p.locator("[data-repost-preview]").count()) === 1 && (await p.locator("[data-repost-desc]").inputValue()).includes("保存の試験"));
    ok(`${tag} 再読み込み: 戻った下書きと表示`, (await p.locator('[data-text-save="stored"]').count()) === 1);
    ok(`${tag} 再読み込み後は確認へ進める`, await tryConfirm(p));

    // 2) 読み戻し中は進めない
    await setFlag(p, "__t_hangOpen", true);
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForTimeout(400);
    ok(`${tag} 読み戻し中: 状態は restoring`, (await status(p)) === "restoring");
    ok(`${tag} 読み戻し中: 確認へ進めない(待つように案内)`, !(await tryConfirm(p)) && (await p.locator('[data-field-error="f-file"]').innerText()).includes("読み戻しています"));
    await setFlag(p, "__t_hangOpen", false);

    // 3) ファイルが端末から消えた → 進めない → 選び直しで戻る
    await p.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase("tabioshi-media"); q.onsuccess = q.onerror = q.onblocked = () => r(); }));
    await p.reload({ waitUntil: "networkidle" });
    await waitStatus(p, "missing");
    ok(`${tag} 欠落: 状態は missing`, (await status(p)) === "missing");
    ok(`${tag} 欠落: 確認へ進めない(選び直しを案内)`, !(await tryConfirm(p)) && (await p.locator('[data-field-error="f-file"]').innerText()).includes("見つかりませんでした"));
    await p.locator("[data-repost-file]").setInputFiles(SAMPLE);
    await waitStatus(p, "ready");
    ok(`${tag} 欠落→選び直し: ready に戻り、確認へ進める`, (await status(p)) === "ready" && (await tryConfirm(p)));

    // 4) 書き込みのリクエストは成功、そのあと取り消し(abort) → 保存失敗として止める
    await p.goto(`${B}/creator/repost#d=${id1}`, { waitUntil: "networkidle" });
    await p.reload({ waitUntil: "networkidle" });
    await waitStatus(p, "ready");
    await setFlag(p, "__t_abortPut", true);
    await p.locator("[data-repost-file]").setInputFiles({ name: "night2.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(4096, 7) });
    await waitStatus(p, "save_failed");
    ok(`${tag} 取り消し: 保存失敗と表示(成功扱いしない)`, (await status(p)) === "save_failed" && (await p.locator("#f-file-h").locator("..").innerText()).includes("保存できませんでした"));
    ok(`${tag} 取り消し: 確認へ進めない`, !(await tryConfirm(p)) && (await p.locator("[data-problems]").getAttribute("data-problems")) === "1");
    ok(`${tag} 取り消し: ほかの入力は残る`, (await p.locator("[data-repost-desc]").inputValue()).includes("保存の試験"));
    // 同じファイルで失敗 → 同じファイルを選び直しても反応する
    await p.locator("[data-repost-file]").setInputFiles(SAMPLE);
    await waitStatus(p, "save_failed");
    await setFlag(p, "__t_abortPut", false);
    await p.locator("[data-repost-file]").setInputFiles(SAMPLE);
    await waitStatus(p, "ready");
    ok(`${tag} 取り消し→同じファイルを選び直し: ready に戻り、確認へ進める`, (await status(p)) === "ready" && (await tryConfirm(p)));

    // 5) 文字が保存できない(容量不足) → はっきり伝え、入力は残し、もう一度保存できる
    await p.locator("[data-repost-back]").click();
    await setFlag(p, "__t_fullText", true);
    await p.locator("[data-repost-desc]").fill("容量不足のときの説明文");
    const failed = p.locator('[data-text-save="failed"]');
    ok(`${tag} 文字の保存失敗: 「保存できませんでした」を出す`, (await failed.count()) === 1 && (await failed.getAttribute("role")) === "alert");
    ok(`${tag} 文字の保存失敗: 入力は画面に残る`, (await p.locator("[data-repost-desc]").inputValue()) === "容量不足のときの説明文");
    const storedDesc = () => p.evaluate((id) => (JSON.parse(localStorage.getItem("tabioshi.repostDrafts") || "[]").find((d) => d.id === id) || {}).description, id1);
    ok(`${tag} 文字の保存失敗: 端末には古い内容のまま(保存済みと偽らない)`, (await storedDesc()) !== "容量不足のときの説明文");
    await setFlag(p, "__t_fullText", false);
    await p.locator("[data-text-retry]").click();
    ok(`${tag} もう一度保存: 保存でき、表示も戻る`, (await p.locator('[data-text-save="saved"]').count()) === 1 && (await storedDesc()) === "容量不足のときの説明文");

    // 6) 続けて選び直す(大きいファイル→小さいファイル): 古い書き込みの結果で上書きしない
    await p.locator("[data-repost-file]").setInputFiles({ name: "big-old.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(15 * 1024 * 1024, 3) });
    await p.locator("[data-repost-file]").setInputFiles({ name: "small-new.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(2048, 5) });
    await waitStatus(p, "ready");
    await p.waitForTimeout(1500);
    ok(`${tag} 続けて選び直し: 新しいファイルが残る`, (await status(p)) === "ready" && (await p.locator("[data-repost-file-ok]").innerText()).includes("small-new.jpg"));
    await p.reload({ waitUntil: "networkidle" });
    await waitStatus(p, "ready");
    const back = await p.evaluate((id) => new Promise((r) => {
      const q = indexedDB.open("tabioshi-media");
      q.onsuccess = () => { const owner = JSON.parse(localStorage.getItem("tabioshi.creator")).id; const g = q.result.transaction("repostFiles").objectStore("repostFiles").get(`${owner}:${id}`); g.onsuccess = () => r(g.result ? g.result.size : null); };
    }), id1);
    ok(`${tag} 続けて選び直し: 再読み込み後も新しいファイル(古いもので上書きされない)`, (await status(p)) === "ready" && back === 2048 && (await p.locator("[data-repost-file-ok]").innerText()).includes("small-new.jpg"), `${back}`);

    await ctx.close();
  }
  ok("ページのエラーなし", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(`\n${pass}/${pass + fail} OK`);
  process.exit(fail ? 1 : 0);
})();
