import { useCallback, useRef, useState } from 'react';
import { libraryApi } from '../../api';
import { useAuthStore } from '../../store/authStore';
import { IMAGE_TYPES, useStudioStore } from '../../store/studioStore';
import { confirmDialog, toast, useUiStore } from '../../store/uiStore';
import { useDebounce } from '../../hooks/useDebounce';
import { useInfiniteLibrary } from '../../hooks/useInfiniteLibrary';
import { useIntersection } from '../../hooks/useIntersection';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { EmptyState, ErrorState, Skeleton, Tabs, Tooltip } from '../common/Display';
import UploadModal from './UploadModal';

const TABS = [
  { value: IMAGE_TYPES.PRODUCT, label: '상품', icon: 'box' },
  { value: IMAGE_TYPES.MODEL, label: '모델', icon: 'user' },
];
const SKELETON_HEIGHTS = [260, 200, 320, 240, 280, 220, 300, 190];

function Pin({ image, selected, onSelect, onDelete }) {
  const isProduct = image.type === IMAGE_TYPES.PRODUCT;
  return (
    <div className={`pin ${selected ? 'is-selected' : ''}`}>
      <button
        type="button"
        className="pin__btn"
        onClick={() => onSelect(image)}
        aria-pressed={selected}
        aria-label={`${image.title} ${selected ? '선택됨, 다시 누르면 해제' : '선택'}`}
      >
        <span className={`pin__media ${isProduct ? 'pin__media--product product-shot' : ''}`}>
          {/* width/height 로 비율을 미리 잡아, 이미지가 로드될 때 메이슨리가 흔들리지 않게 한다 */}
          <img src={image.imageUrl} alt="" loading="lazy" draggable="false" width={image.width || undefined} height={image.height || undefined} />
          <span className="pin__overlay" aria-hidden="true" />
          <span className="pin__cta" aria-hidden="true">
            {selected ? <><Icon name="check" size={16} strokeWidth={2.5} /> 선택됨</> : <><Icon name="plus" size={16} /> 선택</>}
          </span>
          {image.mine && <span className="pin__mine" aria-hidden="true">내 이미지</span>}
        </span>
        <span className="pin__title">{image.title}</span>
      </button>
      {image.mine && (
        <button type="button" className="pin__delete" onClick={() => onDelete(image)} aria-label={`${image.title} 삭제`}>
          <Icon name="trash" size={16} />
        </button>
      )}
    </div>
  );
}

/** 왼쪽: 에셋 피드 (상품/모델 라이브러리 메이슨리) */
export default function AssetFeed() {
  const tab = useStudioStore((s) => s.tab);
  const setTab = useStudioStore((s) => s.setTab);
  const product = useStudioStore((s) => s.product);
  const model = useStudioStore((s) => s.model);
  const select = useStudioStore((s) => s.select);
  const clearSlot = useStudioStore((s) => s.clearSlot);
  const token = useAuthStore((s) => s.token);
  const userId = useAuthStore((s) => s.user?.id);
  const openLogin = useUiStore((s) => s.openLogin);

  const [query, setQuery] = useState('');
  const q = useDebounce(query.trim(), 300);
  const [uploadOpen, setUploadOpen] = useState(false);

  const lib = useInfiniteLibrary({ type: tab, q, authKey: userId ?? 'anon' });
  const scrollRef = useRef(null);
  const sentinelRef = useRef(null);
  useIntersection(sentinelRef, lib.loadMore, { rootRef: scrollRef, enabled: lib.hasNext && !lib.loading });

  const selectedId = tab === IMAGE_TYPES.PRODUCT ? product?.id : model?.id;

  const handleDelete = useCallback(
    async (image) => {
      const ok = await confirmDialog({ title: '이미지를 삭제할까요?', message: `"${image.title}" 이미지가 내 라이브러리에서 삭제됩니다.`, confirmText: '삭제', danger: true });
      if (!ok) return;
      try {
        await libraryApi.remove(image.id);
        lib.remove(image.id);
        if (product?.id === image.id) clearSlot(IMAGE_TYPES.PRODUCT);
        if (model?.id === image.id) clearSlot(IMAGE_TYPES.MODEL);
        toast.success('삭제했어요.');
      } catch (e) {
        toast.error(e.message);
      }
    },
    [lib, product, model, clearSlot],
  );

  // 슬롯이 차 있으면 교체하고 안내만 한다. 같은 이미지를 다시 누르면 해제.
  const handleSelect = (image) => {
    const current = image.type === IMAGE_TYPES.PRODUCT ? product : model;
    if (current && current.id !== image.id) {
      toast.info(`${image.type === IMAGE_TYPES.PRODUCT ? '상품' : '모델'}을 "${image.title}"(으)로 바꿨어요.`);
    }
    select(image);
  };

  const handleUpload = async (payload) => {
    const created = await libraryApi.upload(payload);
    toast.success('업로드하고 바로 선택했어요.');
    if (created.type !== tab) setTab(created.type);
    else lib.prepend(created);
    select(created);
  };

  const openUpload = () => {
    if (!token) return openLogin('내 이미지를 업로드하려면 로그인이 필요해요.');
    setUploadOpen(true);
  };

  return (
    <section className="feed" aria-labelledby="feed-title" id="studio-assets">
      <div className="feed__head">
        <p className="page-eyebrow" aria-hidden="true">STUDIO</p>
        <h1 className="page-title">광고 컷 만들기</h1>
        <p className="page-subtitle">상품과 모델을 고르고, 원하는 연출을 적으면 광고 컷을 만들어 드려요.</p>
      </div>
      <h2 id="feed-title" className="sr-only">에셋</h2>
      <div className="feed__bar">
        <div data-tour="tabs"><Tabs options={TABS} value={tab} onChange={setTab} label="이미지 종류" idPrefix="lib-tab" /></div>
        <div className="search feed__search">
          <Icon name="search" size={18} />
          <input
            className="input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === IMAGE_TYPES.PRODUCT ? '이름 · 태그 검색' : '이름 · 스타일 검색'}
            aria-label={tab === IMAGE_TYPES.PRODUCT ? '상품 이미지 검색 (이름, 태그)' : '모델 이미지 검색 (이름, 스타일)'}
          />
        </div>
        {/* 눈에 덜 띄게: 작은 원형 아이콘 버튼 */}
        <Tooltip text="Upload · 내 이미지 올리기" placement="bottom">
          <Button variant="secondary" iconOnly icon="upload" onClick={openUpload} aria-label="내 이미지 업로드" data-tour="upload" />
        </Tooltip>
      </div>
      <p className="feed__meta num" aria-live="polite">
        {lib.total != null ? `${lib.total.toLocaleString('ko-KR')}개` : ' '}
        {q && lib.total != null && ` · "${q}" 검색 결과`}
      </p>

      <div ref={scrollRef} className="feed__scroll" id="lib-tab-panel" role="tabpanel" aria-labelledby={`lib-tab-${tab}`}>
        {lib.error && lib.items.length === 0 ? (
          <ErrorState description={lib.error} onRetry={lib.reload} />
        ) : !lib.loading && lib.items.length === 0 ? (
          <EmptyState
            icon={q ? 'search' : 'image'}
            title={q ? '검색 결과가 없어요' : '아직 이미지가 없어요'}
            description={q ? '다른 키워드로 검색해 보세요.' : '내 이미지를 업로드해 보세요.'}
            action={!q && <Button variant="primary" icon="upload" onClick={openUpload}>업로드</Button>}
          />
        ) : (
          <div className="masonry" data-tour="grid">
            {lib.items.map((image) => (
              <Pin key={image.id} image={image} selected={selectedId === image.id} onSelect={handleSelect} onDelete={handleDelete} />
            ))}
            {lib.loading &&
              SKELETON_HEIGHTS.slice(0, lib.items.length ? 3 : 8).map((h, i) => (
                <div key={`sk-${i}`} className="pin pin--skeleton"><Skeleton height={h} /></div>
              ))}
          </div>
        )}
        <div ref={sentinelRef} className="feed__sentinel" aria-hidden="true" />
      </div>

      <UploadModal open={uploadOpen} onClose={() => setUploadOpen(false)} defaultType={tab} onUpload={handleUpload} />
    </section>
  );
}
