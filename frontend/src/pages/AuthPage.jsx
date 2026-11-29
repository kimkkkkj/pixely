import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { libraryApi } from '../api';
import { useAuthStore } from '../store/authStore';
import AuthForm from '../components/layout/AuthForm';
import { Logo } from '../components/common/Display';
import '../styles/pages.css';

const AUTH_PATHS = ['/login', '/signup', '/'];

/** 배경 콜라주: 공용 샘플(가상 모델 · 상품)을 섞어서 메이슨리로 */
function useCollage() {
  const [images, setImages] = useState([]);
  useEffect(() => {
    let cancelled = false;
    Promise.all([libraryApi.list({ type: 'MODEL', size: 12 }), libraryApi.list({ type: 'PRODUCT', size: 16 })])
      .then(([m, p]) => {
        if (cancelled) return;
        const mixed = [];
        const max = Math.max(m.content.length, p.content.length);
        for (let i = 0; i < max; i += 1) {
          if (m.content[i]) mixed.push(m.content[i]);
          if (p.content[i]) mixed.push(p.content[i]);
        }
        setImages(mixed.filter((img) => img.sample));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return images;
}

export default function AuthPage({ mode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const token = useAuthStore((s) => s.token);
  const requested = location.state?.from;
  const from = requested && !AUTH_PATHS.includes(requested) ? requested : '/studio';
  const collage = useCollage();

  useEffect(() => {
    if (token) navigate(from, { replace: true });
  }, [token, from, navigate]);

  const isSignup = mode === 'signup';
  return (
    <div className="auth-page">
      <div className="auth-collage" aria-hidden="true">
        {collage.map((img) => (
          <div key={img.id} className={`auth-collage__item ${img.type === 'PRODUCT' ? 'is-product product-shot' : ''}`}>
            <img src={img.imageUrl} alt="" width={img.width || undefined} height={img.height || undefined} />
          </div>
        ))}
      </div>
      <div className="auth-veil" aria-hidden="true" />

      <div className="auth-card">
        <div className="auth-card__head">
          <Logo variant="mark" height={40} />
          <h1 className="auth-card__title">{isSignup ? 'Pixely 시작하기' : 'Pixely에 오신 걸 환영해요'}</h1>
          <p className="auth-card__tagline">상품 사진 한 장과 모델 한 명으로 광고 컷을 만들어 보세요</p>
        </div>
        <AuthForm mode={mode} onSuccess={() => navigate(from, { replace: true })} />
        <p className="auth-switch">
          {isSignup ? '이미 계정이 있나요? ' : '아직 계정이 없나요? '}
          <Link to={isSignup ? '/login' : '/signup'} state={location.state}>
            {isSignup ? 'Log in' : 'Sign up'}
          </Link>
        </p>
        <p className="auth-page__foot">
          <Link to="/guide">Guide</Link>
          <span aria-hidden="true">·</span>
          <Link to="/faq">FAQ</Link>
        </p>
      </div>
    </div>
  );
}
