import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useUiStore } from '../../store/uiStore';

/** 스튜디오 화면의 영역을 차례로 비추는 사용법 투어 (data-tour 표시가 붙은 요소) */
const STEPS = [
  { target: 'assets', title: '상품 · 모델 고르기', text: '왼쪽 목록에서 상품 하나를 골라 주세요. 연출컷 · 사용법 컷을 만들려면 모델도 하나 골라요. 위쪽 탭으로 오가고, 내 상품 사진도 올릴 수 있어요.' },
  { target: 'create', title: '만들 컷 고르고 만들기', text: '썸네일 · 연출컷 · 텍스처 · 사용법 중 필요한 컷을 고르고 [광고 컷 만들기]를 눌러 주세요. 고른 컷을 한 번에 만들어요. 요청사항은 비워 둬도 돼요.' },
  { target: 'result', title: '결과 내려받기', text: '컷이 완성되는 대로 여기에 보여요. 완성된 컷은 zip 하나로 내려받고, 실패한 컷만 골라 다시 만들 수 있어요.' },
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

/** 설명 카드를 영역 아래 → 위 → 오른쪽 → 왼쪽 순으로 화면 안에 들어가는 곳에 놓는다.
 *  side: 카드가 영역의 어느 쪽에 있는지, arrow: 화살표가 영역 가운데를 가리키도록 카드 안에서의 위치 */
function placeCard(rect, cardH) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = (x) => Math.min(Math.max(16, x), vw - CARD_W - 16);
  const clampY = (y) => Math.min(Math.max(16, y), vh - cardH - 16);
  const arrowX = (left) => Math.min(Math.max(rect.left + rect.width / 2 - left, 28), CARD_W - 28);
  const arrowY = (top) => Math.min(Math.max(rect.top + rect.height / 2 - top, 28), cardH - 28);
  if (rect.bottom + GAP + cardH < vh - 16) {
    const left = clampX(rect.left);
    return { left, top: rect.bottom + GAP, side: 'below', arrow: arrowX(left) };
  }
  if (rect.top - GAP - cardH > 16) {
    const left = clampX(rect.left);
    return { left, top: rect.top - GAP - cardH, side: 'above', arrow: arrowX(left) };
  }
  if (rect.right + GAP + CARD_W < vw - 16) {
    const top = clampY(rect.top);
    return { left: rect.right + GAP, top, side: 'right', arrow: arrowY(top) };
  }
  const top = clampY(rect.top);
  return { left: Math.max(16, rect.left - GAP - CARD_W), top, side: 'left', arrow: arrowY(top) };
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
        {cardPos && (
          <span
            className={`tour__arrow is-${cardPos.side}`}
            style={cardPos.side === 'below' || cardPos.side === 'above' ? { left: cardPos.arrow } : { top: cardPos.arrow }}
            aria-hidden="true"
          />
        )}
        <div className="tour__head">
          <span className="tour__count num">{index + 1} / {steps.length}</span>
          {!last && <button type="button" className="tour__skip" onClick={close}>건너뛰기</button>}
        </div>
        <p id="tour-title" className="tour__title">{step.title}</p>
        <p id="tour-text" className="tour__text">{step.text}</p>
        <div className={`tour__actions ${index > 0 ? 'is-two' : ''}`}>
          {index > 0 && <button type="button" className="tour__btn" onClick={prev}>이전</button>}
          <button type="button" className="tour__btn is-primary" onClick={next} data-autofocus>{last ? '완료' : '다음'}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
