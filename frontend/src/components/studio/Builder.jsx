import { useEffect, useId, useState } from 'react';
import { libraryApi } from '../../api';
import { IMAGE_TYPES, useStudioStore } from '../../store/studioStore';
import { confirmDialog } from '../../store/uiStore';
import { STATUS_LABEL } from '../../lib/format';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { ErrorState, Loader, StatusBadge, Tooltip } from '../common/Display';

const MAX_PROMPT = 1000;
const TYPE_ICON = { [IMAGE_TYPES.PRODUCT]: 'box', [IMAGE_TYPES.MODEL]: 'user' };
const TYPE_KO = { [IMAGE_TYPES.PRODUCT]: '상품', [IMAGE_TYPES.MODEL]: '모델' };

/** 선택 카드: 정사각 이미지 + 이름. 비었으면 아이콘이 있는 빈 카드 — 크기는 항상 같다 */
function Slot({ type, image, onEmptyClick }) {
  const clearSlot = useStudioStore((s) => s.clearSlot);
  const ko = TYPE_KO[type];

  if (!image) {
    return (
      <button type="button" className="slot slot--empty" onClick={() => onEmptyClick(type)} aria-label={`${ko} 이미지 선택하러 가기`}>
        <span className="slot__media">
          <span className="slot__icon" aria-hidden="true"><Icon name={TYPE_ICON[type]} size={18} /></span>
          <span className="slot__pick">{ko} 고르기</span>
        </span>
        <span className="slot__cap">
          <span className="slot__label">{ko}</span>
          <span className="slot__name">왼쪽 목록에서 선택</span>
        </span>
      </button>
    );
  }

  const remove = async () => {
    const ok = await confirmDialog({
      title: '선택을 해제할까요?',
      message: `선택한 ${ko} 이미지 "${image.title}"가 빠집니다.`,
      confirmText: '빼기',
    });
    if (ok) clearSlot(type);
  };

  return (
    <div className="slot">
      <span className={`slot__media ${type === IMAGE_TYPES.PRODUCT ? 'slot__media--product product-shot' : ''}`}>
        <img src={image.imageUrl} alt="" />
      </span>
      <button type="button" className="slot__remove" onClick={remove} aria-label={`${ko} 이미지 ${image.title} 선택 해제`}>
        <Icon name="x" size={13} />
      </button>
      <span className="slot__cap">
        <span className="slot__label">{ko}</span>
        <span className="slot__name u-truncate" title={image.title}>{image.title}</span>
      </span>
    </div>
  );
}

/** 빈 미리보기에 보여 줄 예시 사진 (공용 샘플 상품 · 모델 하나씩, 한 번만 불러옴) */
let sampleCache = null;
function useSamplePair() {
  const [pair, setPair] = useState(sampleCache);
  useEffect(() => {
    if (sampleCache) return undefined;
    let cancelled = false;
    Promise.all([libraryApi.list({ type: 'PRODUCT', size: 8 }), libraryApi.list({ type: 'MODEL', size: 8 })])
      .then(([p, m]) => {
        const pick = (list) => list.content.filter((x) => x.sample)[0] || list.content[0] || null;
        sampleCache = { product: pick(p), model: pick(m) };
        if (!cancelled) setPair(sampleCache);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return pair;
}

/** 제미나이식 반짝이 (네 갈래 별, 무지개 그라데이션) */
function SparkMark({ size = 20 }) {
  return (
    <svg className="spark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="spark-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="spark__c1" />
          <stop offset="0.5" className="spark__c2" />
          <stop offset="1" className="spark__c3" />
        </linearGradient>
      </defs>
      <path d="M12 1.5c.6 5.6 4.9 9.9 10.5 10.5-5.6.6-9.9 4.9-10.5 10.5C11.4 16.9 7.1 12.6 1.5 12 7.1 11.4 11.4 7.1 12 1.5Z" />
      <path className="spark__mini" d="M19.5 2.2c.2 1.5 1.3 2.6 2.8 2.8-1.5.2-2.6 1.3-2.8 2.8-.2-1.5-1.3-2.6-2.8-2.8 1.5-.2 2.6-1.3 2.8-2.8Z" />
    </svg>
  );
}

function Preview({ generation, onRetry, product, model }) {
  const sample = useSamplePair();
  const status = generation?.status;
  if (status === 'PENDING' || status === 'PROCESSING') {
    return (
      <div className="preview preview--busy" aria-busy="true">
        <Loader text="생성 중…" sub={status === 'PENDING' ? '요청을 접수했어요' : '두 이미지를 합성하고 있어요'} />
      </div>
    );
  }
  if (status === 'FAILED') {
    return (
      <div className="preview">
        <ErrorState compact title="만들지 못했어요" description={generation.errorMessage || '잠시 후 다시 시도해 주세요.'} onRetry={onRetry} />
      </div>
    );
  }
  if (status === 'DONE' && generation.resultUrl) {
    return (
      <div className="preview preview--done">
        <img className="preview__img" src={generation.resultUrl} alt="생성된 광고 이미지" />
      </div>
    );
  }
  // 결과가 없을 때: 고른 상품 · 모델 카드 두 장과 진행 단계 (빈 흰 상자 대신)
  const ready = !!product && !!model;
  const steps = [
    { label: '상품 고르기', done: !!product },
    { label: '모델 고르기', done: !!model },
    { label: '생성하기', done: false },
  ];
  const current = steps.findIndex((s) => !s.done);
  return (
    <div className="preview preview--empty">
      <div className="stage">
        <div className="stage__pair" aria-hidden="true">
          {/* 고르기 전에는 예시 사진(흐리게 + '예시'), 고르면 실제 사진으로 바뀐다 */}
          {[
            { key: 'product', chosen: product, example: sample?.product, cls: 'stage__card--product product-shot' },
            { key: 'model', chosen: model, example: sample?.model, cls: 'stage__card--model' },
          ].map(({ key, chosen, example, cls }) => {
            const img = chosen || example;
            return (
              <span key={key} className={`stage__card ${cls} ${chosen ? 'is-filled' : 'is-example'}`}>
                {img && <img src={img.imageUrl} alt="" />}
                {!chosen && <span className="stage__tag">예시</span>}
              </span>
            );
          })}
          <span className="stage__spark"><SparkMark size={22} /></span>
        </div>
        <p className="stage__title">{ready ? '준비됐어요' : '여기에 광고 컷이 나타나요'}</p>
        <p className="stage__desc">{ready ? '오른쪽 아래 생성하기를 눌러 주세요' : '왼쪽에서 상품과 모델을 하나씩 골라 주세요'}</p>
        <ol className="stage__steps">
          {steps.map((s, i) => (
            <li key={s.label} className={s.done ? 'is-done' : i === current ? 'is-now' : ''}>
              <span className="stage__dot" aria-hidden="true">{s.done ? <Icon name="check" size={9} /> : i + 1}</span>
              {s.label}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** 오른쪽: 만들기 카드 (미리보기 · 선택한 이미지 · 요청사항 · 생성) */
export default function Builder({ generation, onEmptyClick, onGenerate, generating, onRetry, actions }) {
  const id = useId();
  const product = useStudioStore((s) => s.product);
  const model = useStudioStore((s) => s.model);
  const prompt = useStudioStore((s) => s.prompt);
  const setPrompt = useStudioStore((s) => s.setPrompt);

  const ready = !!product && !!model;
  const done = generation?.status === 'DONE' && !!generation.resultUrl;
  const reason = ready ? null : !product && !model ? '상품과 모델을 하나씩 선택해 주세요' : !product ? '상품 이미지를 선택해 주세요' : '모델 이미지를 선택해 주세요';

  return (
    <aside className="builder" aria-labelledby="builder-title" id="studio-builder">
      {/* 미리보기 + 결과 버튼은 고정 (아래 입력 영역만 스크롤) */}
      <div className="builder__top" data-tour="result">
        <Preview generation={generation} onRetry={onRetry} product={product} model={model} />

        <div className="builder__result-bar">
          {generation?.status ? (
            <StatusBadge status={generation.status} pill>{STATUS_LABEL[generation.status]}</StatusBadge>
          ) : (
            <StatusBadge status="idle" pill>대기</StatusBadge>
          )}
          <div className="u-row">
            <Tooltip text="원본 새 탭에서 보기">
              <Button variant="secondary" iconOnly icon="external" aria-label="원본 새 탭에서 보기" disabled={!done} onClick={() => window.open(generation.resultUrl, '_blank', 'noopener')} />
            </Tooltip>
            <Tooltip text={done ? '공유 링크 복사' : '이미지를 생성하면 공유할 수 있어요'}>
              <Button variant="secondary" iconOnly icon="share" aria-label="공유하기" disabled={!done} loading={actions.sharing} onClick={actions.onShare} />
            </Tooltip>
            <Tooltip text={done ? null : '이미지를 생성하면 다운로드할 수 있어요'}>
              <Button variant="dark" icon="download" aria-label="다운로드" disabled={!done} loading={actions.downloading} onClick={actions.onDownload}>다운로드</Button>
            </Tooltip>
          </div>
        </div>
      </div>

      <div className="builder__scroll">
        <h2 id="builder-title" className="sr-only">광고 이미지 만들기</h2>

        {/* 상품 · 모델 */}
        <div className="builder__section builder__section--first">
          <div className="slots" data-tour="images" role="group" aria-label="선택한 이미지">
            <Slot type={IMAGE_TYPES.PRODUCT} image={product} onEmptyClick={onEmptyClick} />
            <Slot type={IMAGE_TYPES.MODEL} image={model} onEmptyClick={onEmptyClick} />
          </div>
        </div>

        <div className="builder__section" data-tour="prompt">
          <div className="composer">
            <div className="composer__head">
              <label className="composer__title" htmlFor={`${id}-prompt`}>요청사항</label>
              <span className="composer__sub">어떤 광고 컷을 원하세요?</span>
            </div>
            <textarea
              id={`${id}-prompt`}
              className="prompt__input composer__input"
              value={prompt}
              maxLength={MAX_PROMPT}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && ready && !generating) {
                  e.preventDefault();
                  onGenerate();
                }
              }}
              placeholder="분위기, 배경, 모델의 동작을 자유롭게 적어 주세요. 비워 두면 기본 연출로 만들어요."
              aria-describedby={`${id}-count`}
            />
            <div className="composer__bar">
              <span id={`${id}-count`} className="composer__count num" aria-label={`${prompt.length}자 / 최대 ${MAX_PROMPT}자`}>
                <b>{prompt.length}</b> / {MAX_PROMPT}
              </span>
              <button type="button" className="composer__clear" onClick={() => setPrompt('')} disabled={!prompt} aria-label="요청사항 지우기">
                <Icon name="eraser" size={12} />지우기
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="builder__foot" data-tour="generate">
        {/* 버튼 뒤로 번지는 무지개 빛 (버튼 밖의 별도 층이라 버튼 속은 검정 그대로) */}
        {(ready || generating) && <span className={`gen-glow ${generating ? 'is-busy' : ''}`} aria-hidden="true" />}
        <Tooltip text={generating ? null : reason} block>
          <Button
            variant="primary"
            size="lg"
            block
            className={`builder__generate ${ready ? 'is-ready' : ''} ${generating ? 'is-busy' : ''}`}
            onClick={onGenerate}
            aria-busy={generating || undefined}
            disabled={generating || !ready}
            aria-describedby={`${id}-hint`}
          >
            <span className="gen__icon" aria-hidden="true"><SparkMark size={20} /></span>
            <span className="gen__label">{generating ? '생성 중…' : '생성하기'}</span>
            {!generating && <span className="gen__kbd" aria-hidden="true">Ctrl ↵</span>}
          </Button>
        </Tooltip>
        <p className="builder__hint" id={`${id}-hint`}>
          {generating ? '보통 몇 초 걸려요' : ready ? '광고 컷 1장을 만들어요' : reason}
        </p>
      </div>
    </aside>
  );
}
