import { Link, useNavigate } from 'react-router-dom';
import Button from '../components/common/Button';
import '../styles/pages.css';

const STEPS = [
  {
    icon: 'image',
    title: '이미지 선택',
    desc: '왼쪽 목록의 Product · Model 탭에서 이미지를 하나씩 고르세요. 고른 이미지는 오른쪽 카드의 Images 에 표시되고, 같은 이미지를 다시 누르면 선택이 해제돼요. 내 상품 사진은 목록 위 Upload 버튼으로 바로 올릴 수 있어요.',
  },
  {
    icon: 'wand',
    title: '요청사항 입력',
    desc: 'Prompt 칸에 "주근깨를 지우고 화면을 밝게"처럼 원하는 연출을 한국어로 적어 주세요. 아래 예시 문구를 누르면 바로 들어가요. 비워 두어도 됩니다.',
  },
  {
    icon: 'sparkles',
    title: '이미지 생성',
    desc: '두 이미지를 모두 고르면 Generate 버튼이 활성화돼요. Prompt 칸에서 Ctrl + Enter 를 눌러도 됩니다. 생성은 보통 몇 초 걸리고, 진행 상태는 미리보기 아래에 표시돼요.',
  },
  {
    icon: 'download',
    title: '다운로드 · 공유',
    desc: '미리보기 아래 Download 버튼을 누르면 결과 이미지가 PNG로 저장돼요. 공유 버튼은 30일 동안 유효한 공개 링크를 만들어 클립보드에 복사합니다.',
  },
];

const NOTES = [
  '공용 모델 이미지는 모두 저작권·초상권 문제가 없는 가상 인물입니다.',
  '직접 업로드하는 이미지는 사용 권한이 있는 이미지만 올려 주세요.',
  'JPG · PNG · WEBP, 10MB 이하 파일을 지원하며 긴 변 1600px로 자동 리사이즈됩니다.',
  '만든 이미지는 History 에서 다시 보거나 Studio 로 불러와 이어서 편집할 수 있어요.',
];

export default function GuidePage() {
  const navigate = useNavigate();
  return (
    <div className="page page--doc">
      <article className="doc-page">
        <header className="doc-page__head">
          <h1 className="page-title">Guide</h1>
          <p className="page-subtitle">상품 이미지 1장과 모델 이미지 1장, 요청사항 한 줄로 광고 이미지를 만드는 순서입니다.</p>
        </header>

        <ol className="guide-steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="guide-step">
              <span className="guide-step__num num" aria-hidden="true">{i + 1}</span>
              <div>
                <h3 className="guide-step__title"><span className="sr-only">{i + 1}단계. </span>{s.title}</h3>
                <p className="guide-step__desc">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>

        <section className="doc-page__section" aria-labelledby="guide-notes">
          <h2 id="guide-notes" className="doc-page__h2">Notes</h2>
          <ul className="doc-list">
            {NOTES.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </section>

        <footer className="doc-page__foot">
          <Button variant="primary" icon="grid" onClick={() => navigate('/studio')}>Open Studio</Button>
          <span className="u-muted u-small">더 궁금한 점은 <Link to="/faq">FAQ</Link>에 있습니다.</span>
        </footer>
      </article>
    </div>
  );
}
