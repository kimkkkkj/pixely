import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useUiStore } from '../../store/uiStore';
import Modal from '../common/Modal';
import AuthForm from './AuthForm';
import AuthTabs from './AuthTabs';
import SocialLogin from './SocialLogin';

/** 비로그인 상태에서 생성 버튼 등을 눌렀을 때 뜨는 로그인 모달.
 *  위쪽 [로그인 | 회원가입] 탭으로 창 안에서 바로 가입할 수 있다 (고른 사진 · 요청사항 유지) */
export default function LoginModal() {
  const location = useLocation();
  const { open, reason } = useUiStore((s) => s.loginModal);
  const close = useUiStore((s) => s.closeLogin);
  const [mode, setMode] = useState('login');

  // 열 때마다 로그인 탭부터
  useEffect(() => {
    if (open) setMode('login');
  }, [open]);

  const isSignup = mode === 'signup';
  return (
    <Modal
      open={open}
      onClose={close}
      size="sm"
      title={isSignup ? '1분이면 가입이 끝나요' : '로그인이 필요해요'}
      description={isSignup ? '가입하면 바로 이어서 광고 컷을 만들 수 있어요.' : reason || '로그인하면 이미지를 생성하고 기록을 저장할 수 있어요.'}
    >
      <AuthTabs mode={mode} onChange={setMode} />
      <SocialLogin from={location.pathname} mode={mode} />
      <div className="auth-divider"><span>또는 이메일로</span></div>
      <AuthForm key={mode} mode={mode} onSuccess={close} />
    </Modal>
  );
}
