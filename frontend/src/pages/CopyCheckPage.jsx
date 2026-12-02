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
const GROUPS = [
  { level: 'BANNED', title: '고쳐야 해요', sub: '화장품 광고에 쓸 수 없는 표현이에요' },
  { level: 'NEEDS_EVIDENCE', title: '근거 자료가 있으면 쓸 수 있어요', sub: '시험 결과 · 인증 · 기능성 심사가 있어야 해요' },
];
const tone = (level) => (level === 'BANNED' ? 'is-banned' : 'is-evidence');

/**
 * 입력칸 + 같은 자리에 겹친 밑그림(걸린 단어에 밑줄).
 * 밑그림은 검사가 끝난 글과 지금 글이 같을 때만 칠한다 → 입력 중에 엉뚱한 곳이 칠해지지 않게.
 */
function HighlightEditor({ value, onChange, findings, openKey, onCaret, inputRef }) {
  const backdropRef = useRef(null);
  const parts = useMemo(() => {
    if (!findings) return [value];
    const out = [];
    let at = 0;
    findings.forEach((f) => {
      if (f.start > at) out.push(value.slice(at, f.start));
      out.push(
        <mark key={f.key} className={`${tone(f.level)} ${f.key === openKey ? 'is-open' : ''}`}>
          {value.slice(f.start, f.end)}
        </mark>,
      );
      at = f.end;
    });
    out.push(value.slice(at));
    return out;
  }, [value, findings, openKey]);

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
        onScroll={(e) => {
          if (backdropRef.current) backdropRef.current.scrollTop = e.target.scrollTop;
        }}
        onSelect={(e) => onCaret(e.target.selectionStart)}
        placeholder={`예) ${EXAMPLE}`}
        aria-label="검수할 문구"
      />
    </div>
  );
}

/**
 * 걸린 표현 하나: 왼쪽 색 아이콘 + 표현 · 종류 태그 · 이유, 아래에 바꿀 말 버튼.
 * 카드 상자 없이 줄로 나열하고, 누르면 고른 줄만 연한 바탕이 되며 입력칸에서 같은 단어가 선택된다.
 */
function FindingItem({ f, active, onSelect, onReplace }) {
  return (
    <li className={`copy-item ${tone(f.level)} ${active ? 'is-active' : ''}`}>
      <span className="copy-item__icon" aria-hidden="true">
        <Icon name={f.level === 'BANNED' ? 'alert' : 'help'} size={18} strokeWidth={2} />
      </span>
      <div className="copy-item__body">
        <button type="button" className="copy-item__main" onClick={onSelect} aria-pressed={active}>
          <span className="copy-item__head">
            <b className="copy-item__word">{f.matched}</b>
            <span className="copy-item__tag">{f.categoryLabel}</span>
          </span>
          <span className="copy-item__why">{f.reason}</span>
        </button>
        <div className="copy-item__fix">
          {f.suggestions.map((s) => (
            <button key={s} type="button" className="copy-item__link" onClick={() => onReplace(s)} aria-label={`${f.matched} 대신 ${s}`}>
              {s}
            </button>
          ))}
          <button type="button" className="copy-item__link is-plain" onClick={() => onReplace('')}><Icon name="minus" size={14} />빼기</button>
        </div>
        <p className="copy-item__basis">{f.basis}</p>
      </div>
    </li>
  );
}

/** 검수 규칙 종류 (백엔드 CopyRule.Category · copy-rules.yml 과 같게). level: 그 종류에서 주로 쓰는 등급 */
const RULE_KINDS = [
  { label: '의약품 오인', example: '여드름 치료 · 염증 완화', level: 'BANNED' },
  { label: '전문가 · 병원 추천', example: '피부과 전문의 추천', level: 'BANNED' },
  { label: '기능성 오인', example: '미백 · 주름 개선', level: 'NEEDS_EVIDENCE' },
  { label: '안전성 단정', example: '부작용 없음 · 무자극', level: 'NEEDS_EVIDENCE' },
  { label: '절대 표현', example: '최고 · 100% · 완벽', level: 'NEEDS_EVIDENCE' },
  { label: '인증 필요', example: '임상 완료 · 특허', level: 'NEEDS_EVIDENCE' },
  { label: '소비자 오인', example: '천연 · 무첨가', level: 'NEEDS_EVIDENCE' },
];

/** 문구를 넣기 전 결과 칸: 어떤 표현을 찾는지 미리 보여 준다 */
function RuleGuide() {
  return (
    <div className="copy-guide">
      <p className="copy-guide__title">이런 표현을 찾아요</p>
      <ul className="copy-guide__grid">
        {RULE_KINDS.map((k) => (
          <li key={k.label} className={`copy-guide__item ${tone(k.level)}`}>
            <span className="copy-guide__dot" aria-hidden="true" />
            <span className="copy-guide__text">
              <b>{k.label}</b>
              <span>{k.example}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="copy-guide__legend">
        <span className="is-banned"><i aria-hidden="true" />고쳐야 해요</span>
        <span className="is-evidence"><i aria-hidden="true" />근거가 있으면 쓸 수 있어요</span>
      </p>
    </div>
  );
}

/** 결과 맨 위 한 문장 요약 — 숫자 상자 대신 말로 */
function Summary({ text, error, fresh, banned, evidence }) {
  if (!text.trim()) {
    return <p className="copy-summary is-muted">문구를 넣으면<br />바로 검수해 드려요</p>;
  }
  if (error && !fresh) return <p className="copy-summary is-error">{error}</p>;
  if (!fresh) {
    return <p className="copy-summary is-muted">확인하고 있어요<span className="canvas__dots" aria-hidden="true" /></p>;
  }
  if (banned + evidence === 0) {
    return (
      <div className="copy-summary-wrap">
        <p className="copy-summary"><span className="copy-summary__ok"><Icon name="check" size={18} strokeWidth={2.5} /></span>문제 될 표현을 찾지 못했어요</p>
        <p className="copy-summary__sub">그래도 효능을 단정하는 표현은 한 번 더 확인해 주세요.</p>
      </div>
    );
  }
  return (
    <div className="copy-summary-wrap">
      <p className="copy-summary">
        {banned > 0 && <>고쳐야 할 표현 <em className="is-banned num">{banned}개</em></>}
        {banned > 0 && evidence > 0 && <>,<br /></>}
        {evidence > 0 && <>확인이 필요한 표현 <em className="is-evidence num">{evidence}개</em></>}
        가 있어요
      </p>
      <p className="copy-summary__sub">표현을 누르면 왼쪽 문구에서 위치를 보여 드려요.</p>
    </div>
  );
}

/** 상세페이지 문구 검수 — 로그인 없이 쓸 수 있다 */
export default function CopyCheckPage() {
  const [text, setText] = useState(() => sessionStorage.getItem(STORAGE_KEY) ?? '');
  const [result, setResult] = useState(null); // { text, findings, summary } — text: 이 결과가 검사한 글
  const [error, setError] = useState(null);
  const [openKey, setOpenKey] = useState(null);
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
      try {
        const data = await copyCheckApi.check(text, controller.signal);
        setResult({ text, ...data, findings: data.findings.map((f) => ({ ...f, key: `${f.ruleId}-${f.start}` })) });
        setError(null);
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  const fresh = result && result.text === text;   // 지금 글을 검사한 결과인지
  const findings = fresh ? result.findings : null;

  // 입력칸의 커서가 걸린 단어 안에 있으면 그 줄을 펼친다
  const onCaret = useCallback(
    (pos) => {
      const hit = findings?.find((f) => f.start <= pos && pos <= f.end);
      if (hit) setOpenKey(hit.key);
    },
    [findings],
  );

  const toggle = (f) => {
    const next = openKey === f.key ? null : f.key;
    setOpenKey(next);
    if (next) inputRef.current?.setSelectionRange(f.start, f.end);
  };

  // 바꿔 쓸 표현으로 교체 (빈 문자열이면 빼고, 앞뒤 띄어쓰기가 겹치지 않게)
  const replace = (f, replacement) => {
    let before = text.slice(0, f.start);
    let after = text.slice(f.end);
    if (!replacement && before.endsWith(' ') && after.startsWith(' ')) after = after.slice(1);
    if (!replacement && !before.trim()) before = before.trimStart();
    setText(before + replacement + after);
    setOpenKey(null);
    requestAnimationFrame(() => {
      const pos = before.length + replacement.length;
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(pos, pos);
    });
  };

  const banned = result?.summary.banned ?? 0;
  const evidence = result?.summary.needsEvidence ?? 0;

  return (
    <div className="page page--wide">
      <div className="copy-top">
        <h1 className="copy-top__title">광고 문구 검수</h1>
        <p className="copy-top__sub">상세페이지 문구를 붙여 넣으면 화장품 광고에서 문제가 될 수 있는 표현을 찾아 드려요.</p>
        <ul className="copy-top__meta" aria-label="검수 정보">
          <li>로그인 없이 바로</li>
          <li>규칙 18개</li>
          <li>화장품법 · 식약처 지침 기준</li>
        </ul>
      </div>

      <div className="copy-split">
        <section className="copy-col" aria-label="문구">
          <div className="copy-col__head">
            <p className="copy-col__title">문구</p>
            <button type="button" className="copy-tool" onClick={() => setText('')} disabled={!text}>지우기</button>
          </div>
          <div className="copy-editor-wrap">
            <HighlightEditor value={text} onChange={setText} findings={findings} openKey={openKey} onCaret={onCaret} inputRef={inputRef} />
            <span className="copy-count num">{text.length.toLocaleString('ko-KR')} / {MAX.toLocaleString('ko-KR')}</span>
          </div>
          <p className="copy-note">
            법률 자문이 아닌 참고용 검수예요. 화장품법과 식약처 「화장품 표시·광고 관리 지침」을 바탕으로 만들었지만 모든 경우를 다루지는 않아요.
          </p>
        </section>

        <section className="copy-col" aria-label="검수 결과" aria-live="polite">
          <div className="copy-col__head"><p className="copy-col__title">검수 결과</p></div>
          <Summary text={text} error={error} fresh={fresh} banned={banned} evidence={evidence} />
          {!text.trim() && <RuleGuide />}

          {findings?.length > 0 &&
            GROUPS.map((g) => {
              const rows = findings.filter((f) => f.level === g.level);
              if (!rows.length) return null;
              return (
                <div key={g.level} className={`copy-section ${tone(g.level)}`}>
                  <p className="copy-section__title">{g.title}<em className="num">{rows.length}</em></p>
                  <p className="copy-section__sub">{g.sub}</p>
                  <ul className="copy-items">
                    {rows.map((f) => (
                      <FindingItem key={f.key} f={f} active={openKey === f.key} onSelect={() => toggle(f)} onReplace={(s) => replace(f, s)} />
                    ))}
                  </ul>
                </div>
              );
            })}
        </section>
      </div>
    </div>
  );
}
