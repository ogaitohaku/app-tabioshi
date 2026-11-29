// IndexedDB の書き込みを「確定したら成功」として扱う。
// リクエストが成功しても、トランザクションが取り消されたら(容量不足など)書けていないので失敗にする。

type Tx = { oncomplete: ((ev: Event) => unknown) | null; onabort: ((ev: Event) => unknown) | null; onerror: ((ev: Event) => unknown) | null; error: DOMException | null };
type Req<T> = { onsuccess: ((ev: Event) => unknown) | null; result: T; error: DOMException | null };

/** トランザクションが確定(complete)したら結果を返し、取り消し(abort)・エラーなら失敗にする */
export function settle<T>(tx: Tx, req: Req<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    let result: T | undefined;
    req.onsuccess = () => {
      result = req.result;
    };
    tx.oncomplete = () => resolve(result as T);
    tx.onabort = () => reject(tx.error ?? req.error ?? new Error("aborted"));
    tx.onerror = () => {
      // エラーのあとは abort が届くので、そこで失敗にする
    };
  });
}

/** 前の書き込みが終わってから次を書く(順番が入れ替わって古いファイルで上書きしないように) */
export function createQueue() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const p = last.catch(() => {}).then(task);
    last = p;
    return p;
  };
}
