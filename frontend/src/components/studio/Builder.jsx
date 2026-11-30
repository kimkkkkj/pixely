import { useId } from 'react';
import { Link } from 'react-router-dom';
import { IMAGE_TYPES, useStudioStore } from '../../store/studioStore';
import { IMAGES_PER_MINUTE, SHOTS, SHOT_BY_KEY, sizeText } from '../../lib/shots';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { Tooltip } from '../common/Display';
import ShotBoard from '../set/ShotBoard';

const MAX_PROMPT = 1000;
const TYPE_ICON = { [IMAGE_TYPES.PRODUCT]: 'box', [IMAGE_TYPES.MODEL]: 'user' };
const TYPE_KO = { [IMAGE_TYPES.PRODUCT]: '상품', [IMAGE_TYPES.MODEL]: '모델' };

/** 상품 · 모델 한 줄: 썸네일 · 이름 · [선택]/[변경] — 누르면 왼쪽 목록에서 고른다 */
function PickRow({ type, image, onPick, note, warn }) {
  const ko = TYPE_KO[type];
  return (
    <button type="button" className="pick" onClick={() => onPick(type)} aria-label={image ? `${ko}: ${image.title} — 변경하기` : `${ko} 고르기`}>
      <span className={`pick__thumb ${image && type === IMAGE_TYPES.PRODUCT ? 'pick__thumb--product' : ''}`}>
        {image ? <img src={image.imageUrl} alt="" /> : <Icon name={TYPE_ICON[type]} size={20} />}
      </span>
      <span className="pick__meta">
        <span className="pick__label">
          {ko}
          {note && <span className={`pick__note ${warn ? 'is-warn' : ''}`}> · {note}</span>}
        </span>
        <span className={`pick__value ${image ? '' : 'is-empty'}`}>{image ? image.title : `${ko}을 골라 주세요`}</span>
      </span>
      <span className={`pick__btn ${image ? '' : 'is-primary'}`} aria-hidden="true">{image ? '변경' : '선택'}</span>
    </button>
  );
}

/** 만들 컷 고르기: 칩 한 줄 + 아래 회색 안내 두 줄 */
function ShotPicker({ selected, onToggle, missingModel }) {
  return (
    <>
      <div className="shot-chips" role="group" aria-label="만들 컷">
        {SHOTS.map((s) => {
          const on = selected.includes(s.key);
          const warn = on && s.needsModel && missingModel;
          return (
            <button
              key={s.key}
              type="button"
              className={`shot-chip ${on ? 'is-on' : ''} ${warn ? 'is-warn' : ''}`}
              aria-pressed={on}
              title={`${s.label} · ${sizeText(s)}`}
              onClick={() => onToggle(s.key)}
            >
              {on && <Icon name="check" size={14} strokeWidth={2.2} />}
              {s.label}
            </button>
          );
        })}
      </div>
      <p className="shot-chips__note">썸네일 · 텍스처는 1:1, 연출컷 · 사용법은 3:4로 만들어요</p>
      <p className={`shot-chips__note ${missingModel ? 'is-warn' : ''}`}>연출컷 · 사용법은 모델이 필요해요</p>
    </>
  );
}

/** 결과 아래 한 줄: 왼쪽 진행 상황 · 오른쪽 [실패한 컷 다시 만들기] [zip 다운로드] */
function ResultBar({ set, busy, onRetry, retrying, onDownload, downloading }) {
  const p = set?.progress;
  const canRetry = !!set?.shots.some((s) => s.canRetry);
  const done = p?.done ?? 0;
  let title;
  let sub;
  if (busy && !set) {
    title = '만들기 시작했어요';
    sub = '조금만 기다려 주세요';
  } else if (!set) {
    title = '아직 만든 세트가 없어요';
    sub = '만들면 여기서 한 번에 내려받을 수 있어요';
  } else if (set.status === 'PROCESSING') {
    title = `${done}/${p.total}장 완성`;
    sub = `나머지 ${p.running}장을 만들고 있어요`;
  } else if (set.status === 'DONE') {
    title = `세트 완성 · ${p.total}장`;
    sub = <>zip으로 받고, 상세페이지 <Link to="/copy-check" className="resultbar__link">문구도 검수</Link>해 보세요</>;
  } else if (set.status === 'PARTIAL') {
    title = `${done}/${p.total}장 완성 · ${p.failed}장 실패`;
    sub = canRetry ? '실패한 컷만 다시 만들 수 있어요' : '실패한 컷은 더 시도할 수 없어요';
  } else {
    title = '만들지 못했어요';
    sub = canRetry ? '다시 만들어 볼 수 있어요' : '잠시 후 새 세트로 다시 시도해 주세요';
  }

  return (
    <div className={`resultbar ${set ? '' : 'is-off'}`}>
      <div className="resultbar__info">
        <b>{title}</b>
        <span>{sub}</span>
        {set?.status === 'PROCESSING' && (
          <span className="resultbar__progress" aria-hidden="true"><i style={{ width: `${(done / p.total) * 100}%` }} /></span>
        )}
      </div>
      <div className="resultbar__actions">
        {canRetry && set.status !== 'PROCESSING' && (
          <Button variant="secondary" icon="refresh" className="resultbar__retry" loading={retrying} onClick={onRetry} aria-label="실패한 컷 다시 만들기">
            다시 만들기
          </Button>
        )}
        <Button variant="dark" icon="download" className="resultbar__download" disabled={!done} loading={downloading} onClick={onDownload}>
          {done && done < p.total ? `${done}장 ` : ''}zip 다운로드
        </Button>
      </div>
    </div>
  );
}

/** 만들기 카드: 왼쪽 컷 타일 | 오른쪽 입력 (제목 · 상품/모델 · 만들 컷 · 요청사항 · 만들기 버튼) */
export default function Builder({ set, submitting, onPick, onGenerate, onRetry, retrying, onDownload, downloading, onShare, sharingId }) {
  const id = useId();
  const product = useStudioStore((s) => s.product);
  const model = useStudioStore((s) => s.model);
  const shots = useStudioStore((s) => s.shots);
  const toggleShot = useStudioStore((s) => s.toggleShot);
  const prompt = useStudioStore((s) => s.prompt);
  const setPrompt = useStudioStore((s) => s.setPrompt);

  const busy = submitting || set?.status === 'PROCESSING';
  const modelShots = shots.filter((k) => SHOT_BY_KEY[k].needsModel);
  const missingModel = modelShots.length > 0 && !model;
  const reason = !product
    ? '상품을 먼저 골라 주세요'
    : shots.length === 0
      ? '만들 컷을 하나 이상 골라 주세요'
      : missingModel
        ? `${modelShots.map((k) => SHOT_BY_KEY[k].label).join(' · ')}에는 모델이 필요해요. 모델을 고르거나 빼 주세요`
        : null;
  const ready = !reason;

  // 왼쪽: 세트가 있으면 그 세트의 컷, 없으면 고른 컷 자리
  const boardKeys = set ? set.shots.map((s) => s.shotType) : shots;

  return (
    <aside className="builder" aria-labelledby="builder-title" id="studio-builder">
      <section className="builder__result" data-tour="result" aria-label="결과">
        {boardKeys.length ? (
          <ShotBoard
            shotKeys={boardKeys}
            items={set?.shots}
            onRetry={onRetry}
            retrying={retrying}
            onShare={onShare}
            sharingId={sharingId}
            className="builder__board"
          />
        ) : (
          <div className="canvas">
            <div className="canvas__msg">
              <span className="canvas__icon" aria-hidden="true"><Icon name="image" size={24} /></span>
              <p className="canvas__title">만든 광고 컷이 여기에 보여요</p>
              <p className="canvas__sub">오른쪽에서 만들 컷을 골라 주세요</p>
            </div>
          </div>
        )}
        <ResultBar set={set} busy={busy} onRetry={onRetry} retrying={retrying} onDownload={onDownload} downloading={downloading} />
      </section>

      <section className="builder__form" data-tour="create">
        <h2 id="builder-title" className="form__title">상세페이지 이미지를<br />한 번에 만들어 볼까요?</h2>

        <div className="picks" role="group" aria-label="고른 상품 · 모델">
          <PickRow type={IMAGE_TYPES.PRODUCT} image={product} onPick={onPick} />
          <PickRow
            type={IMAGE_TYPES.MODEL}
            image={model}
            onPick={onPick}
            note={missingModel ? '연출컷 · 사용법에 필요' : '연출컷 · 사용법에만 필요'}
            warn={missingModel}
          />
        </div>

        <div className="field">
          <p className="field__label">만들 컷 <span>{shots.length}개 선택</span></p>
          <ShotPicker selected={shots} onToggle={toggleShot} missingModel={missingModel} />
        </div>

        <div className="field">
          <label className="field__label" htmlFor={`${id}-prompt`}>요청사항 <span>선택</span></label>
          <div className="field__box">
            <textarea
              id={`${id}-prompt`}
              className="field__input field__input--short"
              value={prompt}
              maxLength={MAX_PROMPT}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && ready && !busy) {
                  e.preventDefault();
                  onGenerate();
                }
              }}
              placeholder="예) 따뜻한 햇살이 드는 카페 분위기"
              aria-describedby={`${id}-count`}
            />
            <span id={`${id}-count`} className="field__count num" aria-label={`${prompt.length}자 / 최대 ${MAX_PROMPT}자`}>
              {prompt.length} / {MAX_PROMPT}
            </span>
          </div>
        </div>

        <div className="form__cta">
          <Tooltip text={busy ? null : reason} block>
            <button type="button" className="cta" onClick={onGenerate} disabled={busy || !ready} aria-busy={busy || undefined} aria-describedby={`${id}-hint`}>
              {busy ? '만드는 중…' : `${set ? '새 세트 만들기' : '광고 컷 만들기'} · ${shots.length}장`}
            </button>
          </Tooltip>
          <p className={`form__hint ${reason && product ? 'is-warn' : ''}`} id={`${id}-hint`}>
            {busy
              ? '잠시만 기다려 주세요'
              : reason ?? `1분에 ${IMAGES_PER_MINUTE}장까지 만들 수 있어요 · Ctrl + Enter`}
          </p>
        </div>
      </section>
    </aside>
  );
}
