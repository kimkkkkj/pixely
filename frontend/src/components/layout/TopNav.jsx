import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { selectIsAdmin, useAuthStore } from '../../store/authStore';
import { toast, useUiStore } from '../../store/uiStore';
import Dropdown from '../common/Dropdown';
import Icon from '../common/Icon';
import { Logo } from '../common/Display';
import { initials } from './navItems';

/** 상단 내비게이션: 로고 · 알약 메뉴 · [페이지 액션] · 도움말 · 계정 */
export default function TopNav() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = useAuthStore(selectIsAdmin);
  const logout = useAuthStore((s) => s.logout);
  const setTopbarSlot = useUiStore((s) => s.setTopbarSlot);
  const tourOpen = useUiStore((s) => s.tourOpen);
  const faqOpen = useUiStore((s) => s.faqOpen);
  const toggleTour = useUiStore((s) => s.toggleTour);
  const toggleFaq = useUiStore((s) => s.toggleFaq);

  // 사용법 투어는 스튜디오 화면을 비춘다: 다른 페이지면 먼저 스튜디오로 이동
  const startGuide = () => {
    if (!tourOpen && !location.pathname.startsWith('/studio')) navigate('/studio');
    toggleTour();
  };
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.info('로그아웃되었습니다.');
    navigate('/login');
  };

  // 화면 표기는 영문 + 아이콘, 스크린리더에는 한국어 이름
  const links = [
    { to: '/studio', label: '스튜디오', ko: '스튜디오', icon: 'grid' },
    user && { to: '/history', label: '내 기록', ko: '내 기록', icon: 'history' },
    { to: '/copy-check', label: '문구 검수', ko: '문구 검수', icon: 'spellcheck' },
    isAdmin && { to: '/admin', label: '관리자', ko: '관리자', icon: 'shield' },
  ].filter(Boolean);

  return (
    <header className="topnav">
      <div className="topnav__left">
        <Link to="/studio" className="topnav__logo" aria-label="Pixely 스튜디오">
          <Logo height={30} />
        </Link>
      </div>

      <nav className="topnav__nav" aria-label="주 메뉴">
        {links.length > 1 && links.map((l) => (
          <NavLink key={l.to} to={l.to} className="topnav__link" aria-label={l.ko}>
            <Icon name={l.icon} size={14} />
            <span>{l.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="topnav__right">
      <div className="topnav__slot" ref={setTopbarSlot} />

      <div className="topnav__icons">
        <button type="button" className={`topnav__icon ${tourOpen ? 'active' : ''}`} aria-label="사용법 둘러보기" aria-pressed={tourOpen} onClick={startGuide} data-tour-toggle>
          <Icon name="compass" size={14} /><span>가이드</span>
        </button>
        <button type="button" className={`topnav__icon ${faqOpen ? 'active' : ''}`} aria-label="자주 묻는 질문" aria-pressed={faqOpen} aria-expanded={faqOpen} onClick={toggleFaq} data-faq-toggle>
          <Icon name="help" size={14} /><span>FAQ</span>
        </button>
      </div>

      {user ? (
        <Dropdown
          label="계정 메뉴"
          trigger={(props) => (
            <button type="button" className="topnav__account" aria-label={`${user.nickname} 계정 메뉴`} {...props}>
              <span className="topnav__avatar" aria-hidden="true">{initials(user.nickname)}</span>
              <Icon name="chevronDown" size={12} />
            </button>
          )}
          items={[
            {
              header: (
                <div className="account-info">
                  <span className="avatar avatar--lg" aria-hidden="true">{initials(user.nickname)}</span>
                  <span className="account-info__text">
                    <span className="account-info__nick u-truncate">{user.nickname}</span>
                    <span className="account-info__email u-truncate">{user.email}</span>
                  </span>
                </div>
              ),
            },
            { divider: true },
            { label: '내 기록', icon: 'history', onSelect: () => navigate('/history') },
            ...(isAdmin ? [{ label: '관리자', icon: 'shield', onSelect: () => navigate('/admin') }] : []),
            { label: '가이드', icon: 'compass', onSelect: startGuide },
            { label: 'FAQ', icon: 'help', onSelect: toggleFaq },
            { divider: true },
            { label: '로그아웃', icon: 'logout', onSelect: handleLogout },
          ]}
        />
      ) : (
        <div className="topnav__auth">
          {/* 하나의 캡슐 안에 로그인(글자) · 회원가입(검정 알약) */}
          <button type="button" className="topnav__login" onClick={() => navigate('/login', { state: { from: location.pathname } })}>로그인</button>
          <button type="button" className="topnav__signup" onClick={() => navigate('/signup', { state: { from: location.pathname } })}>
            회원가입
            <span className="topnav__signup-dot" aria-hidden="true" />
          </button>
        </div>
      )}
      </div>
    </header>
  );
}
