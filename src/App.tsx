import { BrowserRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { SettingsProvider } from "./lib/settings";
import Ask from "./pages/Ask";
import ComingSoon from "./pages/ComingSoon";
import Helper from "./pages/Helper";
import Home from "./pages/Home";
import Learn from "./pages/Learn";
import MyPage from "./pages/MyPage";
import PracticeList from "./pages/PracticeList";
import PracticePlay from "./pages/PracticePlay";
import Records from "./pages/Records";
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
            <Route path="practice" element={<PracticeList />} />
            <Route path="practice/:slug" element={<PracticePlay />} />
            <Route path="practice/:slug/:missionId" element={<PracticePlay />} />
            <Route path="records" element={<Records />} />
            <Route path="soon/:id" element={<ComingSoon />} />
            <Route path="*" element={<ComingSoon />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SettingsProvider>
  );
}
