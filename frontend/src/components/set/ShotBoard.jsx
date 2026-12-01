import Icon from '../common/Icon';
import { Tooltip } from '../common/Display';
import { MAX_ATTEMPTS, SHOT_BY_KEY, sizeText } from '../../lib/shots';

/** 타일 한 칸: 위는 이미지 자리, 아래는 이름 · 비율 한 줄 */
function ShotTile({ shotKey, item, onRetry, retrying, onShare, sharingId }) {
  const shot = SHOT_BY_KEY[shotKey];
  const status = item?.status;
  const busy = status === 'PENDING' || status === 'PROCESSING';
  const failed = status === 'FAILED';
  const done = status === 'DONE';

  let body = null;   // 만들기 전: 아무것도 없는 회색 칸
  if (busy) {
    // 상태마다 움직임은 하나만 — 만드는 중: 오가는 막대 / 기다리는 중: 통통 튀는 공 세 개
    body = status === 'PENDING' ? (
      <div className="shot-tile__msg">
        <span className="wait-dots" aria-hidden="true"><i /><i /><i /></span>
        <p>순서를 기다리는 중</p>
      </div>
    ) : (
      <div className="shot-tile__msg">
        <span className="slide-bar" aria-hidden="true"><i /></span>
        <p className="shot-tile__busy">만드는 중</p>
      </div>
    );
  } else if (failed) {
    body = (
      <div className="shot-tile__msg">
        <p className="shot-tile__fail">만들지 못했어요</p>
        <p>{item.canRetry ? `${item.attempt}번째 시도 · ${MAX_ATTEMPTS - item.attempt}번 더 할 수 있어요` : `${item.attempt}번 모두 실패했어요`}</p>
        {item.canRetry && onRetry && (
          <button type="button" className="shot-tile__retry" onClick={onRetry} disabled={retrying}>
            <Icon name="refresh" size={14} />다시 만들기
          </button>
        )}
      </div>
    );
  } else if (done) {
    body = (
      <>
        <img className="shot-tile__img" src={item.resultUrl} alt={`${shot.label} 결과`} />
        <div className="shot-tile__actions">
          <Tooltip text="원본 새 탭에서 보기">
            <button type="button" className="shot-tile__icon" aria-label={`${shot.label} 원본 새 탭에서 보기`} onClick={() => window.open(item.resultUrl, '_blank', 'noopener')}>
              <Icon name="external" size={15} />
            </button>
          </Tooltip>
          {onShare && (
            <Tooltip text="공유 링크 복사">
              <button
                type="button"
                className="shot-tile__icon"
                aria-label={`${shot.label} 공유 링크 복사`}
                disabled={sharingId === item.generationId}
                onClick={() => onShare(item.generationId)}
              >
                <Icon name="share" size={15} />
              </button>
            </Tooltip>
          )}
        </div>
      </>
    );
  }

  return (
    <div className={`shot-tile ${busy ? 'is-busy' : ''} ${failed ? 'is-failed' : ''} ${done ? 'is-done' : ''}`} aria-busy={busy || undefined}>
      <div className="shot-tile__box">{body}</div>
      <p className="shot-tile__cap">
        {shot.label}
        <small className="num" title={sizeText(shot)}>{shot.ratio}</small>
      </p>
    </div>
  );
}

/**
 * 세트의 컷 타일. shotKeys 순서대로 그리고, items(서버 컷)에 있는 컷은 상태를 보여 준다.
 * onRetry 가 있으면 실패한 타일에 [다시 만들기], onShare 가 있으면 완성된 타일에 [링크 복사].
 */
export default function ShotBoard({ shotKeys, items = [], onRetry, retrying, onShare, sharingId, className = '' }) {
  const byKey = Object.fromEntries(items.map((i) => [i.shotType, i]));
  return (
    <div className={`shot-board shot-board--n${Math.min(shotKeys.length, 4)} ${className}`}>
      {shotKeys.map((k) => (
        <ShotTile key={k} shotKey={k} item={byKey[k]} onRetry={onRetry} retrying={retrying} onShare={onShare} sharingId={sharingId} />
      ))}
    </div>
  );
}
