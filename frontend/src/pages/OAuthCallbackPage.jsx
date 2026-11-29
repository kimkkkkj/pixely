import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api';
import { useAuthStore } from '../store/authStore';
import { toast } from '../store/uiStore';
import { Loader } from '../components/common/Display';
import '../styles/pages.css';

/** 소셜 로그인 후 서버가 보내는 곳: /oauth/callback#token=...&from=/studio */
export default function OAuthCallbackPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    // 토큰이 주소창 · 방문 기록에 남지 않도록 바로 지운다
    window.history.replaceState(null, '', window.location.pathname);
    const token = params.get('token');
    const from = params.get('from');
    const target = from && from.startsWith('/') && !from.startsWith('//') ? from : '/studio';
    if (!token) {
      navigate('/login', { replace: true });
      return;
    }
    setSession({ accessToken: token, user: null });
    authApi
      .me()
      .then((user) => {
        setUser(user);
        toast.success(`${user.nickname}님, 환영합니다!`);
        navigate(target, { replace: true });
      })
      .catch(() => {
        logout();
        navigate(`/login?oauthError=${encodeURIComponent('로그인 정보를 확인하지 못했어요. 다시 시도해 주세요.')}`, { replace: true });
      });
  }, [navigate, setSession, setUser, logout]);

  return (
    <div className="oauth-callback">
      <Loader text="로그인 중…" />
    </div>
  );
}
