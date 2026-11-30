import { Link } from 'react-router-dom';

const TABS = [
  { mode: 'login', label: '로그인', to: '/login' },
  { mode: 'signup', label: '회원가입', to: '/signup' },
];

/** [로그인 | 회원가입] 탭 — 지금 어느 화면인지 검정 탭으로 바로 보인다.
 *  페이지에서는 주소를 바꾸는 링크(linkState: 돌아갈 곳 유지), 모달에서는 onChange 로 전환 */
export default function AuthTabs({ mode, onChange, linkState }) {
  return (
    <div className="auth-tabs" role="group" aria-label="로그인 또는 회원가입">
      {TABS.map((t) => {
        const active = t.mode === mode;
        if (onChange) {
          return (
            <button key={t.mode} type="button" className="auth-tabs__item" aria-pressed={active} onClick={() => onChange(t.mode)}>
              {t.label}
            </button>
          );
        }
        return (
          <Link key={t.mode} to={t.to} state={linkState} replace className="auth-tabs__item" aria-current={active ? 'page' : undefined}>
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
