import { useEffect, useState } from 'react';
import { useUiStore } from '../../store/uiStore';
import Icon from '../common/Icon';

const FAQS = [
  { q: '어떻게 만드나요?', a: '왼쪽 목록에서 상품을 고르고, 오른쪽에서 만들 컷을 고른 뒤 [광고 컷 만들기]를 누르면 돼요. 고른 컷을 한 번에 세트로 만들어요. 요청사항은 비워 둬도 기본 연출로 만들고, 요청사항 칸에서 Ctrl + Enter를 눌러도 돼요.' },
  { q: '컷은 어떤 종류가 있나요?', a: '썸네일(1000×1000, 상품 단독), 연출컷(900×1200, 모델이 상품을 든 컷), 텍스처(1000×1000, 제형 클로즈업), 사용법(900×1200, 모델이 사용하는 장면)이 있어요. 연출컷과 사용법에만 모델이 필요해요.' },
  { q: '고른 사진을 바꾸거나 빼고 싶어요', a: '오른쪽 상품 · 모델 줄의 [변경]을 누르면 왼쪽 목록이 열려요. 다른 사진을 누르면 바뀌고, 고른 사진을 한 번 더 누르면 선택이 빠져요.' },
  { q: '만든 이미지는 어떻게 저장하고 공유하나요?', a: '결과 아래 [zip 다운로드]를 누르면 완성된 컷이 zip 하나로 저장돼요(thumbnail.png 등). 컷에 마우스를 올려 링크 버튼을 누르면 그 컷의 공유 링크가 복사되고, 만든 날부터 30일 동안 로그인 없이 볼 수 있어요.' },
  { q: '일부 컷만 실패했어요', a: '[실패한 컷 다시 만들기]를 누르면 실패한 컷만 다시 만들어요. 완성된 컷은 그대로 두고요. 같은 컷은 3번까지 시도할 수 있어요.' },
  { q: '만든 이미지는 어디에 보관되나요?', a: '상단 [내 기록]의 [세트] 탭에 자동으로 보관돼요. 세트를 열어 zip으로 받거나 [스튜디오에서 열기]로 같은 조건으로 다시 만들 수 있어요. 세트 기능 전에 만든 이미지는 [한 장] 탭에 있어요.' },
  { q: '상세페이지 문구도 검사할 수 있나요?', a: '상단 [문구 검수]에 문구를 붙여 넣으면 화장품 광고에서 문제가 될 수 있는 표현(의약품 오인, 기능성 오인, 의사 추천, 부작용 없음 등)을 찾아 이유 · 근거 · 바꿔 쓸 표현을 보여 줘요. 로그인 없이 쓸 수 있고, 법률 자문이 아닌 참고용이에요.' },
  { q: '어떤 사진을 올릴 수 있나요?', a: 'JPG · PNG · WEBP, 10MB 이하예요. 긴 변이 1600px보다 크면 자동으로 줄여서 저장해요. 배경이 투명한 PNG 상품 사진을 쓰면 더 자연스럽게 합성돼요.' },
  { q: '공용 모델은 실제 사람인가요?', a: '아니요. 저작권 · 초상권 걱정 없는 가상 모델이에요. 직접 올리는 사진은 사용 권한이 있는 것만 올려 주세요.' },
  { q: '몇 장까지 만들 수 있나요?', a: '서버 안정을 위해 계정당 1분에 5장까지 만들 수 있어요. 4컷 세트는 4장으로 세요. 남은 장수보다 많이 고르면 세트 전체가 만들어지지 않으니, 잠시 기다렸다가 다시 시도해 주세요.' },
  { q: '정말 AI가 합성하나요?', a: '네. 실제 서비스에서는 OpenAI 이미지 편집 모델이나 자체 ComfyUI로 두 사진을 합성해요. 데모 환경에서는 AI 없이 상품을 모델 위에 배치하고 요청사항에 맞춰 색감을 맞추는 간이 합성기로 동작해요.' },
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
          <h2 id="faq-panel-title" className="faq-panel__title">자주 묻는 질문</h2>
          <p className="faq-panel__sub">궁금한 질문을 눌러 보세요</p>
        </div>
        <button type="button" className="faq-panel__close" aria-label="자주 묻는 질문 닫기" onClick={close}>
          <Icon name="x" size={14} />
        </button>
      </header>
      <div className="faq-panel__list">
        {FAQS.map((f, i) => {
          const isOpen = openIndex === i;
          return (
            <div key={f.q} className={`faq-item ${isOpen ? 'is-open' : ''}`}>
              <button type="button" className="faq-item__q" aria-expanded={isOpen} onClick={() => setOpenIndex(isOpen ? -1 : i)}>
                <span className="faq-item__mark" aria-hidden="true">Q</span>
                <span className="faq-item__text">{f.q}</span>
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
