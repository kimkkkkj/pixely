import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { generationApi } from '../api';
import { downloadImage } from '../lib/download';
import { formatDateTime, relativeTime, STATUS_LABEL } from '../lib/format';
import { toast } from '../store/uiStore';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import Modal from '../components/common/Modal';
import { EmptyState, ErrorState, SegmentedControl, Skeleton, StatusBadge } from '../components/common/Display';
import SetHistory from '../components/history/SetHistory';
import '../styles/studio.css';
import '../styles/pages.css';

const PAGE_SIZE = 20;
const SORTS = [
  { value: 'desc', label: '최신순' },
  { value: 'asc', label: '오래된순' },
];
const SKELETON_HEIGHTS = [300, 240, 360, 280, 320, 260, 300, 220];

/** 결과 이미지 카드 */
function ResultPin({ item, onOpen }) {
  const done = item.status === 'DONE' && item.resultUrl;
  return (
    <div className="pin">
      <button type="button" className="pin__btn" onClick={() => onOpen(item.id)} aria-label={`#${item.id} 자세히 보기`}>
        <span className="pin__media">
          {done ? (
            <img src={item.resultUrl} alt="" loading="lazy" />
          ) : (
            <span className="pin__placeholder"><StatusBadge status={item.status}>{STATUS_LABEL[item.status]}</StatusBadge></span>
          )}
          <span className="pin__overlay" aria-hidden="true" />
          <span className="pin__cta" aria-hidden="true"><Icon name="external" size={16} /> Open</span>
        </span>
        <span className="pin__title">{item.prompt || '요청사항 없음'}</span>
        <span className="pin__meta">
          <time dateTime={item.createdAt} title={formatDateTime(item.createdAt)}>{relativeTime(item.createdAt)}</time>
          {' · '}{item.productImage?.title ?? '삭제된 상품'}
        </span>
      </button>
    </div>
  );
}

/** 클로즈업: 큰 이미지 + 정보 */
function Closeup({ item, onClose }) {
  const navigate = useNavigate();
  const [downloading, setDownloading] = useState(false);
  if (!item) return null;
  const done = item.status === 'DONE' && item.resultUrl;
  const canEdit = !!item.productImage && !!item.modelImage;

  const download = async () => {
    setDownloading(true);
    try {
      await downloadImage(item.resultUrl, `pixely-${item.id}.png`);
      toast.success('PNG를 저장했어요.');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal open onClose={onClose} size="lg" title={null}>
      <div className="closeup">
        <div className="closeup__media">
          {done ? <img src={item.resultUrl} alt={`#${item.id} 결과 이미지`} /> : (
            <EmptyState icon={item.status === 'FAILED' ? 'alert' : 'image'} title={STATUS_LABEL[item.status]} description={item.errorMessage} />
          )}
        </div>
        <div className="closeup__info">
          <div className="closeup__actions">
            <Button variant="secondary" iconOnly icon="external" aria-label="원본 새 탭에서 보기" disabled={!done} onClick={() => window.open(item.resultUrl, '_blank', 'noopener')} />
            <div className="u-spacer" />
            <Button variant="dark" icon="download" disabled={!done} loading={downloading} onClick={download}>다운로드</Button>
          </div>
          <h2 className="closeup__title">{item.prompt || '요청사항 없이 만든 컷'}</h2>
          <p className="closeup__date num">{formatDateTime(item.createdAt)} · #{item.id}</p>
          <StatusBadge status={item.status} pill>{STATUS_LABEL[item.status]}</StatusBadge>

          <p className="closeup__label">사용한 이미지</p>
          <div className="closeup__used">
            {[['Product', item.productImage], ['Model', item.modelImage]].map(([label, img]) => (
              <div key={label} className="closeup__used-item">
                <span className={`closeup__thumb ${label === 'Product' ? 'closeup__thumb--product product-shot' : ''}`}>{img ? <img src={img.imageUrl} alt="" /> : <Icon name="image" size={18} />}</span>
                <span className="closeup__used-text">
                  <span className="closeup__used-label">{label}</span>
                  <span className="u-truncate" title={img?.title}>{img?.title ?? '삭제된 이미지'}</span>
                </span>
              </div>
            ))}
          </div>

          <p className="closeup__label">엔진</p>
          <p className="closeup__value">{item.provider || '—'}</p>

          <div className="closeup__foot">
            <Button variant="secondary" size="lg" block icon="edit" disabled={!canEdit} onClick={() => navigate(`/studio?generation=${item.id}`)}>
              스튜디오에서 열기
            </Button>
            {!canEdit && <p className="u-small u-muted u-center">사용한 이미지가 삭제되어 열 수 없어요</p>}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** 내 기록 · 이전 기록 탭 (세트 기능 전에 스튜디오에서 한 장씩 만든 이미지) */
function SingleHistory() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [sort, setSort] = useState('desc');
  const [query, setQuery] = useState('');

  const load = useCallback(async (p) => {
    setLoading(true);
    setError(null);
    try {
      const data = await generationApi.list({ page: p, size: PAGE_SIZE });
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

  // 불러온 항목 안에서 검색 · 정렬
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter((g) => [g.prompt, g.productImage?.title, g.modelImage?.title].some((t) => t && t.toLowerCase().includes(q)))
      : items;
    return [...list].sort((a, b) => {
      const d = new Date(a.createdAt) - new Date(b.createdAt);
      return sort === 'asc' ? d : -d;
    });
  }, [items, query, sort]);

  const opened = items.find((g) => g.id === openId) ?? null;

  return (
    <>
      {error && items.length === 0 ? (
        <div className="page-center"><ErrorState description={error} onRetry={() => load(0)} /></div>
      ) : !loading && items.length === 0 ? (
        <div className="page-center">
          <EmptyState
            icon="history"
            title="이전 기록이 없어요"
            description="세트 기능이 생기기 전에 한 장씩 만든 이미지가 여기에 보여요."
            action={<Button variant="primary" icon="grid" onClick={() => navigate('/studio')}>스튜디오로 가기</Button>}
          />
        </div>
      ) : (
        <>
          <p className="history-count num">이전 기록 {total.toLocaleString('ko-KR')}개</p>
          <div className="history-bar">
            <div className="search history-bar__search">
              <Icon name="search" size={18} />
              <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="요청사항, 상품·모델 이름으로 검색" aria-label="기록 검색" />
            </div>
            <SegmentedControl options={SORTS} value={sort} onChange={setSort} label="정렬" idPrefix="history-sort" role="radiogroup" block={false} />
          </div>

          {!loading && visible.length === 0 ? (
            <EmptyState icon="search" title="검색 결과가 없어요" description="불러온 기록 안에서 찾고 있어요." />
          ) : (
            <div className="masonry masonry--results">
              {visible.map((g) => <ResultPin key={g.id} item={g} onOpen={setOpenId} />)}
              {loading &&
                SKELETON_HEIGHTS.slice(0, items.length ? 4 : 8).map((h, i) => (
                  <div key={`sk-${i}`} className="pin pin--skeleton"><Skeleton height={h} /></div>
                ))}
            </div>
          )}
          {hasNext && !loading && (
            <div className="load-more">
              <Button variant="secondary" icon="chevronDown" onClick={() => load(page + 1)}>더 보기</Button>
            </div>
          )}
        </>
      )}
      <Closeup item={opened} onClose={() => setOpenId(null)} />
    </>
  );
}

const TABS = [
  { value: 'sets', label: '광고 세트' },
  { value: 'single', label: '이전 기록' },
];

export default function HistoryPage() {
  const [tab, setTab] = useState('sets');
  // 이전 기록(세트 기능 전 한 장짜리)이 있을 때만 탭을 보여 준다 → 대부분은 광고 세트만 보인다
  const [hasLegacy, setHasLegacy] = useState(false);
  useEffect(() => {
    let alive = true;
    generationApi
      .list({ page: 0, size: 1 })
      .then((d) => alive && setHasLegacy(d.totalElements > 0))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="page page--wide page--fill">
      <div className="history-head">
        <p className="page-eyebrow" aria-hidden="true">HISTORY</p>
        <h1 className="page-title">내 기록</h1>
        {hasLegacy && <SegmentedControl options={TABS} value={tab} onChange={setTab} label="기록 종류" idPrefix="history-tab" block={false} />}
      </div>
      {hasLegacy ? (
        <div role="tabpanel" id="history-tab-panel" aria-labelledby={`history-tab-${tab}`}>
          {tab === 'sets' ? <SetHistory /> : <SingleHistory />}
        </div>
      ) : (
        <SetHistory />
      )}
    </div>
  );
}
