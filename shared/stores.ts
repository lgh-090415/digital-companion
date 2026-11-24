/**
 * 매장(키오스크) 템플릿
 * ------------------------------------------------------------------
 * - 화면(③ 가상 연습)과 서버(① 카메라 도우미의 AI 참고 정보)가 함께 씁니다.
 * - 실제 매장을 추가하려면: 그 매장 키오스크 화면 순서대로 screens 를 적고,
 *   연습 과제(missions)의 steps 에 "어느 화면에서 어느 버튼"을 누르는지 적으면 됩니다.
 * - 지금 들어 있는 6곳은 모두 '예시(가상) 매장'입니다. 실제 매장과 연결된 것이 아닙니다.
 */

export type Skill = "order-type" | "menu" | "option" | "cart" | "payment" | "identify" | "select" | "confirm";

export const SKILL_LABEL: Record<Skill, string> = {
  "order-type": "먹고 갈지 포장할지 고르기",
  menu: "메뉴 찾기",
  option: "세부 선택(크기·온도 등)",
  cart: "주문 내용 확인",
  payment: "결제하기",
  identify: "본인 확인",
  select: "목록에서 고르기",
  confirm: "최종 확인",
};

export interface KioskOption {
  id: string;
  label: string;
  en?: string; // 실제 키오스크처럼 함께 적힌 영어
  icon?: string;
  price?: number; // 있으면 주문 금액에 더해집니다
  explain?: string; // 잘못 눌렀을 때 "이 버튼은 ~" 설명
  next: string;
}

export interface KioskScreen {
  id: string;
  title: string;
  subtitle?: string;
  kind?: "grid" | "list" | "payment" | "done";
  columns?: 1 | 2 | 3;
  options: KioskOption[];
}

export interface MissionStep {
  screen: string;
  option: string;
  say: string; // 이 단계에서 읽어 줄 안내
  hint: string; // '도와주세요'를 누르면 더 자세히
  skill: Skill;
}

export interface Mission {
  id: string;
  title: string;
  description: string;
  steps: MissionStep[];
}

export interface StoreTemplate {
  slug: string;
  name: string;
  category: "cafe" | "restaurant" | "cinema" | "train" | "hospital" | "civil";
  categoryLabel: string;
  icon: string;
  isSample: boolean;
  color: string; // 키오스크 상단 색
  intro: string;
  kioskTips: string[]; // AI 카메라 도우미가 참고하는 이 매장 키오스크 특징
  start: string;
  screens: KioskScreen[];
  missions: Mission[];
}

const o = (id: string, label: string, next: string, extra: Partial<KioskOption> = {}): KioskOption => ({
  id,
  label,
  next,
  ...extra,
});

const payScreens = (doneTitle: string): KioskScreen[] => [
  {
    id: "pay-method",
    title: "결제 방법을 골라 주세요",
    subtitle: "Select payment",
    kind: "payment",
    columns: 2,
    options: [
      o("card", "신용·체크카드", "pay-card", { en: "Card", icon: "💳", explain: "카드로 결제하는 버튼이에요." }),
      o("easy", "간편결제", "pay-qr", { en: "Mobile Pay", icon: "📱", explain: "휴대전화 결제 앱의 바코드로 결제하는 버튼이에요." }),
    ],
  },
  {
    id: "pay-card",
    title: "카드를 투입구에 꽂아 주세요",
    subtitle: "Insert your card · 연습이라 실제 결제는 되지 않아요",
    kind: "payment",
    columns: 1,
    options: [o("insert", "카드 꽂기 (연습)", "done", { icon: "⬇️", en: "Insert" })],
  },
  {
    id: "pay-qr",
    title: "바코드를 아래 스캐너에 보여 주세요",
    subtitle: "Scan barcode · 연습이라 실제 결제는 되지 않아요",
    kind: "payment",
    columns: 1,
    options: [o("scan", "바코드 보여주기 (연습)", "done", { icon: "🔍", en: "Scan" })],
  },
  { id: "done", title: doneTitle, subtitle: "Thank you", kind: "done", options: [] },
];

const payStepsCard = (): MissionStep[] => [
  {
    screen: "pay-method",
    option: "card",
    say: "결제 방법을 고르는 화면이에요. 카드 그림이 있는 '신용·체크카드'를 눌러 주세요.",
    hint: "카드 그림 버튼은 보통 왼쪽에 있어요. 영어로 Card 라고 적혀 있기도 해요.",
    skill: "payment",
  },
  {
    screen: "pay-card",
    option: "insert",
    say: "이제 카드를 넣을 차례예요. 실제 키오스크에서는 화면 아래 투입구에 카드를 꽂아요. 여기서는 '카드 꽂기' 버튼을 눌러 주세요.",
    hint: "카드는 IC칩(금색 네모)이 위로, 기계 쪽으로 가게 꽂아요. 결제가 끝날 때까지 빼지 마세요.",
    skill: "payment",
  },
];

export const STORES: StoreTemplate[] = [
  // ───────────────────────────── 카페 ─────────────────────────────
  {
    slug: "sample-cafe",
    name: "동행카페 (예시 매장)",
    category: "cafe",
    categoryLabel: "카페",
    icon: "☕",
    isSample: true,
    color: "#7A4E2D",
    intro: "커피와 차를 주문하는 카페 키오스크예요.",
    kioskTips: [
      "첫 화면에서 매장(Eat in)과 포장(Take out)을 먼저 고른다",
      "메뉴는 커피 / 차·음료 / 디저트 묶음으로 나뉜다",
      "음료를 고르면 HOT/ICE, 컵 크기를 차례로 묻는다",
      "장바구니 화면 오른쪽 아래에 결제하기 버튼이 있다",
    ],
    start: "start",
    screens: [
      {
        id: "start",
        title: "어디에서 드시나요?",
        subtitle: "Eat in or Take out",
        columns: 2,
        options: [
          o("eatin", "매장에서 먹기", "menu-cat", { en: "Eat in", icon: "🍽️", explain: "가게 안에서 먹고 갈 때 누르는 버튼이에요." }),
          o("takeout", "포장하기", "menu-cat", { en: "Take out", icon: "🛍️", explain: "가지고 나갈 때 누르는 버튼이에요." }),
        ],
      },
      {
        id: "menu-cat",
        title: "메뉴 종류를 골라 주세요",
        subtitle: "Category",
        columns: 3,
        options: [
          o("coffee", "커피", "coffee", { en: "Coffee", icon: "☕", explain: "커피 종류를 모아 둔 곳이에요." }),
          o("tea", "차·음료", "tea", { en: "Tea & Drink", icon: "🍵", explain: "커피가 아닌 차와 음료를 모아 둔 곳이에요." }),
          o("dessert", "디저트", "dessert", { en: "Dessert", icon: "🍰", explain: "케이크 같은 간식을 모아 둔 곳이에요." }),
        ],
      },
      {
        id: "coffee",
        title: "커피",
        subtitle: "Coffee",
        columns: 3,
        options: [
          o("americano", "아메리카노", "opt-temp", { en: "Americano", icon: "☕", price: 3000, explain: "우유가 들어가지 않은 커피예요." }),
          o("latte", "카페라떼", "opt-temp", { en: "Cafe Latte", icon: "🥛", price: 3500, explain: "우유가 들어간 부드러운 커피예요." }),
          o("vanilla", "바닐라라떼", "opt-temp", { en: "Vanilla Latte", icon: "🍦", price: 4000, explain: "달콤한 바닐라 맛 우유 커피예요." }),
        ],
      },
      {
        id: "tea",
        title: "차·음료",
        subtitle: "Tea & Drink",
        columns: 2,
        options: [
          o("yuja", "유자차", "opt-temp", { en: "Citron Tea", icon: "🍋", price: 3500 }),
          o("green", "녹차", "opt-temp", { en: "Green Tea", icon: "🍵", price: 3500 }),
        ],
      },
      {
        id: "dessert",
        title: "디저트",
        subtitle: "Dessert",
        columns: 2,
        options: [o("cake", "치즈케이크", "cart", { en: "Cheese Cake", icon: "🍰", price: 4500 })],
      },
      {
        id: "opt-temp",
        title: "따뜻하게? 차갑게?",
        subtitle: "HOT / ICE",
        columns: 2,
        options: [
          o("hot", "따뜻하게", "opt-size", { en: "HOT", icon: "🔥", explain: "따뜻한 음료로 만들어 줘요." }),
          o("ice", "차갑게", "opt-size", { en: "ICE", icon: "🧊", explain: "얼음을 넣은 차가운 음료로 만들어 줘요." }),
        ],
      },
      {
        id: "opt-size",
        title: "컵 크기를 골라 주세요",
        subtitle: "Size",
        columns: 2,
        options: [
          o("regular", "보통", "cart", { en: "Regular", icon: "🥤", price: 0, explain: "기본 크기 컵이에요. 돈이 더 들지 않아요." }),
          o("large", "큰 컵 (+500원)", "cart", { en: "Large", icon: "🧋", price: 500, explain: "더 큰 컵이고 500원이 추가돼요." }),
        ],
      },
      {
        id: "cart",
        title: "주문 내용을 확인해 주세요",
        subtitle: "Order list",
        columns: 2,
        options: [
          o("more", "메뉴 더 담기", "menu-cat", { en: "Add more", icon: "➕", explain: "다른 메뉴를 더 주문할 때 누르는 버튼이에요." }),
          o("pay", "결제하기", "pay-method", { en: "Pay", icon: "💰", explain: "주문을 끝내고 돈을 낼 때 누르는 버튼이에요." }),
        ],
      },
      ...payScreens("주문이 끝났어요! 주문번호 A-27"),
    ],
    missions: [
      {
        id: "ice-americano-takeout",
        title: "차가운 아메리카노 1잔 포장하기",
        description: "포장 → 커피 → 아메리카노 → 차갑게 → 보통 → 결제(카드)",
        steps: [
          { screen: "start", option: "takeout", say: "가지고 나갈 거니까 '포장하기'를 눌러 주세요.", hint: "쇼핑백 그림 버튼이에요. 영어로 Take out 이라고 적혀 있어요.", skill: "order-type" },
          { screen: "menu-cat", option: "coffee", say: "메뉴 종류가 나왔어요. '커피'를 눌러 주세요.", hint: "커피잔 그림이 있는 버튼이에요. 보통 맨 왼쪽에 있어요.", skill: "menu" },
          { screen: "coffee", option: "americano", say: "커피 목록이에요. '아메리카노'를 찾아서 눌러 주세요.", hint: "글자를 천천히 읽어 보세요. Americano 라고 영어로도 적혀 있어요.", skill: "menu" },
          { screen: "opt-temp", option: "ice", say: "차가운 음료를 원하시니 '차갑게'를 눌러 주세요.", hint: "얼음 그림, 영어로 ICE 라고 적힌 버튼이에요.", skill: "option" },
          { screen: "opt-size", option: "regular", say: "컵 크기예요. 기본인 '보통'을 눌러 주세요.", hint: "큰 컵은 돈이 더 들어요. 보통을 고르면 돼요.", skill: "option" },
          { screen: "cart", option: "pay", say: "주문 내용이 맞는지 확인하고 '결제하기'를 눌러 주세요.", hint: "'메뉴 더 담기'는 다른 것을 더 살 때 눌러요. 지금은 '결제하기'예요.", skill: "cart" },
          ...payStepsCard(),
        ],
      },
      {
        id: "hot-latte-eatin",
        title: "따뜻한 카페라떼 매장에서 마시기",
        description: "매장 → 커피 → 카페라떼 → 따뜻하게 → 보통 → 결제(카드)",
        steps: [
          { screen: "start", option: "eatin", say: "가게 안에서 드실 거니까 '매장에서 먹기'를 눌러 주세요.", hint: "접시와 포크 그림, 영어로 Eat in 이에요.", skill: "order-type" },
          { screen: "menu-cat", option: "coffee", say: "'커피'를 눌러 주세요.", hint: "커피잔 그림 버튼이에요.", skill: "menu" },
          { screen: "coffee", option: "latte", say: "'카페라떼'를 찾아서 눌러 주세요.", hint: "우유 그림이 있어요. Cafe Latte 라고 적혀 있어요.", skill: "menu" },
          { screen: "opt-temp", option: "hot", say: "따뜻하게 드실 거니까 '따뜻하게'를 눌러 주세요.", hint: "불꽃 그림, 영어로 HOT 이에요.", skill: "option" },
          { screen: "opt-size", option: "regular", say: "'보통'을 눌러 주세요.", hint: "추가 금액이 없는 기본 크기예요.", skill: "option" },
          { screen: "cart", option: "pay", say: "'결제하기'를 눌러 주세요.", hint: "돈 그림이 있는 버튼이에요.", skill: "cart" },
          ...payStepsCard(),
        ],
      },
    ],
  },

  // ───────────────────────────── 음식점 ─────────────────────────────
  {
    slug: "sample-burger",
    name: "동행버거 (예시 매장)",
    category: "restaurant",
    categoryLabel: "음식점",
    icon: "🍔",
    isSample: true,
    color: "#C8102E",
    intro: "햄버거 세트를 주문하는 패스트푸드 키오스크예요.",
    kioskTips: [
      "첫 화면에서 매장/포장을 고른다",
      "세트 메뉴를 고르면 세트 크기와 음료를 차례로 묻는다",
      "추천 메뉴 광고 화면이 중간에 나오면 '선택 안 함'을 누르면 된다",
    ],
    start: "start",
    screens: [
      {
        id: "start",
        title: "어디에서 드시나요?",
        subtitle: "Eat in or Take out",
        columns: 2,
        options: [
          o("eatin", "매장 식사", "menu-cat", { en: "Eat in", icon: "🍽️", explain: "가게 안에서 먹을 때 누르는 버튼이에요." }),
          o("takeout", "포장", "menu-cat", { en: "Take out", icon: "🛍️", explain: "가지고 갈 때 누르는 버튼이에요." }),
        ],
      },
      {
        id: "menu-cat",
        title: "메뉴",
        subtitle: "Menu",
        columns: 3,
        options: [
          o("set", "세트", "set", { en: "Set", icon: "🍱", explain: "햄버거와 감자튀김, 음료를 함께 파는 묶음이에요." }),
          o("single", "단품", "single", { en: "Burger only", icon: "🍔", explain: "햄버거 하나만 살 때 눌러요." }),
          o("drink", "음료", "drinks", { en: "Drink", icon: "🥤", explain: "음료만 살 때 눌러요." }),
        ],
      },
      {
        id: "set",
        title: "세트 메뉴",
        subtitle: "Set menu",
        columns: 2,
        options: [
          o("bulgogi-set", "불고기버거 세트", "upsell", { en: "Bulgogi Set", icon: "🍔", price: 6900 }),
          o("chicken-set", "치킨버거 세트", "upsell", { en: "Chicken Set", icon: "🍗", price: 7200 }),
        ],
      },
      {
        id: "single",
        title: "단품",
        subtitle: "Burger only",
        columns: 2,
        options: [o("bulgogi", "불고기버거", "cart", { en: "Bulgogi Burger", icon: "🍔", price: 4900 })],
      },
      {
        id: "drinks",
        title: "음료",
        subtitle: "Drink",
        columns: 2,
        options: [o("cola", "콜라", "cart", { en: "Coke", icon: "🥤", price: 2000 })],
      },
      {
        id: "upsell",
        title: "이 메뉴는 어떠세요? (추천 광고)",
        subtitle: "Recommended · 꼭 고르지 않아도 돼요",
        columns: 2,
        options: [
          o("add-cheese", "치즈스틱 추가 (+1,500원)", "set-drink", { en: "Add", icon: "🧀", price: 1500, explain: "돈을 더 내고 치즈스틱을 추가하는 버튼이에요." }),
          o("skip", "선택 안 함", "set-drink", { en: "No thanks", icon: "🙅", explain: "추천 메뉴를 사지 않고 넘어가는 버튼이에요." }),
        ],
      },
      {
        id: "set-drink",
        title: "세트 음료를 골라 주세요",
        subtitle: "Choose drink",
        columns: 3,
        options: [
          o("cola", "콜라", "cart", { en: "Coke", icon: "🥤", price: 0 }),
          o("cider", "사이다", "cart", { en: "Sprite", icon: "🫧", price: 0 }),
          o("coffee", "커피 (+500원)", "cart", { en: "Coffee", icon: "☕", price: 500 }),
        ],
      },
      {
        id: "cart",
        title: "주문 내역",
        subtitle: "Order list",
        columns: 2,
        options: [
          o("more", "추가 주문", "menu-cat", { en: "Add more", icon: "➕", explain: "다른 메뉴를 더 주문하는 버튼이에요." }),
          o("pay", "결제하기", "pay-method", { en: "Pay", icon: "💰", explain: "주문을 끝내고 돈을 낼 때 누르는 버튼이에요." }),
        ],
      },
      ...payScreens("주문 완료! 번호표 132번이 불리면 받아 가세요"),
    ],
    missions: [
      {
        id: "bulgogi-set-eatin",
        title: "불고기버거 세트 매장에서 먹기",
        description: "매장 → 세트 → 불고기버거 세트 → 추천 광고 넘기기 → 콜라 → 결제(카드)",
        steps: [
          { screen: "start", option: "eatin", say: "가게에서 드실 거니까 '매장 식사'를 눌러 주세요.", hint: "접시 그림, Eat in 이라고 적힌 버튼이에요.", skill: "order-type" },
          { screen: "menu-cat", option: "set", say: "햄버거와 감자튀김, 음료를 같이 드시려면 '세트'를 눌러 주세요.", hint: "세트는 묶음이라는 뜻이에요. 도시락 그림 버튼이에요.", skill: "menu" },
          { screen: "set", option: "bulgogi-set", say: "'불고기버거 세트'를 눌러 주세요.", hint: "Bulgogi Set 이라고 적힌 버튼이에요.", skill: "menu" },
          { screen: "upsell", option: "skip", say: "다른 메뉴를 사라는 광고 화면이에요. 필요 없으면 '선택 안 함'을 눌러 주세요.", hint: "광고 화면은 꼭 사지 않아도 돼요. No thanks, 선택 안 함, 건너뛰기를 찾으세요.", skill: "option" },
          { screen: "set-drink", option: "cola", say: "세트에 들어갈 음료예요. '콜라'를 눌러 주세요.", hint: "콜라와 사이다는 추가 돈이 없어요.", skill: "option" },
          { screen: "cart", option: "pay", say: "주문 내역을 확인하고 '결제하기'를 눌러 주세요.", hint: "'추가 주문'이 아니라 '결제하기'예요.", skill: "cart" },
          ...payStepsCard(),
        ],
      },
    ],
  },

  // ───────────────────────────── 영화관 ─────────────────────────────
  {
    slug: "sample-cinema",
    name: "동행시네마 (예시 매장)",
    category: "cinema",
    categoryLabel: "영화관",
    icon: "🎬",
    isSample: true,
    color: "#3B2A73",
    intro: "영화표를 사는 영화관 키오스크예요.",
    kioskTips: [
      "첫 화면에서 '티켓 구매'와 '예매 티켓 출력'이 나뉜다",
      "영화 → 시간 → 인원 → 좌석 순서로 고른다",
      "경로(만 65세 이상) 할인은 인원 고르는 화면에 있다",
    ],
    start: "start",
    screens: [
      {
        id: "start",
        title: "무엇을 하시겠어요?",
        subtitle: "Select",
        columns: 2,
        options: [
          o("buy", "티켓 구매", "movie", { en: "Buy Ticket", icon: "🎟️", explain: "지금 표를 새로 살 때 누르는 버튼이에요." }),
          o("print", "예매 티켓 출력", "movie", { en: "Print Ticket", icon: "🖨️", explain: "휴대전화로 미리 산 표를 종이로 뽑을 때 눌러요." }),
        ],
      },
      {
        id: "movie",
        title: "영화를 골라 주세요",
        subtitle: "Movie",
        columns: 2,
        options: [
          o("m1", "봄날의 약속", "time", { en: "Promise of Spring", icon: "🌸" }),
          o("m2", "바다로 가는 길", "time", { en: "Road to the Sea", icon: "🌊" }),
        ],
      },
      {
        id: "time",
        title: "시간을 골라 주세요",
        subtitle: "Time",
        columns: 3,
        options: [
          o("t1", "오전 11:00", "people", { en: "11:00 AM" }),
          o("t2", "오후 2:00", "people", { en: "2:00 PM", explain: "오후 2시, 낮 시간이에요." }),
          o("t3", "오후 7:30", "people", { en: "7:30 PM", explain: "저녁 7시 반이에요." }),
        ],
      },
      {
        id: "people",
        title: "관람 인원을 골라 주세요",
        subtitle: "Audience",
        columns: 3,
        options: [
          o("adult", "일반 1명", "seat", { en: "Adult", icon: "🧑", price: 14000, explain: "일반 어른 요금이에요." }),
          o("senior", "경로 1명", "seat", { en: "Senior", icon: "👴", price: 7000, explain: "만 65세 이상 할인 요금이에요. 신분증 확인이 필요할 수 있어요." }),
          o("youth", "청소년 1명", "seat", { en: "Youth", icon: "🧒", price: 11000 }),
        ],
      },
      {
        id: "seat",
        title: "좌석을 골라 주세요",
        subtitle: "Seat · 화면(스크린)은 위쪽이에요",
        columns: 3,
        options: [
          o("e5", "E열 5번", "confirm", { en: "E5", icon: "💺", explain: "가운데쯤 자리예요." }),
          o("e6", "E열 6번", "confirm", { en: "E6", icon: "💺" }),
          o("a1", "A열 1번", "confirm", { en: "A1", icon: "💺", explain: "맨 앞 구석 자리라 목이 아플 수 있어요." }),
        ],
      },
      {
        id: "confirm",
        title: "예매 내용을 확인해 주세요",
        subtitle: "Confirm",
        columns: 2,
        options: [
          o("back", "다시 고르기", "movie", { en: "Change", icon: "↩️", explain: "처음부터 다시 고를 때 눌러요." }),
          o("pay", "결제하기", "pay-method", { en: "Pay", icon: "💰" }),
        ],
      },
      ...payScreens("결제 완료! 아래에서 표를 받아 가세요"),
    ],
    missions: [
      {
        id: "senior-2pm",
        title: "경로 할인으로 오후 2시 영화 보기",
        description: "티켓 구매 → 영화 → 오후 2:00 → 경로 1명 → E열 5번 → 결제(카드)",
        steps: [
          { screen: "start", option: "buy", say: "표를 새로 사려면 '티켓 구매'를 눌러 주세요.", hint: "표 그림, Buy Ticket 이라고 적힌 버튼이에요.", skill: "menu" },
          { screen: "movie", option: "m1", say: "'봄날의 약속'을 눌러 주세요.", hint: "벚꽃 그림이 있는 영화예요.", skill: "select" },
          { screen: "time", option: "t2", say: "오후 2시를 눌러 주세요.", hint: "PM 은 오후라는 뜻이에요. 2:00 PM 을 찾으세요.", skill: "select" },
          { screen: "people", option: "senior", say: "만 65세 이상이시면 '경로'를 고르면 반값이에요. '경로 1명'을 눌러 주세요.", hint: "Senior 라고 적힌 버튼이에요. 일반보다 싸요.", skill: "option" },
          { screen: "seat", option: "e5", say: "자리를 고를 차례예요. 'E열 5번'을 눌러 주세요.", hint: "영어 E 와 숫자 5가 같이 적힌 자리예요. 가운데쯤이라 보기 편해요.", skill: "select" },
          { screen: "confirm", option: "pay", say: "내용이 맞으면 '결제하기'를 눌러 주세요.", hint: "'다시 고르기'를 누르면 처음으로 돌아가요.", skill: "confirm" },
          ...payStepsCard(),
        ],
      },
    ],
  },

  // ───────────────────────────── 기차역 ─────────────────────────────
  {
    slug: "sample-train",
    name: "동행역 승차권 발매기 (예시)",
    category: "train",
    categoryLabel: "기차표",
    icon: "🚆",
    isSample: true,
    color: "#0B5CAB",
    intro: "기차표를 사는 역 승차권 발매기예요.",
    kioskTips: [
      "첫 화면에서 '승차권 구매'와 '예약 승차권 발권'이 나뉜다",
      "도착역 → 시간 → 인원(어른/경로) → 좌석 종류 순서",
      "경로 할인은 만 65세 이상, 승차 시 신분증이 필요할 수 있다",
    ],
    start: "start",
    screens: [
      {
        id: "start",
        title: "무엇을 하시겠어요?",
        subtitle: "Select service",
        columns: 2,
        options: [
          o("buy", "승차권 구매", "dest", { en: "Buy Ticket", icon: "🎫", explain: "지금 기차표를 새로 살 때 누르는 버튼이에요." }),
          o("print", "예약 승차권 발권", "dest", { en: "Reserved Ticket", icon: "🖨️", explain: "미리 예약한 표를 종이로 뽑을 때 눌러요." }),
        ],
      },
      {
        id: "dest",
        title: "도착역을 골라 주세요 (출발: 서울)",
        subtitle: "Destination",
        columns: 3,
        options: [
          o("cheonan", "천안아산", "time", { en: "Cheonan-Asan", icon: "📍" }),
          o("daejeon", "대전", "time", { en: "Daejeon", icon: "📍" }),
          o("busan", "부산", "time", { en: "Busan", icon: "📍" }),
        ],
      },
      {
        id: "time",
        title: "출발 시간을 골라 주세요",
        subtitle: "Departure time",
        columns: 3,
        options: [
          o("t1", "09:30", "people", { en: "09:30" }),
          o("t2", "10:00", "people", { en: "10:00" }),
          o("t3", "13:30", "people", { en: "13:30", explain: "13시 30분은 오후 1시 반이에요." }),
        ],
      },
      {
        id: "people",
        title: "인원을 골라 주세요",
        subtitle: "Passenger",
        columns: 2,
        options: [
          o("adult", "어른 1명", "class", { en: "Adult", icon: "🧑", price: 14000 }),
          o("senior", "경로 1명", "class", { en: "Senior", icon: "👴", price: 9800, explain: "만 65세 이상 할인 요금이에요." }),
        ],
      },
      {
        id: "class",
        title: "좌석 종류를 골라 주세요",
        subtitle: "Class",
        columns: 2,
        options: [
          o("normal", "일반실", "confirm", { en: "Standard", icon: "💺", price: 0, explain: "기본 좌석이에요." }),
          o("first", "특실 (+5,000원)", "confirm", { en: "First", icon: "🛋️", price: 5000, explain: "넓은 좌석이고 돈이 더 들어요." }),
        ],
      },
      {
        id: "confirm",
        title: "승차권 내용을 확인해 주세요",
        subtitle: "Confirm",
        columns: 2,
        options: [
          o("back", "다시 선택", "dest", { en: "Change", icon: "↩️" }),
          o("pay", "결제", "pay-method", { en: "Pay", icon: "💰" }),
        ],
      },
      ...payScreens("발권 완료! 아래에서 승차권을 받아 가세요"),
    ],
    missions: [
      {
        id: "cheonan-senior",
        title: "천안아산 가는 기차표 (경로, 10시)",
        description: "승차권 구매 → 천안아산 → 10:00 → 경로 1명 → 일반실 → 결제(카드)",
        steps: [
          { screen: "start", option: "buy", say: "'승차권 구매'를 눌러 주세요.", hint: "승차권은 기차표라는 뜻이에요.", skill: "menu" },
          { screen: "dest", option: "cheonan", say: "도착할 역을 고르는 화면이에요. '천안아산'을 눌러 주세요.", hint: "도착역은 내릴 역이에요.", skill: "select" },
          { screen: "time", option: "t2", say: "'10:00'을 눌러 주세요.", hint: "오전 10시 기차예요.", skill: "select" },
          { screen: "people", option: "senior", say: "만 65세 이상이시면 '경로 1명'을 눌러 주세요.", hint: "Senior 라고 적힌 할인 버튼이에요.", skill: "option" },
          { screen: "class", option: "normal", say: "기본 좌석인 '일반실'을 눌러 주세요.", hint: "특실은 돈이 더 들어요.", skill: "option" },
          { screen: "confirm", option: "pay", say: "내용이 맞으면 '결제'를 눌러 주세요.", hint: "도착역과 시간이 맞는지 먼저 확인해 보세요.", skill: "confirm" },
          ...payStepsCard(),
        ],
      },
    ],
  },

  // ───────────────────────────── 병원 ─────────────────────────────
  {
    slug: "sample-hospital",
    name: "동행병원 접수기 (예시)",
    category: "hospital",
    categoryLabel: "병원 접수",
    icon: "🏥",
    isSample: true,
    color: "#0F7B6C",
    intro: "병원에 도착해서 진료 접수를 하는 키오스크예요.",
    kioskTips: [
      "첫 화면에서 접수 / 수납 / 처방전 중 고른다",
      "처음 온 병원이면 '초진', 와 본 적 있으면 '재진'",
      "본인 확인 화면에서 주민번호를 입력하라고 할 수 있으니 주변을 살피고 직접 입력",
    ],
    start: "start",
    screens: [
      {
        id: "start",
        title: "무엇을 도와드릴까요?",
        subtitle: "Service",
        columns: 3,
        options: [
          o("reception", "진료 접수", "visit", { en: "Reception", icon: "📝", explain: "진료를 받으려고 이름을 올리는 버튼이에요." }),
          o("payment", "수납", "visit", { en: "Payment", icon: "💳", explain: "진료가 끝나고 병원비를 낼 때 눌러요." }),
          o("rx", "처방전 출력", "visit", { en: "Prescription", icon: "💊", explain: "약국에 낼 종이를 뽑을 때 눌러요." }),
        ],
      },
      {
        id: "visit",
        title: "이 병원에 와 보신 적이 있나요?",
        subtitle: "First visit / Revisit",
        columns: 2,
        options: [
          o("first", "처음 왔어요 (초진)", "identify", { en: "First visit", icon: "🆕", explain: "이 병원에 처음 왔을 때 눌러요." }),
          o("revisit", "와 본 적 있어요 (재진)", "identify", { en: "Revisit", icon: "🔁", explain: "전에 진료를 받은 적이 있을 때 눌러요." }),
        ],
      },
      {
        id: "identify",
        title: "본인 확인",
        subtitle: "연습이라 아무것도 입력하지 않아요 · 실제로는 주변을 살피고 직접 입력하세요",
        columns: 2,
        options: [
          o("birth", "생년월일로 확인 (연습)", "dept", { en: "Birth date", icon: "🎂" }),
          o("card", "환자 카드로 확인", "dept", { en: "Patient card", icon: "🪪", explain: "병원에서 받은 환자 카드가 있을 때 눌러요." }),
        ],
      },
      {
        id: "dept",
        title: "진료과를 골라 주세요",
        subtitle: "Department",
        columns: 3,
        options: [
          o("internal", "내과", "confirm", { en: "Internal Medicine", icon: "🩺", explain: "감기, 배탈, 혈압처럼 몸 안쪽을 보는 곳이에요." }),
          o("ortho", "정형외과", "confirm", { en: "Orthopedics", icon: "🦴", explain: "뼈, 관절, 허리를 보는 곳이에요." }),
          o("eye", "안과", "confirm", { en: "Ophthalmology", icon: "👁️", explain: "눈을 보는 곳이에요." }),
        ],
      },
      {
        id: "confirm",
        title: "접수 내용을 확인해 주세요",
        subtitle: "Confirm",
        columns: 2,
        options: [
          o("back", "다시 선택", "dept", { en: "Change", icon: "↩️" }),
          o("ok", "접수하기", "done", { en: "Confirm", icon: "✅" }),
        ],
      },
      { id: "done", title: "접수 완료! 대기번호 15번, 내과 앞에서 기다려 주세요", kind: "done", options: [] },
    ],
    missions: [
      {
        id: "internal-revisit",
        title: "내과 재진 접수하기",
        description: "진료 접수 → 재진 → 생년월일 확인 → 내과 → 접수하기",
        steps: [
          { screen: "start", option: "reception", say: "진료를 받으러 오셨으니 '진료 접수'를 눌러 주세요.", hint: "종이와 연필 그림 버튼이에요.", skill: "menu" },
          { screen: "visit", option: "revisit", say: "전에 와 보셨다면 '와 본 적 있어요(재진)'를 눌러 주세요.", hint: "재진은 다시 진료받는다는 뜻이에요.", skill: "select" },
          { screen: "identify", option: "birth", say: "본인 확인이에요. '생년월일로 확인'을 눌러 주세요. 연습이라 숫자는 입력하지 않아요.", hint: "실제로는 주민번호 앞자리나 생년월일을 넣어요. 뒤에 사람이 있으면 화면을 손으로 가리세요.", skill: "identify" },
          { screen: "dept", option: "internal", say: "진료과를 골라요. '내과'를 눌러 주세요.", hint: "청진기 그림 버튼이에요.", skill: "select" },
          { screen: "confirm", option: "ok", say: "내용이 맞으면 '접수하기'를 눌러 주세요.", hint: "초록색 체크 표시 버튼이에요.", skill: "confirm" },
        ],
      },
    ],
  },

  // ───────────────────────────── 무인민원발급기 ─────────────────────────────
  {
    slug: "sample-civil",
    name: "무인민원발급기 (예시)",
    category: "civil",
    categoryLabel: "무인민원발급기",
    icon: "🏛️",
    isSample: true,
    color: "#1F4E79",
    intro: "주민센터·역에 있는 무인민원발급기로 등본을 떼는 연습이에요.",
    kioskTips: [
      "첫 화면에서 주민등록 / 가족관계 / 토지·건축물 등 종류를 고른다",
      "본인 확인은 지문 인식이나 신분증으로 한다",
      "수수료는 현금이나 카드로 낸다",
    ],
    start: "start",
    screens: [
      {
        id: "start",
        title: "발급할 서류 종류를 골라 주세요",
        subtitle: "Document type",
        columns: 3,
        options: [
          o("resident", "주민등록", "doc", { en: "Resident", icon: "🏠", explain: "등본·초본을 뗄 때 누르는 곳이에요." }),
          o("family", "가족관계", "doc", { en: "Family", icon: "👨‍👩‍👧", explain: "가족관계증명서를 뗄 때 눌러요." }),
          o("land", "토지·건축물", "doc", { en: "Land", icon: "🗺️", explain: "땅이나 건물 서류를 뗄 때 눌러요." }),
        ],
      },
      {
        id: "doc",
        title: "서류를 골라 주세요",
        subtitle: "Select document",
        columns: 2,
        options: [
          o("deungbon", "주민등록표 등본", "identify", { en: "Certified copy", icon: "📄", explain: "함께 사는 가족이 모두 나오는 서류예요." }),
          o("chobon", "주민등록표 초본", "identify", { en: "Abstract", icon: "📃", explain: "나 혼자의 주소 변경 기록이 나오는 서류예요." }),
        ],
      },
      {
        id: "identify",
        title: "본인 확인",
        subtitle: "연습이라 실제 지문은 읽지 않아요",
        columns: 1,
        options: [o("finger", "지문 대기 (연습)", "copies", { en: "Fingerprint", icon: "👆" })],
      },
      {
        id: "copies",
        title: "몇 부 뽑을까요?",
        subtitle: "Copies",
        columns: 3,
        options: [
          o("c1", "1부", "pay", { en: "1", price: 200 }),
          o("c2", "2부", "pay", { en: "2", price: 400 }),
          o("c3", "3부", "pay", { en: "3", price: 600 }),
        ],
      },
      {
        id: "pay",
        title: "수수료를 내 주세요",
        subtitle: "Fee · 연습이라 실제 결제는 되지 않아요",
        columns: 2,
        options: [
          o("cash", "현금 넣기 (연습)", "done", { en: "Cash", icon: "💵" }),
          o("card", "카드 결제 (연습)", "done", { en: "Card", icon: "💳" }),
        ],
      },
      { id: "done", title: "발급 완료! 아래 출구에서 서류를 받아 가세요", kind: "done", options: [] },
    ],
    missions: [
      {
        id: "deungbon-1",
        title: "주민등록표 등본 1부 떼기",
        description: "주민등록 → 등본 → 지문 확인 → 1부 → 현금",
        steps: [
          { screen: "start", option: "resident", say: "등본은 '주민등록'에 들어 있어요. '주민등록'을 눌러 주세요.", hint: "집 그림 버튼이에요.", skill: "menu" },
          { screen: "doc", option: "deungbon", say: "'주민등록표 등본'을 눌러 주세요.", hint: "등본은 가족이 모두 나오고, 초본은 나 혼자 나와요.", skill: "select" },
          { screen: "identify", option: "finger", say: "본인 확인이에요. 실제로는 지문 인식기에 손가락을 올려요. 여기서는 버튼을 눌러 주세요.", hint: "보통 오른손 엄지를 올려요. 인식이 안 되면 손가락을 닦고 다시 해 보세요.", skill: "identify" },
          { screen: "copies", option: "c1", say: "몇 장 뽑을지 골라요. '1부'를 눌러 주세요.", hint: "1부는 한 장이라는 뜻이에요.", skill: "select" },
          { screen: "pay", option: "cash", say: "수수료를 낼 차례예요. '현금 넣기'를 눌러 주세요.", hint: "동전이나 지폐를 넣는 곳이 화면 아래에 있어요.", skill: "payment" },
        ],
      },
    ],
  },
];

export function getStore(slug: string | undefined): StoreTemplate | undefined {
  return STORES.find((s) => s.slug === slug);
}

export function getScreen(store: StoreTemplate, id: string): KioskScreen | undefined {
  return store.screens.find((s) => s.id === id);
}

/** 템플릿이 올바른지 검사 (테스트용) */
export function validateStores(): string[] {
  const errors: string[] = [];
  for (const s of STORES) {
    const ids = new Set(s.screens.map((x) => x.id));
    if (!ids.has(s.start)) errors.push(`${s.slug}: start 화면 없음`);
    for (const sc of s.screens)
      for (const op of sc.options) if (!ids.has(op.next)) errors.push(`${s.slug}/${sc.id}/${op.id}: next '${op.next}' 없음`);
    for (const m of s.missions) {
      let cur = s.start;
      m.steps.forEach((st, i) => {
        if (st.screen !== cur) errors.push(`${s.slug}/${m.id} ${i + 1}단계: 화면 ${st.screen} ≠ 실제 ${cur}`);
        const sc = s.screens.find((x) => x.id === st.screen);
        const op = sc?.options.find((x) => x.id === st.option);
        if (!op) errors.push(`${s.slug}/${m.id} ${i + 1}단계: 버튼 ${st.option} 없음`);
        else cur = op.next;
      });
      const last = s.screens.find((x) => x.id === cur);
      if (last?.kind !== "done") errors.push(`${s.slug}/${m.id}: 마지막이 완료 화면이 아님 (${cur})`);
    }
  }
  return errors;
}
