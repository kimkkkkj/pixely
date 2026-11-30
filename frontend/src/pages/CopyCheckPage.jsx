import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { copyCheckApi } from '../api';
import Icon from '../components/common/Icon';
import '../styles/pages.css';

const MAX = 2000;
const DEBOUNCE_MS = 400;
const STORAGE_KEY = 'pixely-copy-check';
const EXAMPLE = [
  '매일 바르는 여드름 완화 크림!',
  '민감한 피부도 부작용 없이 매일 사용해요.',
  '피부 재생을 도와 최고의 보습감을 느껴 보세요.',
  '피부과 전문의가 추천한 임상 완료 제품.',
  '패키지는 재생 플라스틱으로 만들었어요.',
].join('\n');
const CHECKS = ['의약품 오인 (치료 · 재생 · 진정 · 염증 …)', '기능성 오인 (미백 · 주름 개선 · 자외선 차단)', '전문가 · 병원 추천', '안전성 단정 (부작용 없음 · 무자극)', '절대 표현 (최고 · 유일 · No.1)', '인증 필요 (천연 · 유기농 화장품)', '전후 비교 · 임상 · 체험단'];

const levelClass = (f) => (f.level === 'BANNED' ? 'is-banned' : 'is-evidence');

/**
 * 입력칸 + 같은 자리에 겹친 밑그림(표시된 단어에 색).
 * 밑그림은 검사가 끝난 글과 지금 글이 같을 때만 색을 칠한다 → 입력 중에 엉뚱한 곳이 칠해지지 않게.
 */
function HighlightEditor({ value, onChange, findings, activeIndex, onCaret, inputRef }) {
  const backdropRef = useRef(null);
  const parts = useMemo(() => {
    if (!findings) return [value];
    const out = [];
    let at = 0;
    findings.forEach((f, i) => {
      if (f.start > at) out.push(value.slice(at, f.start));
      out.push(
        <mark key={i} className={`${levelClass(f)} ${i === activeIndex ? 'is-active' : ''}`}>
          {value.slice(f.start, f.end)}
        </mark>,
      );
      at = f.end;
    });
    out.push(value.slice(at));
    return out;
  }, [value, findings, activeIndex]);

  const syncScroll = (e) => {
    if (backdropRef.current) backdropRef.current.scrollTop = e.target.scrollTop;
  };

  return (
    <div className="copy-editor">
      <div className="copy-editor__backdrop" ref={backdropRef} aria-hidden="true">
        {parts}
        {'\n'}
      </div>
      <textarea
        ref={inputRef}
        className="copy-editor__input"
        value={value}
        maxLength={MAX}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onScroll={syncScroll}
        onSelect={(e) => onCaret(e.target.selectionStart)}
        placeholder={'상세페이지 문구를 붙여 넣어 주세요.\n예) 매일 바르는 여드름 완화 크림!'}
        aria-label="검수할 문구"
      />
      <span className="copy-editor__count num">{value.length} / {MAX}</span>
    </div>
  );
}

function FindingCard({ f, active, onSelect, onReplace }) {
  return (
    <div className={`copy-card ${active ? 'is-active' : ''}`}>
      <button type="button" className="copy-card__main" onClick={onSelect} aria-pressed={active}>
        <span className="copy-card__top">
          <span className={`copy-badge ${levelClass(f)}`}>{f.levelLabel}</span>
          <span className="copy-card__cat">{f.categoryLabel}</span>
        </span>
        <span className="copy-card__word">“{f.matched}”</span>
        <span className="copy-card__why">{f.reason}</span>
        <span className="copy-card__basis">근거: {f.basis}</span>
      </button>
      <div className="copy-card__fix">
        <small>이렇게 바꿔 보세요</small>
        {f.suggestions.map((s) => (
          <button key={s} type="button" className="copy-fix" onClick={() => onReplace(s)}>{s}</button>
        ))}
        <button type="button" className="copy-fix is-remove" onClick={() => onReplace('')}>빼기</button>
      </div>
    </div>
  );
}

/** 상세페이지 문구 검수 — 로그인 없이 쓸 수 있다 */
export default function CopyCheckPage() {
  const [text, setText] = useState(() => sessionStorage.getItem(STORAGE_KEY) ?? '');
  const [result, setResult] = useState(null); // { text, findings, summary } — text: 이 결과가 검사한 글
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);
  const [active, setActive] = useState(-1);
  const inputRef = useRef(null);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, text);
  }, [text]);

  // 입력을 멈추고 0.4초 뒤 검사. 더 새로운 입력이 오면 이전 요청은 취소
  useEffect(() => {
    if (!text.trim()) {
      setResult(null);
      setError(null);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setChecking(true);
      try {
        const data = await copyCheckApi.check(text, controller.signal);
        setResult({ text, ...data });
        setError(null);
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message);
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  const fresh = result && result.text === text;   // 지금 글을 검사한 결과인지
  const findings = fresh ? result.findings : null;

  // 입력칸의 커서가 표시된 단어 안에 있으면 그 카드를 강조
  const onCaret = useCallback(
    (pos) => setActive(findings ? findings.findIndex((f) => f.start <= pos && pos <= f.end) : -1),
    [findings],
  );

  const select = (i) => {
    setActive(i);
    const f = findings[i];
    const input = inputRef.current;
    input?.focus();
    input?.setSelectionRange(f.start, f.end);
  };

  // 바꿔 쓸 표현으로 교체 (빈 문자열이면 빼고, 앞뒤 띄어쓰기가 겹치지 않게)
  const replace = (f, replacement) => {
    let before = text.slice(0, f.start);
    let after = text.slice(f.end);
    if (!replacement && before.endsWith(' ') && after.startsWith(' ')) after = after.slice(1);
    if (!replacement && !before.trim()) before = before.trimStart();
    const next = before + replacement + after;
    setText(next);
    setActive(-1);
    requestAnimationFrame(() => {
      const pos = before.length + replacement.length;
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="page page--wide page--fill">
      <div className="copy-head">
        <p className="page-eyebrow" aria-hidden="true">COPY CHECK</p>
        <h1 className="page-title">상세페이지 문구 검수</h1>
        <p className="page-subtitle">문구를 붙여 넣으면 화장품 광고에서 문제가 될 수 있는 표현을 찾아 드려요. 적는 동안 바로 검사해요.</p>
      </div>

      <div className="copy-grid">
        <section aria-label="문구">
          <div className="copy-label">
            <span>문구</span>
            <span className="copy-label__actions">
              <button type="button" className="copy-link" onClick={() => setText(EXAMPLE)}>예시 문구 넣기</button>
              <button type="button" className="copy-link" onClick={() => setText('')} disabled={!text}>지우기</button>
            </span>
          </div>
          <HighlightEditor value={text} onChange={setText} findings={findings} activeIndex={active} onCaret={onCaret} inputRef={inputRef} />
          <p className="copy-note">
            <Icon name="info" size={14} />
            법률 자문이 아닌 참고용 검수예요. 화장품법과 식약처 「화장품 표시·광고 관리 지침」을 바탕으로 만들었지만 모든 경우를 다루지는 않아요.
          </p>
        </section>

        <section className="copy-result" aria-label="검수 결과" aria-live="polite" aria-busy={checking || undefined}>
          {!text.trim() ? (
            <div className="copy-intro">
              <p className="copy-intro__title">이런 표현을 찾아요</p>
              <ul>{CHECKS.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          ) : error && !fresh ? (
            <div className="copy-state is-error"><Icon name="alert" size={18} />{error}</div>
          ) : !fresh ? (
            <div className="copy-state"><span className="canvas__dots" aria-hidden="true" />검사하는 중</div>
          ) : findings.length === 0 ? (
            <div className="copy-state is-clean">
              <Icon name="checkCircle" size={22} />
              <b>문제 될 만한 표현을 찾지 못했어요</b>
              <span>그래도 효능을 단정하는 표현은 한 번 더 확인해 주세요.</span>
            </div>
          ) : (
            <>
              <div className="copy-summary">
                {result.summary.banned > 0 && <span className="copy-chip is-banned">금지 <b className="num">{result.summary.banned}</b></span>}
                {result.summary.needsEvidence > 0 && <span className="copy-chip is-evidence">입증 필요 <b className="num">{result.summary.needsEvidence}</b></span>}
              </div>
              <div className="copy-list">
                {findings.map((f, i) => (
                  <FindingCard key={`${f.ruleId}-${f.start}`} f={f} active={i === active} onSelect={() => select(i)} onReplace={(s) => replace(f, s)} />
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
