/** 색은 CSS 변수로 정의해서, 고대비 모드에서 변수만 바꿔 전체 색을 바꿉니다. */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"),
        card: v("card"),
        ink: v("ink"),
        muted: v("muted"),
        line: v("line"),
        primary: v("primary"),
        "on-primary": v("on-primary"),
        sky: v("sky"),
        accent: v("accent"),
        mint: v("mint"),
        peach: v("peach"),
        lilac: v("lilac"),
        sun: v("sun"),
        warn: v("warn"),
        "warn-bg": v("warn-bg"),
        danger: v("danger"),
      },
      fontFamily: {
        sans: ["Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "sans-serif"],
      },
      borderRadius: { xl2: "1.25rem" },
    },
  },
  plugins: [],
};
