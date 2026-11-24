import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 개발 모드: 화면(vite, 5173) → /api 요청은 서버(3001)로 넘깁니다.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: { "/api": "http://localhost:3001" },
  },
});
