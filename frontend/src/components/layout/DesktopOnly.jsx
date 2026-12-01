import { useState } from 'react';
import { DESKTOP_MIN } from '../../hooks/useIsNarrow';
import { Logo } from '../common/Display';
import Icon from '../common/Icon';
import { toast } from '../../store/uiStore';
import { BASE_URL } from '../../lib/base';

/** PC 전용 안내: 폭이 좁으면 앱 대신 이 화면 (공유 페이지는 예외) */
export default function DesktopOnly() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + BASE_URL);
      setCopied(true);
      toast.success('주소를 복사했어요. PC에서 열어 주세요.');
    } catch {
      toast.info(window.location.origin + BASE_URL);
    }
  };

  return (
    <div className="desktop-only" role="alert">
      <div className="desktop-only__card">
        <Logo height={30} />
        <span className="desktop-only__icon" aria-hidden="true"><Icon name="desktop" size={22} /></span>
        <h1 className="desktop-only__title">PIXELY는 PC에서 이용해 주세요</h1>
        <p className="desktop-only__desc">
          이미지를 고르고 결과를 크게 확인하는 작업 화면이라<br />
          폭 {DESKTOP_MIN}px 이상의 화면에서 쓸 수 있어요.
        </p>
        <button type="button" className="desktop-only__btn" onClick={copy}>
          <Icon name={copied ? 'check' : 'copy'} size={14} />
          {copied ? '복사했어요' : '주소 복사하기'}
        </button>
        <p className="desktop-only__hint">노트북이라면 브라우저 창을 넓혀 주세요.</p>
      </div>
    </div>
  );
}
