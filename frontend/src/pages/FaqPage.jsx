import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/common/Icon';
import '../styles/pages.css';

const FAQS = [
  { q: '정말 AI가 이미지를 합성하나요?', a: '네. 운영 환경에서는 OpenAI 이미지 편집 모델 또는 자체 ComfyUI 워크플로우(FastAPI 서버)로 두 이미지를 합성합니다. 개발/데모 환경에서는 키 없이 동작하는 mock 합성기가 모델 위에 상품을 배치하고 요청사항에 맞춰 톤을 보정합니다.' },
  { q: '공용 모델 이미지는 실제 연예인인가요?', a: '아니요. 공용 모델은 저작권·초상권 문제가 없는 가상 모델입니다. 직접 업로드하는 이미지는 반드시 사용 권한이 있는 이미지만 올려 주세요.' },
  { q: '어떤 파일을 업로드할 수 있나요?', a: 'JPG, PNG, WEBP 형식, 10MB 이하 이미지를 올릴 수 있어요. 서버에서 긴 변 1600px 기준으로 자동 리사이즈합니다. 배경이 투명한 PNG 상품 이미지를 쓰면 더 자연스러워요.' },
  { q: '만든 이미지는 어디에 저장되나요?', a: '생성한 이미지는 History 에 자동으로 보관돼요. 언제든 다시 보거나 Studio 로 불러와 같은 조합으로 다시 생성할 수 있습니다.' },
  { q: '하루에 몇 번 생성할 수 있나요?', a: '서버 안정성을 위해 계정당 1분에 5회까지 생성할 수 있어요. 제한은 환경변수로 조정할 수 있습니다.' },
  { q: '공유 링크는 얼마 동안 유효한가요?', a: '공유 링크는 만든 날부터 30일 동안 로그인 없이 열람할 수 있어요.' },
];

function FaqItem({ item, index, open, onToggle }) {
  const id = `faq-${index}`;
  return (
    <div className={`acc ${open ? 'is-open' : ''}`}>
      <h3 className="acc__head">
        <button type="button" className="acc__btn" aria-expanded={open} aria-controls={id} id={`${id}-q`} onClick={onToggle}>
          <span>{item.q}</span>
          <span className="acc__chev" aria-hidden="true"><Icon name="chevronDown" size={16} /></span>
        </button>
      </h3>
      <div id={id} className="acc__panel" role="region" aria-labelledby={`${id}-q`} hidden={!open}>
        <p>{item.a}</p>
      </div>
    </div>
  );
}

export default function FaqPage() {
  const [openIndex, setOpenIndex] = useState(0);
  return (
    <div className="page page--doc">
      <article className="doc-page">
        <header className="doc-page__head">
          <h1 className="page-title">FAQ</h1>
          <p className="page-subtitle">기본 사용 순서는 <Link to="/guide">Guide</Link>를 참고하세요.</p>
        </header>
        <div className="acc-list">
          {FAQS.map((f, i) => (
            <FaqItem key={f.q} item={f} index={i} open={openIndex === i} onToggle={() => setOpenIndex((v) => (v === i ? -1 : i))} />
          ))}
        </div>
      </article>
    </div>
  );
}
