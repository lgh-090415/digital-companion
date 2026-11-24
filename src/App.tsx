import { BrowserRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { SettingsProvider } from "./lib/settings";
import Ask from "./pages/Ask";
import ComingSoon from "./pages/ComingSoon";
import Helper from "./pages/Helper";
import Home from "./pages/Home";
import Learn from "./pages/Learn";
import MyPage from "./pages/MyPage";
import Translate from "./pages/Translate";

export default function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="ask" element={<Ask />} />
            <Route path="translate" element={<Translate />} />
            <Route path="learn" element={<Learn />} />
            <Route path="me" element={<MyPage />} />
            <Route path="helper" element={<Helper />} />
            {/* 4부에서 실제 화면으로 바뀝니다 */}
            <Route path="practice" element={<ComingSoon id="practice" />} />
            <Route path="soon/:id" element={<ComingSoon />} />
            <Route path="*" element={<ComingSoon />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SettingsProvider>
  );
}
