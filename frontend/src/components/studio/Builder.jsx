import { useEffect, useId, useState } from 'react';
import { IMAGE_TYPES, useStudioStore } from '../../store/studioStore';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { ErrorState, Tooltip } from '../common/Display';

const MAX_PROMPT = 1000;
const TYPE_ICON = { [IMAGE_TYPES.PRODUCT]: 'box', [IMAGE_TYPES.MODEL]: 'user' };
const TYPE_KO = { [IMAGE_TYPES.PRODUCT]: '상품', [IMAGE_TYPES.MODEL]: '모델' };

/** 생성 중: 지나간 시간(초) */
function useElapsed() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setSec(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  return sec;
}

function BusyCanvas({ status }) {
  const sec = useElapsed();
  return (
    <div className="canvas is-busy" aria-busy="true" role="status" aria-live="polite">
      <div className="canvas__msg">
        <p className="canvas__title">광고 컷을 만들고 있어요<span className="canvas__dots" aria-hidden="true" /></p>
        <p className="canvas__sub">
          {status === 'PENDING' ? '순서를 기다리고 있어요' : '두 사진을 자연스럽게 합성하는 중이에요'} · <span className="num">{sec}초</span>
        </p>
        <span className="canvas__progress" aria-hidden="true"><i /></span>
      </div>
    </div>
  );
}

/** 왼쪽 캔버스: 결과만 보여 준다 (비었을 때 · 생성 중 · 실패 · 완료) */
function Canvas({ generation, busy, ready, onRetry, onSize }) {
  const status = generation?.status;
  if (busy) return <BusyCanvas status={status} />;
  if (status === 'FAILED') {
    return (
      <div className="canvas">
        <ErrorState compact title="만들지 못했어요" description={generation.errorMessage || '잠시 후 다시 시도해 주세요.'} onRetry={onRetry} />
      </div>
    );
  }
  if (status === 'DONE' && generation.resultUrl) {
    return (
      <div className="canvas is-done">
        <img
          className="canvas__img"
          src={generation.resultUrl}
          alt="생성된 광고 이미지"
          onLoad={(e) => onSize({ url: generation.resultUrl, w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
        />
      </div>
    );
  }
  return (
    <div className="canvas">
      <div className="canvas__msg">
        <span className="canvas__icon" aria-hidden="true"><Icon name="image" size={24} /></span>
        <p className="canvas__title">만든 광고 컷이 여기에 보여요</p>
        <p className="canvas__sub">{ready ? '요청사항을 적거나, 바로 만들어 보세요' : '오른쪽에서 상품과 모델을 골라 주세요'}</p>
      </div>
    </div>
  );
}

/** 캔버스 아래 한 줄: 왼쪽 정보 · 오른쪽 원본 보기 / 링크 복사 / 다운로드 */
function ResultBar({ generation, busy, size, actions }) {
  const done = !busy && generation?.status === 'DONE' && !!generation.resultUrl;
  const dims = done && size?.url === generation.resultUrl ? `${size.w} × ${size.h}` : null;
  return (
    <div className={`resultbar ${done ? '' : 'is-off'}`}>
      <div className="resultbar__info">
        <b>{done ? '광고 컷 1장' : busy ? '만드는 중이에요' : '아직 만든 컷이 없어요'}</b>
        <span>{done ? (dims ? `${dims} · 방금 만들었어요` : '방금 만들었어요') : busy ? '조금만 기다려 주세요' : '만들면 여기서 내려받을 수 있어요'}</span>
      </div>
      <div className="resultbar__actions">
        <Tooltip text={done ? '원본 새 탭에서 보기' : null}>
          <Button
            variant="secondary"
            iconOnly
            icon="external"
            className="resultbar__icon"
            aria-label="원본 새 탭에서 보기"
            disabled={!done}
            onClick={() => window.open(generation.resultUrl, '_blank', 'noopener')}
          />
        </Tooltip>
        <Tooltip text={done ? '공유 링크 복사' : null}>
          <Button
            variant="secondary"
            iconOnly
            icon="share"
            className="resultbar__icon"
            aria-label="공유 링크 복사"
            disabled={!done}
            loading={actions.sharing}
            onClick={actions.onShare}
          />
        </Tooltip>
        <Button variant="dark" icon="download" className="resultbar__download" disabled={!done} loading={actions.downloading} onClick={actions.onDownload}>
          다운로드
        </Button>
      </div>
    </div>
  );
}

/** 상품 · 모델 한 줄: 썸네일 · 이름 · [선택]/[변경] — 누르면 왼쪽 목록에서 고른다 */
function PickRow({ type, image, onPick }) {
  const ko = TYPE_KO[type];
  return (
    <button type="button" className="pick" onClick={() => onPick(type)} aria-label={image ? `${ko}: ${image.title} — 변경하기` : `${ko} 고르기`}>
      <span className={`pick__thumb ${image && type === IMAGE_TYPES.PRODUCT ? 'pick__thumb--product' : ''}`}>
        {image ? <img src={image.imageUrl} alt="" /> : <Icon name={TYPE_ICON[type]} size={20} />}
      </span>
      <span className="pick__meta">
        <span className="pick__label">{ko}</span>
        <span className={`pick__value ${image ? '' : 'is-empty'}`}>{image ? image.title : `${ko}을 골라 주세요`}</span>
      </span>
      <span className={`pick__btn ${image ? '' : 'is-primary'}`} aria-hidden="true">{image ? '변경' : '선택'}</span>
    </button>
  );
}

/** 만들기 카드: 왼쪽 결과 | 오른쪽 입력 (제목 · 상품/모델 · 요청사항 · 만들기 버튼) */
export default function Builder({ generation, onEmptyClick, onGenerate, generating, onRetry, actions }) {
  const id = useId();
  const product = useStudioStore((s) => s.product);
  const model = useStudioStore((s) => s.model);
  const prompt = useStudioStore((s) => s.prompt);
  const setPrompt = useStudioStore((s) => s.setPrompt);
  const [size, setSize] = useState(null);

  const status = generation?.status;
  const busy = generating || status === 'PENDING' || status === 'PROCESSING';
  const done = !busy && status === 'DONE' && !!generation.resultUrl;
  const ready = !!product && !!model;
  const reason = ready ? null : !product && !model ? '상품과 모델을 먼저 골라 주세요' : !product ? '상품을 골라 주세요' : '모델을 골라 주세요';

  return (
    <aside className="builder" aria-labelledby="builder-title" id="studio-builder">
      <section className="builder__result" data-tour="result" aria-label="결과">
        <Canvas generation={generation} busy={busy} ready={ready} onRetry={onRetry} onSize={setSize} />
        <ResultBar generation={generation} busy={busy} size={size} actions={actions} />
      </section>

      <section className="builder__form" data-tour="create">
        <h2 id="builder-title" className="form__title">어떤 광고 컷을<br />만들어 볼까요?</h2>
        <p className="form__sub">상품과 모델을 고르면 한 장으로 합성해 드려요</p>

        <div className="picks" role="group" aria-label="고른 상품 · 모델">
          <PickRow type={IMAGE_TYPES.PRODUCT} image={product} onPick={onEmptyClick} />
          <PickRow type={IMAGE_TYPES.MODEL} image={model} onPick={onEmptyClick} />
        </div>

        <div className="field">
          <label className="field__label" htmlFor={`${id}-prompt`}>요청사항 <span>선택</span></label>
          <div className="field__box">
            <textarea
              id={`${id}-prompt`}
              className="field__input"
              value={prompt}
              maxLength={MAX_PROMPT}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && ready && !busy) {
                  e.preventDefault();
                  onGenerate();
                }
              }}
              placeholder="예) 따뜻한 햇살이 드는 카페에서 컵을 들고 웃는 모습"
              aria-describedby={`${id}-count`}
            />
            <span id={`${id}-count`} className="field__count num" aria-label={`${prompt.length}자 / 최대 ${MAX_PROMPT}자`}>
              {prompt.length} / {MAX_PROMPT}
            </span>
          </div>
        </div>

        <div className="form__cta">
          <Tooltip text={busy ? null : reason} block>
            <button
              type="button"
              className="cta"
              onClick={onGenerate}
              disabled={busy || !ready}
              aria-busy={busy || undefined}
              aria-describedby={`${id}-hint`}
            >
              {busy ? '만드는 중…' : done ? '다시 만들기' : '광고 컷 만들기'}
            </button>
          </Tooltip>
          <p className="form__hint" id={`${id}-hint`}>
            {busy ? '잠시만 기다려 주세요' : ready ? 'Ctrl + Enter 로도 만들 수 있어요' : reason}
          </p>
        </div>
      </section>
    </aside>
  );
}
