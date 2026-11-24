import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { AuthProvider } from "./lib/auth";
import { SettingsProvider } from "./lib/settings";
import Ask from "./pages/Ask";
import { Login, ResetPassword, Signup, UpdatePassword } from "./pages/AuthPages";
import Family from "./pages/Family";
import ComingSoon from "./pages/ComingSoon";
import Helper from "./pages/Helper";
import Home from "./pages/Home";
import Learn from "./pages/Learn";
import MyPage from "./pages/MyPage";
import PracticeList from "./pages/PracticeList";
import PracticePlay from "./pages/PracticePlay";
import Records from "./pages/Records";
import StoreLanding from "./pages/StoreLanding";

// QR 기능은 필요할 때만 불러와서 첫 화면을 빠르게
const Scan = lazy(() => import("./pages/Scan"));
const StoresQR = lazy(() => import("./pages/StoresQR"));
const StorePoster = lazy(() => import("./pages/StorePoster"));

const Loading = () => (
  <p className="p-6 text-center text-muted" role="status">
    불러오는 중이에요…
  </p>
);
import Translate from "./pages/Translate";

export default function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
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
            <Route path="login" element={<Login />} />
            <Route path="signup" element={<Signup />} />
            <Route path="reset-password" element={<ResetPassword />} />
            <Route path="update-password" element={<UpdatePassword />} />
            <Route path="family/:token" element={<Family />} />
            <Route path="scan" element={<Suspense fallback={<Loading />}><Scan /></Suspense>} />
            <Route path="s/:slug" element={<StoreLanding />} />
            <Route path="stores" element={<Suspense fallback={<Loading />}><StoresQR /></Suspense>} />
            <Route path="soon/:id" element={<ComingSoon />} />
            <Route path="*" element={<ComingSoon />} />
          </Route>
          {/* 인쇄용 포스터는 위·아래 메뉴 없이 */}
          <Route path="stores/:slug/poster" element={<Suspense fallback={<Loading />}><StorePoster /></Suspense>} />
        </Routes>
      </BrowserRouter>
      </AuthProvider>
    </SettingsProvider>
  );
}
