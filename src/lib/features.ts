/** 메인 화면 8개 기능 — 아직 안 만든 기능은 ready:false 로 두고 '준비 중'이라고 솔직하게 보여 줍니다. */
export interface Feature {
  id: string;
  title: string;
  desc: string;
  icon: string;
  tint: "sky" | "mint" | "peach" | "lilac" | "sun";
  to: string;
  ready: boolean;
  plan: string; // 준비 중일 때: 언제 만드는지
}

export const FEATURES: Feature[] = [
  { id: "helper", title: "AI 화면 도우미", desc: "키오스크나 화면을 카메라로 비추면 무엇을 누를지 알려 드려요", icon: "📷", tint: "sky", to: "/helper", ready: false, plan: "3부" },
  { id: "practice", title: "키오스크 연습", desc: "카페·병원·기차역 키오스크를 미리 연습해요", icon: "🧾", tint: "mint", to: "/practice", ready: false, plan: "4부" },
  { id: "ask", title: "음성으로 질문하기", desc: "말로 물어보면 쉬운 말로 답해 드려요", icon: "🎤", tint: "peach", to: "/ask", ready: true, plan: "" },
  { id: "search", title: "AI 대화형 검색", desc: "궁금한 것을 대화하듯 찾아 드려요", icon: "🔎", tint: "lilac", to: "/soon/search", ready: false, plan: "다음 단계" },
  { id: "translate", title: "영어 번역", desc: "영어 버튼·안내문을 우리말로 풀어 드려요", icon: "🔤", tint: "sun", to: "/translate", ready: true, plan: "" },
  { id: "scam", title: "보이스피싱 예방", desc: "의심스러운 문자·전화를 함께 확인해요", icon: "🛡️", tint: "peach", to: "/soon/scam", ready: false, plan: "다음 단계" },
  { id: "basics", title: "디지털 기초 배우기", desc: "휴대전화 기본 사용법을 차근차근 배워요", icon: "📱", tint: "mint", to: "/soon/basics", ready: false, plan: "다음 단계" },
  { id: "records", title: "나의 학습 기록", desc: "연습한 내용과 다음 공부를 보여 드려요", icon: "📒", tint: "sky", to: "/soon/records", ready: false, plan: "6부" },
];

export const getFeature = (id: string | undefined) => FEATURES.find((f) => f.id === id);

export const TINT_BG: Record<Feature["tint"], string> = {
  sky: "bg-sky",
  mint: "bg-mint",
  peach: "bg-peach",
  lilac: "bg-lilac",
  sun: "bg-sun",
};
