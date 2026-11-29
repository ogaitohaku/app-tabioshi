import type { Metadata } from "next";
import { BackBar } from "@/components/BackBar";
import { PrBadge } from "@/components/bits";
import { Icon } from "@/components/Icon";
import { OutLink } from "@/components/OutLink";
import { allHelpTopics, helpEmergency } from "@/lib/content";
import { CopyPhrase, HelpOpened } from "./HelpParts";

export const metadata: Metadata = {
  title: "旅先で困ったとき",
  description: "チェックアウト後の荷物、スーツケースの配送、電車の遅れ、忘れ物。旅先で困ったときに、まずやることをまとめました。",
};

/**
 * 困りごと案内(第1版)。状況を選ぶと、まずやることと、宿などへの聞き方の文例が出る。
 * タビオシは荷物を預からない・運ばない。案内と提携先へのリンクだけ(提携先は準備中)
 */
export default function Help() {
  const topics = allHelpTopics();
  return (
    <main className="flex flex-col gap-6 pb-10">
      <BackBar title="旅先で困ったとき" />
      <HelpOpened />
      <div className="flex flex-col gap-3 px-4">
        <h1 className="text-2xl font-bold">旅先で困ったとき</h1>
        <p className="text-sm leading-relaxed text-ink2">いまの状況を選ぶと、まずやることと、宿やお店への聞き方が出ます。</p>
        <p className="rounded-xl bg-wash p-3 text-xs leading-relaxed text-ink2">
          タビオシは、荷物を預かったり運んだりはしません。ここでは方法の案内と、各サービスへのリンクだけを載せています。料金・受付時間・対応できるかどうかは、各サービスや宿で確かめてください。
        </p>
        <nav aria-label="状況を選ぶ">
          <ul className="flex flex-col gap-2">
            {topics.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`} className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-shu-soft text-shu">
                    <Icon name={t.icon} className="h-4.5 w-4.5" />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-bold">{t.title}</span>
                  <Icon name="arrow" className="h-4 w-4 shrink-0 rotate-90 text-mute" />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {topics.map((t) => (
        <section key={t.id} id={t.id} aria-labelledby={`${t.id}-h`} className="mx-4 flex scroll-mt-16 flex-col gap-3 rounded-xl border border-line bg-card p-4" data-help={t.id}>
          <div>
            <h2 id={`${t.id}-h`} className="text-lg leading-snug font-bold">
              {t.title}
            </h2>
            <p className="mt-0.5 text-xs text-mute">{t.when}</p>
          </div>
          <ol className="flex flex-col gap-3">
            {t.steps.map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{s.title}</span>
                  <span className="block text-sm leading-relaxed text-ink2">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
          {t.ask && (
            <div className="flex flex-col gap-2 rounded-xl bg-wash p-3">
              <p className="text-xs font-bold text-ink2">聞き方の文例(そのまま見せても使えます)</p>
              <p className="text-sm leading-relaxed font-bold">{t.ask.ja}</p>
              <p className="text-sm leading-relaxed" lang="en">
                {t.ask.en}
              </p>
              <CopyPhrase text={`${t.ask.ja}\n${t.ask.en}`} topic={t.id} />
            </div>
          )}
          {t.partnerKind &&
            (t.partners.length ? (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-bold text-ink2">{t.partnerKind}</p>
                {t.partners.map((p) => (
                  <OutLink
                    key={p.url}
                    href={p.url}
                    target="_blank"
                    rel={p.sponsored ? "noopener sponsored" : "noopener"}
                    event="help_out"
                    props={{ topic: t.id, partner: p.name }}
                    className="flex items-center gap-3 rounded-xl border border-line p-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-bold">
                        {p.name}
                        {p.sponsored && <PrBadge />}
                      </span>
                      <span className="block text-xs text-ink2">{p.what}</span>
                      <span className="block text-xs text-mute">確認日:{p.checkedAt}</span>
                    </span>
                    <Icon name="external" className="h-4 w-4 shrink-0 text-mute" />
                  </OutLink>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-line p-3 text-xs leading-relaxed text-mute" data-partner-pending>
                {t.partnerKind}へのリンクは準備中です。提携が決まったら、ここに載せます(紹介料を受け取るものには PR と表示します)。
              </p>
            ))}
        </section>
      ))}

      <section aria-labelledby="sos" className="mx-4 flex flex-col gap-2 rounded-xl border border-line bg-card p-4">
        <h2 id="sos" className="text-lg font-bold">
          急ぐとき
        </h2>
        <ul className="flex flex-col gap-2">
          {helpEmergency.map((e) => (
            <li key={e.number}>
              <a href={`tel:${e.number}`} className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-wash px-3 py-2">
                <span className="text-sm font-bold">{e.label}</span>
                <span className="num text-lg font-bold">{e.number}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
