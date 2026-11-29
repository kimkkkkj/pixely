import { useEffect, useState } from 'react';
import { useUiStore } from '../../store/uiStore';
import Button from '../common/Button';
import Icon from '../common/Icon';

const FAQS = [
  { q: '정말 AI가 이미지를 합성하나요?', a: '네. 운영 환경에서는 OpenAI 이미지 편집 모델 또는 자체 ComfyUI 워크플로우로 두 이미지를 합성해요. 개발·데모 환경에서는 키 없이 동작하는 mock 합성기가 모델 위에 상품을 배치하고 요청사항에 맞춰 톤을 보정합니다.' },
  { q: '공용 모델은 실제 사람인가요?', a: '아니요. 공용 모델은 저작권·초상권 문제가 없는 가상 모델이에요. 직접 올리는 이미지는 사용 권한이 있는 것만 올려 주세요.' },
  { q: '어떤 파일을 올릴 수 있나요?', a: 'JPG · PNG · WEBP, 10MB 이하예요. 긴 변 1600px 기준으로 자동으로 줄여서 저장해요. 배경이 투명한 PNG 상품 이미지를 쓰면 합성이 더 자연스러워요.' },
  { q: '만든 이미지는 어디에 저장되나요?', a: 'History 에 자동으로 보관돼요. 언제든 다시 보거나 Studio 로 불러와 같은 조합으로 다시 만들 수 있어요.' },
  { q: '몇 번까지 만들 수 있나요?', a: '서버 안정성을 위해 계정당 1분에 5회까지 만들 수 있어요.' },
  { q: '공유 링크는 얼마 동안 유효한가요?', a: '만든 날부터 30일 동안 로그인 없이 볼 수 있어요.' },
];

/** 상단 FAQ 아이콘으로 여닫는 패널 (같은 아이콘을 다시 누르면 닫힘) */
export default function FaqPanel() {
  const open = useUiStore((s) => s.faqOpen);
  const close = useUiStore((s) => s.closeFaq);
  const [openIndex, setOpenIndex] = useState(0);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && close();
    // 패널 · FAQ 아이콘 바깥을 누르면 닫는다 (아이콘은 자체 토글)
    const onDown = (e) => {
      if (!e.target.closest('.faq-panel, [data-faq-toggle]')) close();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open, close]);

  if (!open) return null;
  return (
    <section className="faq-panel" role="dialog" aria-labelledby="faq-panel-title">
      <header className="faq-panel__head">
        <div>
          <h2 id="faq-panel-title" className="faq-panel__title">FAQ</h2>
          <p className="faq-panel__sub">자주 묻는 질문</p>
        </div>
        <Button variant="ghost" size="sm" iconOnly icon="x" aria-label="FAQ 닫기" onClick={close} />
      </header>
      <div className="faq-panel__list">
        {FAQS.map((f, i) => {
          const isOpen = openIndex === i;
          return (
            <div key={f.q} className={`faq-item ${isOpen ? 'is-open' : ''}`}>
              <button type="button" className="faq-item__q" aria-expanded={isOpen} onClick={() => setOpenIndex(isOpen ? -1 : i)}>
                <span>{f.q}</span>
                <Icon name="chevronDown" size={12} className="faq-item__chev" />
              </button>
              {isOpen && <p className="faq-item__a">{f.a}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
