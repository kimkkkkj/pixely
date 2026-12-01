import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setApi } from '../../api';
import { saveBlob } from '../../lib/download';
import { formatDateTime, relativeTime } from '../../lib/format';
import { SHOT_BY_KEY } from '../../lib/shots';
import { toast } from '../../store/uiStore';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Modal from '../common/Modal';
import { EmptyState, ErrorState, Skeleton } from '../common/Display';
import ShotBoard from '../set/ShotBoard';

const PAGE_SIZE = 12;
const POLL_MS = 1500;
const STATUS_TEXT = { PROCESSING: '만드는 중', DONE: '완성', PARTIAL: '일부 실패', FAILED: '실패' };

/** 세트 카드: 대표 이미지 + 진행 칩 + 컷 이름 */
function SetPin({ item, onOpen }) {
  const { done, total } = item.progress;
  return (
    <div className="pin">
      <button type="button" className="pin__btn" onClick={() => onOpen(item.id)} aria-label={`세트 #${item.id} 자세히 보기`}>
        <span className="pin__media set-pin__media">
          {item.coverUrl ? <img src={item.coverUrl} alt="" loading="lazy" /> : <span className="set-pin__empty"><Icon name="layers" size={22} /></span>}
          <span className={`set-pin__chip is-${item.status.toLowerCase()}`}>
            {STATUS_TEXT[item.status]} · <span className="num">{done}/{total}</span>
          </span>
        </span>
        <span className="pin__title">{item.shotTypes.map((k) => SHOT_BY_KEY[k]?.label ?? k).join(' · ')}</span>
        <span className="pin__meta">
          <time dateTime={item.createdAt} title={formatDateTime(item.createdAt)}>{relativeTime(item.createdAt)}</time>
          {' · '}{item.productImage?.title ?? '삭제된 상품'}
        </span>
      </button>
    </div>
  );
}

/** 세트 자세히: 컷 타일 + zip 다운로드 · 실패한 컷 다시 만들기 · 스튜디오에서 열기 */
function SetCloseup({ id, onClose, onChanged }) {
  const navigate = useNavigate();
  const [set, setSet] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // 'download' | 'retry'

  useEffect(() => {
    let stopped = false;
    setApi.get(id).then((s) => !stopped && setSet(s)).catch((e) => !stopped && setError(e.message));
    return () => {
      stopped = true;
    };
  }, [id]);

  // 다시 만드는 중이면 끝날 때까지 상태를 다시 받는다
  const status = set?.status;
  useEffect(() => {
    if (status !== 'PROCESSING') return undefined;
    const timer = setInterval(() => setApi.get(id).then(setSet).catch(() => {}), POLL_MS);
    return () => clearInterval(timer);
  }, [id, status]);
  // 만드는 중 → 끝남으로 바뀔 때만 (처음 열었을 때는 부르지 않는다)
  const prevStatus = useRef(null);
  useEffect(() => {
    if (prevStatus.current === 'PROCESSING' && status && status !== 'PROCESSING') onChanged?.();
    prevStatus.current = status;
  }, [status, onChanged]);

  const download = async () => {
    setBusy('download');
    try {
      const { blob, filename } = await setApi.download(id);
      saveBlob(blob, filename);
      toast.success(`${filename} 을(를) 저장했어요.`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  };

  const retry = async () => {
    setBusy('retry');
    try {
      setSet(await setApi.retry(id));
      toast.info('실패한 컷을 다시 만들고 있어요.');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  };

  const canRetry = !!set?.shots.some((s) => s.canRetry) && status !== 'PROCESSING';
  const done = set?.progress.done ?? 0;
  const canOpen = !!set?.productImage && (!set.shots.some((s) => SHOT_BY_KEY[s.shotType]?.needsModel) || !!set.modelImage);

  return (
    <Modal open onClose={onClose} size="lg" title={null}>
      {error ? (
        <div className="state-box"><ErrorState description={error} /></div>
      ) : !set ? (
        <Skeleton height={420} />
      ) : (
        <div className="closeup">
          <div className="closeup__media closeup__media--set">
            <ShotBoard shotKeys={set.shots.map((s) => s.shotType)} items={set.shots} onRetry={canRetry ? retry : undefined} retrying={busy === 'retry'} />
          </div>
          <div className="closeup__info">
            <div className="closeup__actions">
              {canRetry && <Button variant="secondary" icon="refresh" loading={busy === 'retry'} onClick={retry}>실패한 컷 다시 만들기</Button>}
              <div className="u-spacer" />
              <Button variant="dark" icon="download" disabled={!done} loading={busy === 'download'} onClick={download}>zip 다운로드</Button>
            </div>
            <h2 className="closeup__title">{set.prompt || '요청사항 없이 만든 세트'}</h2>
            <p className="closeup__date num">{formatDateTime(set.createdAt)} · 세트 #{set.id}</p>
            <p className="closeup__value">
              {STATUS_TEXT[set.status]} · <span className="num">{done}/{set.progress.total}</span>장 완성
              {set.progress.failed > 0 && <> · <span className="num">{set.progress.failed}</span>장 실패</>}
            </p>

            <p className="closeup__label">사용한 이미지</p>
            <div className="closeup__used">
              {[['상품', set.productImage, true], ['모델', set.modelImage, false]].map(([label, img, isProduct]) => (
                <div key={label} className="closeup__used-item">
                  <span className={`closeup__thumb ${isProduct ? 'closeup__thumb--product product-shot' : ''}`}>{img ? <img src={img.imageUrl} alt="" /> : <Icon name="image" size={18} />}</span>
                  <span className="closeup__used-text">
                    <span className="closeup__used-label">{label}</span>
                    <span className="u-truncate" title={img?.title}>{img?.title ?? (isProduct ? '삭제된 이미지' : '사용 안 함')}</span>
                  </span>
                </div>
              ))}
            </div>

            <div className="closeup__foot">
              <Button variant="secondary" size="lg" block icon="edit" disabled={!canOpen} onClick={() => navigate(`/studio?set=${set.id}`)}>
                스튜디오에서 열기
              </Button>
              {!canOpen && <p className="u-small u-muted u-center">사용한 이미지가 삭제되어 열 수 없어요</p>}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** 내 기록 · 세트 탭 */
export default function SetHistory() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async (p) => {
    setLoading(true);
    setError(null);
    try {
      const data = await setApi.list({ page: p, size: PAGE_SIZE });
      setItems((prev) => (p === 0 ? data.content : [...prev, ...data.content]));
      setHasNext(data.hasNext);
      setTotal(data.totalElements);
      setPage(p);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(0);
  }, [load]);

  // 자세히 화면에서 다시 만들기가 끝나면 목록의 상태 · 대표 이미지도 새로
  const refresh = useCallback(() => load(0), [load]);

  if (error && items.length === 0) return <div className="page-center"><ErrorState description={error} onRetry={() => load(0)} /></div>;
  if (!loading && items.length === 0) {
    return (
      <div className="page-center">
        <EmptyState
          icon="layers"
          title="아직 만든 세트가 없어요"
          description="스튜디오에서 상품 하나로 연출컷 · 텍스처 · 썸네일 · 사용법 컷을 한 번에 만들어 보세요."
          action={<Button variant="primary" icon="grid" onClick={() => navigate('/studio')}>스튜디오로 가기</Button>}
        />
      </div>
    );
  }
  return (
    <>
      <p className="history-count num">세트 {total.toLocaleString('ko-KR')}개</p>
      <div className="masonry masonry--results">
        {items.map((s) => <SetPin key={s.id} item={s} onOpen={setOpenId} />)}
        {loading && [0, 1, 2, 3].map((i) => <div key={`sk-${i}`} className="pin pin--skeleton"><Skeleton height={280} /></div>)}
      </div>
      {hasNext && !loading && (
        <div className="load-more">
          <Button variant="secondary" icon="chevronDown" onClick={() => load(page + 1)}>더 보기</Button>
        </div>
      )}
      {openId && <SetCloseup id={openId} onClose={() => setOpenId(null)} onChanged={refresh} />}
    </>
  );
}
