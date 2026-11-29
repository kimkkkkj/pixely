import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useUiStore } from '../../store/uiStore';
import Button from '../common/Button';

/** 스튜디오 화면의 영역을 차례로 비추는 사용법 투어 (data-tour 표시가 붙은 요소) */
const STEPS = [
  { target: 'tabs', title: 'Product · Model', text: '상품 이미지와 모델 이미지를 탭으로 바꿔 가며 볼 수 있어요.' },
  { target: 'grid', title: '이미지 고르기', text: '상품 하나, 모델 하나를 눌러서 고르세요. 같은 이미지를 다시 누르면 선택이 풀려요.' },
  { target: 'upload', title: '내 사진 올리기', text: '내 상품 사진은 여기서 올려요. 배경이 투명한 PNG면 합성이 더 자연스러워요.' },
  { target: 'images', title: '① 상품 + ② 모델', text: '고른 상품은 왼쪽, 모델은 오른쪽 카드에 들어가요. X 로 빼고 다시 고를 수 있어요.' },
  { target: 'prompt', title: '③ Prompt', text: '원하는 연출을 한국어로 적어 주세요. 아래 예시를 눌러도 돼요. 비워 둬도 괜찮아요.' },
  { target: 'generate', title: 'Generate', text: '두 이미지를 고르면 눌러서 만들어요. Prompt 칸에서 Ctrl + Enter 로도 돼요.' },
  { target: 'result', title: '결과 · Download', text: '결과가 여기에 나타나요. PNG로 내려받거나 공유 링크를 만들 수 있어요.' },
];

const PAD = 8;          // 비추는 영역 여백
const GAP = 14;         // 영역과 설명 카드 사이
const CARD_W = 320;

function findTarget(name) {
  const el = document.querySelector(`[data-tour="${name}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width && r.height ? el : null;
}

/** 설명 카드를 영역 아래 → 위 → 오른쪽 → 왼쪽 순으로 화면 안에 들어가는 곳에 놓는다 */
function placeCard(rect, cardH) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = (x) => Math.min(Math.max(16, x), vw - CARD_W - 16);
  const clampY = (y) => Math.min(Math.max(16, y), vh - cardH - 16);
  if (rect.bottom + GAP + cardH < vh - 16) return { left: clampX(rect.left), top: rect.bottom + GAP };
  if (rect.top - GAP - cardH > 16) return { left: clampX(rect.left), top: rect.top - GAP - cardH };
  if (rect.right + GAP + CARD_W < vw - 16) return { left: rect.right + GAP, top: clampY(rect.top) };
  return { left: Math.max(16, rect.left - GAP - CARD_W), top: clampY(rect.top) };
}

export default function GuideTour() {
  const open = useUiStore((s) => s.tourOpen);
  const close = useUiStore((s) => s.closeTour);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [cardPos, setCardPos] = useState(null);
  const cardRef = useRef(null);

  // 이 화면에 실제로 있는 단계만 (예: 좁은 화면에서 숨은 영역 제외)
  const [steps, setSteps] = useState([]);
  // 열릴 때 비출 영역을 찾는다. 다른 페이지에서 스튜디오로 막 이동한 경우를 위해 잠시 기다린다
  useEffect(() => {
    if (!open) return undefined;
    setIndex(0);
    setSteps([]);
    let tries = 0;
    const timer = setInterval(() => {
      const found = STEPS.filter((s) => findTarget(s.target));
      tries += 1;
      if (found.length >= 3 || tries > 30) {
        clearInterval(timer);
        if (found.length) setSteps(found);
        else close();
      }
    }, 100);
    return () => clearInterval(timer);
  }, [open, close]);

  const step = steps[index];

  const measure = useCallback(() => {
    if (!step) return;
    const el = findTarget(step.target);
    if (!el) return;
    const r = el.getBoundingClientRect();
    setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2, bottom: r.bottom + PAD, right: r.right + PAD });
  }, [step]);

  // 단계가 바뀌면 그 영역을 화면 안으로 가져오고 위치를 잰다
  useLayoutEffect(() => {
    if (!open || !step) return;
    findTarget(step.target)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    measure();
  }, [open, step, measure]);

  useLayoutEffect(() => {
    if (!rect || !cardRef.current) return;
    setCardPos(placeCard(rect, cardRef.current.offsetHeight));
  }, [rect]);

  useEffect(() => {
    if (!open) return undefined;
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open, measure]);

  const next = useCallback(() => {
    if (index >= steps.length - 1) close();
    else setIndex((i) => i + 1);
  }, [index, steps.length, close]);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  // 어두운 막이 화면 전체를 덮으므로, 상단 Guide 아이콘 자리를 누르면 '다시 누름'으로 보고 닫는다
  const onOverlayClick = (e) => {
    const toggle = document.querySelector('[data-tour-toggle]');
    const r = toggle?.getBoundingClientRect();
    if (r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) close();
    else next();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, next, prev, close]);

  if (!open || !step) return null;
  const last = index === steps.length - 1;

  return createPortal(
    // 화면 아무 곳이나 누르면 다음 단계, 마지막 단계에서 누르면 끝
    <div className="tour" onClick={onOverlayClick} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">
      {rect && <div className="tour__spot" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} aria-hidden="true" />}
      <div
        ref={cardRef}
        className="tour__card"
        style={cardPos ? { top: cardPos.top, left: cardPos.left } : { visibility: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tour__head">
          <span className="tour__count num">{index + 1} / {steps.length}</span>
          <div className="tour__dots" aria-hidden="true">
            {steps.map((s, i) => <span key={s.target} className={i === index ? 'is-on' : ''} />)}
          </div>
        </div>
        <p id="tour-title" className="tour__title">{step.title}</p>
        <p id="tour-text" className="tour__text">{step.text}</p>
        <div className="tour__actions">
          <Button variant="ghost" size="sm" onClick={close}>Skip</Button>
          <div className="u-spacer" />
          {index > 0 && <Button variant="secondary" size="sm" onClick={prev}>Back</Button>}
          <Button variant="primary" size="sm" onClick={next} data-autofocus>{last ? 'Done' : 'Next'}</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
