import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { authApi } from '../../api';
import { withBase } from '../../lib/base';

/* 제공자 로고 (각 사의 로그인 버튼 가이드에 맞춘 심볼) */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path className="g-red" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path className="g-blue" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path className="g-yellow" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path className="g-green" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
function KakaoMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="currentColor" d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.88 5.32 4.71 6.74l-.96 3.53c-.08.31.27.56.54.38l4.2-2.78c.49.05.99.08 1.51.08 5.52 0 10-3.58 10-8s-4.48-8-10-8z" />
    </svg>
  );
}
function NaverMark() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
      <path fill="currentColor" d="M16.27 12.85 7.46 0H0v24h7.73V11.15L16.54 24H24V0h-7.73z" />
    </svg>
  );
}

const PROVIDERS = [
  { key: 'kakao', name: '카카오로', Mark: KakaoMark },
  { key: 'naver', name: '네이버로', Mark: NaverMark },
  { key: 'google', name: 'Google로', Mark: GoogleMark },
];

/**
 * 소셜 로그인 버튼. 서버에 키가 설정된 제공자만 보인다.
 * 개발 모드에서는 키가 없는 버튼도 비활성으로 보여 준다 (디자인 확인용).
 */
export default function SocialLogin({ from, mode = 'login', compact = false }) {
  const location = useLocation();
  const [enabled, setEnabled] = useState(null);

  useEffect(() => {
    let cancelled = false;
    authApi.oauthProviders().then((list) => !cancelled && setEnabled(list || [])).catch(() => !cancelled && setEnabled([]));
    return () => {
      cancelled = true;
    };
  }, []);

  if (enabled === null) return <div className="social social--loading" aria-hidden="true" />;
  const visible = PROVIDERS.filter((p) => enabled.includes(p.key) || import.meta.env.DEV);
  if (!visible.length) return null;

  const target = from || location.state?.from || '/studio';
  if (compact) {
    // 로그인 페이지: 각 사 색의 동그란 버튼 3개 (이름은 마우스를 올리면 보임)
    return (
      <div className="social-row">
        {visible.map(({ key, name, Mark }) => {
          const label = `${name} ${mode === 'signup' ? '시작하기' : '로그인'}`;
          const on = enabled.includes(key);
          return (
            <a
              key={key}
              className={`social-row__btn social__btn--${key} ${on ? '' : 'is-disabled'}`}
              href={on ? withBase(`/api/auth/oauth/${key}/start?from=${encodeURIComponent(target)}`) : undefined}
              aria-label={label}
              aria-disabled={!on || undefined}
              title={on ? label : `${label} · 서버에 키를 설정하면 사용할 수 있어요`}
            >
              <Mark />
            </a>
          );
        })}
      </div>
    );
  }
  return (
    <div className="social">
      {visible.map(({ key, name, Mark }) => {
        const label = `${name} ${mode === 'signup' ? '시작하기' : '로그인'}`;
        const on = enabled.includes(key);
        return (
          <a
            key={key}
            className={`social__btn social__btn--${key} ${on ? '' : 'is-disabled'}`}
            href={on ? withBase(`/api/auth/oauth/${key}/start?from=${encodeURIComponent(target)}`) : undefined}
            aria-disabled={!on || undefined}
            title={on ? undefined : '서버에 키를 설정하면 사용할 수 있어요 (.env)'}
          >
            <span className="social__mark"><Mark /></span>
            <span>{label}</span>
          </a>
        );
      })}
    </div>
  );
}
