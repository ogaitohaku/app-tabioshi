// 旅先の困りごと案内(第1版)。状況ごとに「まずやること」と、宿などへの聞き方の文例を置く。
// タビオシは荷物を預からない・運ばない・送料を受け取らない。案内と、提携先へのリンクだけ。
// 提携先はまだ決まっていない(2026-11-29)。決まったら partners に入れる。紹介料が出るものは sponsored: true にして PR と出す。
// サービス名・料金・受付時間はここに書かない(変わるため。各サービスの表示に任せる)。

export type HelpPartner = {
  name: string;
  url: string;
  /** 何をしてくれるサービスか(1行) */
  what: string;
  /** 紹介料・掲載料を受け取るリンクなら true。画面に必ず PR と出す */
  sponsored?: boolean;
  /** 情報を確認した日 */
  checkedAt: string;
};

export type HelpTopic = {
  id: string;
  title: string;
  /** どんなときに見るか */
  when: string;
  icon: "bed" | "share" | "map" | "pin";
  steps: { title: string; body: string }[];
  /** 宿・お店に聞くときの文例(日本語と英語) */
  ask?: { ja: string; en: string };
  partners: HelpPartner[];
  /** 提携先の種類(準備中の表示に使う) */
  partnerKind?: string;
};

export const helpTopics: HelpTopic[] = [
  {
    id: "luggage-keep",
    title: "チェックアウトのあと、荷物を置いておきたい",
    when: "宿を出たあと、帰りの電車まで身軽に観光したいとき",
    icon: "bed",
    steps: [
      {
        title: "まず宿に聞く",
        body: "チェックアウトのあとも、その日のうちなら荷物を預かってくれる宿があります。できるかどうかは宿によるので、フロントで聞いてみましょう。",
      },
      {
        title: "駅のコインロッカー",
        body: "大きなスーツケースが入らない場所や、混む時間はすぐ埋まる場所もあります。空きと大きさは駅で確かめてください。",
      },
      {
        title: "荷物預かりサービス",
        body: "お店などの空いている場所に、ネットで予約して預けるサービスがあります。料金・受付時間・預けられる物は各サービスで確かめてください。",
      },
    ],
    ask: {
      ja: "チェックアウトのあと、夕方まで荷物を預かっていただけますか?",
      en: "Could you keep our luggage after check-out until this evening?",
    },
    partners: [],
    partnerKind: "荷物預かりサービス",
  },
  {
    id: "luggage-send",
    title: "スーツケースを次の宿や空港へ送りたい",
    when: "荷物を持たずに移動したいとき、帰りの空港まで手ぶらで行きたいとき",
    icon: "share",
    steps: [
      {
        title: "宿のフロントで宅配便を出せるか聞く",
        body: "宿から次の宿や自宅へ、宅配便で送れることがあります。届く日は出す時刻と行き先で変わるので、出すときに確かめてください。",
      },
      {
        title: "手ぶら観光のサービス",
        body: "駅や空港のカウンターで預けると、その日のうちに宿へ届けるサービスがあります。受付の場所と締め切り時刻は各サービスで確かめてください。",
      },
      {
        title: "空港へ送るときは早めに",
        body: "空港あての宅配は、出発の何日か前までに出す決まりのことが多いです。何日前までかは、送るサービスで確かめてください。",
      },
    ],
    ask: {
      ja: "次の宿へスーツケースを送りたいのですが、ここで宅配便を出せますか?",
      en: "We'd like to send our suitcase to our next hotel. Can we ship it from here?",
    },
    partners: [],
    partnerKind: "手ぶら観光・荷物配送のサービス",
  },
  {
    id: "delay",
    title: "雨・遅れ・運休で予定がくずれた",
    when: "電車やバスが止まった、天気が悪くて外を歩けないとき",
    icon: "map",
    steps: [
      {
        title: "公式の運行情報を見る",
        body: "乗る予定の鉄道・バス・飛行機の会社の公式サイトやアプリで、いまの運行を確かめてください。SNS のうわさより公式の情報を先に。",
      },
      {
        title: "旅程の順番を入れかえる",
        body: "旅程の中から、屋内で楽しめるお店や体験を先に回すと、待ち時間を使えます。",
      },
      {
        title: "宿に着くのが遅れるときは連絡する",
        body: "予約したサイトに出ている宿の連絡先へ。連絡なしで遅れると、予約が取り消されることがあります。",
      },
    ],
    ask: {
      ja: "電車が遅れていて、到着が◯時ごろになりそうです。",
      en: "Our train is delayed. We will arrive around __ o'clock.",
    },
    partners: [],
  },
  {
    id: "lost",
    title: "忘れ物・落とし物をした",
    when: "宿やお店、電車の中に物を置いてきたかもしれないとき",
    icon: "pin",
    steps: [
      { title: "最後に寄ったところへ連絡する", body: "宿・お店なら、まず電話で。いつごろ、どこに置いたかを伝えると見つかりやすくなります。" },
      { title: "電車・バスなら会社の窓口へ", body: "駅の窓口か、鉄道・バス会社の忘れ物の窓口に問い合わせます。" },
      { title: "見つからないときは警察へ", body: "近くの交番か警察署で「遺失届」を出せます。" },
    ],
    partners: [],
  },
];

/** 急ぐときの連絡先(全国共通の番号だけ) */
export const emergency = [
  { label: "急な病気・けが(救急車)", number: "119" },
  { label: "事件・事故(警察)", number: "110" },
];
