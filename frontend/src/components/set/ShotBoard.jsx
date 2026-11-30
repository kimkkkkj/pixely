import Icon from '../common/Icon';
import { Tooltip } from '../common/Display';
import { MAX_ATTEMPTS, SHOT_BY_KEY, sizeText } from '../../lib/shots';

/** 컷 이름 + 크기 표시 (타일 왼쪽 위) */
function ShotTag({ shot }) {
  return (
    <span className="shot-tile__tag">
      {shot.label}
      <small className="num">{sizeText(shot)}</small>
    </span>
  );
}

function ShotTile({ shotKey, item, onRetry, retrying, onShare, sharingId }) {
  const shot = SHOT_BY_KEY[shotKey];
  const status = item?.status;

  // 아직 만들기 전: 컷 비율 모양 점선 틀
  if (!item) {
    const scale = 0.06;
    return (
      <div className="shot-tile">
        <div className="shot-tile__msg">
          <span className="shot-tile__frame" style={{ width: shot.width * scale, height: shot.height * scale }} aria-hidden="true" />
          <p className="shot-tile__title">{shot.label}</p>
          <p className="shot-tile__sub num">{sizeText(shot)}</p>
        </div>
      </div>
    );
  }

  if (status === 'PENDING' || status === 'PROCESSING') {
    return (
      <div className="shot-tile is-busy" aria-busy="true">
        <ShotTag shot={shot} />
        <div className="shot-tile__msg">
          <p className="shot-tile__title">만드는 중<span className="canvas__dots" aria-hidden="true" /></p>
          <p className="shot-tile__sub">{status === 'PENDING' ? '순서를 기다리고 있어요' : '보통 몇 초 걸려요'}</p>
        </div>
      </div>
    );
  }

  if (status === 'FAILED') {
    const left = MAX_ATTEMPTS - item.attempt;
    return (
      <div className="shot-tile is-failed">
        <ShotTag shot={shot} />
        <div className="shot-tile__msg">
          <p className="shot-tile__title">만들지 못했어요</p>
          <p className="shot-tile__sub">
            {item.canRetry ? `${item.attempt}번째 시도 · ${left}번 더 할 수 있어요` : `${item.attempt}번 모두 실패했어요`}
          </p>
          {item.canRetry && onRetry && (
            <button type="button" className="shot-tile__retry" onClick={onRetry} disabled={retrying}>
              <Icon name="refresh" size={14} />다시 만들기
            </button>
          )}
        </div>
      </div>
    );
  }

  // 완료: 결과 이미지 + 마우스를 올리면 새 탭 · 링크 복사
  return (
    <div className="shot-tile is-done">
      <ShotTag shot={shot} />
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
    </div>
  );
}

/**
 * 세트의 컷 타일 (2 × 2). shotKeys 순서대로 그리고, items(서버 컷)에 있는 컷은 상태를 보여 준다.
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
