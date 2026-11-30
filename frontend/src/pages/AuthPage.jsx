import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { libraryApi } from '../api';
import { useAuthStore } from '../store/authStore';
import AuthForm from '../components/layout/AuthForm';
import SocialLogin from '../components/layout/SocialLogin';
import Icon from '../components/common/Icon';
import { Logo } from '../components/common/Display';
import '../styles/pages.css';

const AUTH_PATHS = ['/login', '/signup', '/'];

/** 왼쪽 비주얼: 세로 3줄, 줄마다 다른 속도로 천천히 흐른다 */
const COLUMN_COUNT = 3;
const COLUMN_SECONDS = [58, 72, 64];

function collageColumns(images) {
  if (!images.length) return [];
  const perColumn = Math.max(5, Math.ceil(images.length / COLUMN_COUNT));
  return Array.from({ length: COLUMN_COUNT }, (_, c) =>
    Array.from({ length: perColumn }, (_, k) => images[(c + k * COLUMN_COUNT) % images.length]),
  );
}

/** 공용 샘플(가상 모델 · 상품)을 섞어서 가져온다 */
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
  const [params] = useSearchParams();
  const token = useAuthStore((s) => s.token);
  const requested = location.state?.from;
  const from = requested && !AUTH_PATHS.includes(requested) ? requested : '/studio';
  const collage = useCollage();
  const oauthError = params.get('oauthError');

  useEffect(() => {
    if (token) navigate(from, { replace: true });
  }, [token, from, navigate]);

  const isSignup = mode === 'signup';
  return (
    <div className="auth">
      {/* 왼쪽: 선명한 이미지가 흐르는 비주얼 (흐림 · 덮개 없음) */}
      <aside className="auth-visual" aria-hidden="true">
        <div className="auth-collage">
          {collageColumns(collage).map((col, c) => (
            <div key={c} className="auth-collage__col" style={{ '--collage-dur': `${COLUMN_SECONDS[c]}s`, animationDelay: `-${c * 9}s` }}>
              {[...col, ...col].map((img, i) => (
                <div key={`${img.id}-${i}`} className={`auth-collage__item ${img.type === 'PRODUCT' ? 'is-product product-shot' : ''}`}>
                  <img src={img.imageUrl} alt="" width={img.width || undefined} height={img.height || undefined} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="auth-visual__copy">
          <p className="auth-visual__eyebrow">AI AD STUDIO</p>
          <p className="auth-visual__title">상품 한 장으로,<br />광고 컷까지.</p>
          <p className="auth-visual__sub">상품 사진과 모델을 고르면 AI가 광고 이미지를 만들어 드려요.</p>
          <ul className="auth-visual__points">
            <li>상품 사진 한 장</li>
            <li>저작권 걱정 없는 가상 모델</li>
            <li>몇 초 만에 완성</li>
          </ul>
        </div>
      </aside>

      {/* 오른쪽: 폼 */}
      <main className="auth-panel">
        <div className="auth-panel__inner">
          <Logo height={34} />
          <h1 className="auth-panel__title">{isSignup ? '회원가입' : '로그인'}</h1>
          <p className="auth-panel__sub">{isSignup ? '계정을 만들고 바로 광고 컷을 만들어 보세요.' : '다시 오신 걸 환영해요.'}</p>

          {oauthError && (
            <p className="auth-alert" role="alert"><Icon name="alert" size={14} />{oauthError}</p>
          )}

          <AuthForm mode={mode} onSuccess={() => navigate(from, { replace: true })} />
          <div className="auth-divider"><span>{isSignup ? 'SNS 계정으로 시작하기' : '간편 로그인'}</span></div>
          <SocialLogin from={from} mode={mode} compact />

          <p className="auth-switch">
            {isSignup ? '이미 계정이 있나요? ' : '아직 계정이 없나요? '}
            <Link to={isSignup ? '/login' : '/signup'} state={location.state}>
              {isSignup ? '로그인' : '회원가입'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
