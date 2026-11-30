import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { authApi } from './api';
import { useAuthStore } from './store/authStore';
import TopNav from './components/layout/TopNav';
import LoginModal from './components/layout/LoginModal';
import GuideTour from './components/layout/GuideTour';
import FaqPanel from './components/layout/FaqPanel';
import DesktopOnly from './components/layout/DesktopOnly';
import { useIsNarrow } from './hooks/useIsNarrow';
import { RequireAdmin, RequireAuth, RootRedirect } from './components/layout/Guards';
import { ConfirmHost, ToastViewport } from './components/common/Feedback';
import { Loader } from './components/common/Display';

const StudioPage = lazy(() => import('./pages/StudioPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const CopyCheckPage = lazy(() => import('./pages/CopyCheckPage'));
const SharePage = lazy(() => import('./pages/SharePage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const OAuthCallbackPage = lazy(() => import('./pages/OAuthCallbackPage'));

const AUTH_PATHS = ['/login', '/signup', '/oauth/callback'];

function PageFallback() {
  return (
    <div className="page-fallback">
      <Loader />
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);
  const isAuth = AUTH_PATHS.includes(location.pathname);
  const isStudio = location.pathname.startsWith('/studio');
  const narrow = useIsNarrow();
  // PC 전용 서비스: 좁은 화면은 안내만. 공유 링크는 휴대폰으로 많이 열어서 예외
  const blocked = narrow && !location.pathname.startsWith('/share/');

  useEffect(() => {
    if (!isStudio) window.scrollTo(0, 0);
  }, [location.pathname, isStudio]);

  // 저장된 토큰이 있으면 사용자 정보 갱신 (만료 시 인터셉터가 로그아웃 처리)
  useEffect(() => {
    if (token) authApi.me().then(setUser).catch(() => {});
  }, [token, setUser]);

  if (blocked) return <><DesktopOnly /><ToastViewport /></>;

  return (
    <div className={`app ${isStudio ? 'app--workspace' : ''} ${isAuth ? 'app--bare' : ''}`}>
      <a href="#main" className="skip-link">본문으로 건너뛰기</a>
      {!isAuth && <TopNav />}
      <main id="main" className="app__main">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/studio" element={<StudioPage />} />
            <Route path="/history" element={<RequireAuth><HistoryPage /></RequireAuth>} />
            <Route path="/copy-check" element={<CopyCheckPage />} />
            <Route path="/share/:token" element={<SharePage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/signup" element={<AuthPage mode="signup" />} />
            <Route path="/oauth/callback" element={<OAuthCallbackPage />} />
            <Route path="/admin" element={<RequireAdmin><AdminPage /></RequireAdmin>} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>
      <LoginModal />
      {!isAuth && <GuideTour />}
      {!isAuth && <FaqPanel />}
      <ConfirmHost />
      <ToastViewport />
    </div>
  );
}
