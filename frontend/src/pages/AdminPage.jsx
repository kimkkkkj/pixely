import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api';
import { useDebounce } from '../hooks/useDebounce';
import { formatDateTime, STATUS_LABEL } from '../lib/format';
import { confirmDialog, toast } from '../store/uiStore';
import Button from '../components/common/Button';
import { EmptyState, ErrorState, Skeleton, StatusBadge, Tabs, Tooltip } from '../components/common/Display';
import Icon from '../components/common/Icon';
import UploadModal from '../components/studio/UploadModal';
import '../styles/pages.css';

const SAMPLE_TYPES = [
  { value: 'PRODUCT', label: 'Products', icon: 'box' },
  { value: 'MODEL', label: 'Models', icon: 'user' },
];
const STATUS_FILTERS = ['', 'DONE', 'FAILED', 'PROCESSING', 'PENDING'];

function SamplesSection() {
  const [type, setType] = useState('PRODUCT');
  const [query, setQuery] = useState('');
  const q = useDebounce(query.trim(), 300);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    setData(null);
    try {
      setData(await adminApi.library({ type, q, size: 60 }));
    } catch (e) {
      setError(e.message);
    }
  }, [type, q]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (item) => {
    const ok = await confirmDialog({ title: '공용 샘플을 삭제할까요?', message: `"${item.title}" 은(는) 모든 사용자의 라이브러리에서 사라집니다.`, confirmText: 'Delete', danger: true });
    if (!ok) return;
    try {
      await adminApi.removeSample(item.id);
      toast.success('샘플을 삭제했어요.');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <section className="panel" aria-labelledby="samples-title">
      <div className="panel__head">
        <div>
          <h2 id="samples-title" className="panel__title">Samples</h2>
          <p className="page-subtitle num">{data ? `${data.totalElements}개 · 가상 모델과 상품 샘플` : '가상 모델과 상품 샘플'}</p>
        </div>
        <Button variant="primary" icon="upload" onClick={() => setUploadOpen(true)}>Upload sample</Button>
      </div>
      <div className="panel__toolbar">
        <Tabs options={SAMPLE_TYPES} value={type} onChange={setType} label="샘플 종류" idPrefix="admin-tab" />
        <div className="search toolbar__search">
          <Icon name="search" size={16} />
          <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="제목·태그 검색" aria-label="샘플 검색" />
        </div>
      </div>
      <div className="panel__body" id="admin-tab-panel" role="tabpanel" aria-labelledby={`admin-tab-${type}`}>
        {error ? (
          <ErrorState description={error} onRetry={load} />
        ) : !data ? (
          <div className="samples">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="sample__sk" height="auto" />)}</div>
        ) : data.content.length === 0 ? (
          <EmptyState title="샘플이 없어요" description="저작권·초상권 문제가 없는 이미지를 업로드해 주세요." />
        ) : (
          <div className="samples">
            {data.content.map((item) => (
              <figure key={item.id} className="sample">
                <div className={`sample__img ${item.type === 'PRODUCT' ? 'sample__img--contain product-shot' : ''}`}>
                  <img src={item.imageUrl} alt={item.title} loading="lazy" />
                </div>
                <figcaption>
                  <span className="sample__title u-truncate" title={item.title}>{item.title}</span>
                  <Tooltip text="삭제">
                    <Button size="sm" variant="ghost" iconOnly icon="trash" className="sample__delete" aria-label={`${item.title} 삭제`} onClick={() => remove(item)} />
                  </Tooltip>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        defaultType={type}
        title="공용 샘플 업로드"
        onUpload={async (payload) => {
          await adminApi.uploadSample(payload);
          toast.success('공용 샘플을 추가했어요.');
          if (payload.type !== type) setType(payload.type);
          else load();
        }}
      />
    </section>
  );
}

function GenerationsSection() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await adminApi.generations({ status, page, size: 20 }));
    } catch (e) {
      setError(e.message);
    }
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="panel" aria-labelledby="gens-title">
      <div className="panel__head">
        <div>
          <h2 id="gens-title" className="panel__title">All generations</h2>
          <p className="page-subtitle num">{data ? `${data.totalElements}건` : ' '}</p>
        </div>
        <div className="u-row">
          <label className="sr-only" htmlFor="status-filter">상태 필터</label>
          <select
            id="status-filter"
            className="select"
            style={{ width: 132 }}
            value={status}
            onChange={(e) => {
              setPage(0);
              setStatus(e.target.value);
            }}
          >
            {STATUS_FILTERS.map((s) => <option key={s} value={s}>{s ? STATUS_LABEL[s] : 'All statuses'}</option>)}
          </select>
          <Tooltip text="새로고침">
            <Button variant="soft" iconOnly icon="refresh" aria-label="새로고침" onClick={load} />
          </Tooltip>
        </div>
      </div>
      {error ? (
        <ErrorState description={error} onRetry={load} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Result</th>
                <th scope="col">User</th>
                <th scope="col">Product / Model</th>
                <th scope="col">Prompt</th>
                <th scope="col">Status</th>
                <th scope="col">Engine</th>
                <th scope="col">Created</th>
              </tr>
            </thead>
            <tbody>
              {!data
                ? Array.from({ length: 5 }, (_, i) => (
                    <tr key={i}><td colSpan={8}><Skeleton height={16} /></td></tr>
                  ))
                : data.content.length === 0
                  ? (
                    <tr className="is-empty"><td colSpan={8}><EmptyState compact icon="history" title="생성 내역이 없어요" /></td></tr>
                  )
                  : data.content.map((g) => (
                    <tr key={g.id}>
                      <td className="num table__strong">#{g.id}</td>
                      <td>
                        {g.resultUrl ? (
                          <a href={g.resultUrl} target="_blank" rel="noreferrer" aria-label={`생성 #${g.id} 결과 열기`}>
                            <img className="table__thumb" src={g.resultUrl} alt="" loading="lazy" />
                          </a>
                        ) : <span className="u-muted">—</span>}
                      </td>
                      <td>{g.userEmail}</td>
                      <td>
                        <span className="table__two">
                          <span>{g.productImage?.title ?? '삭제됨'}</span>
                          <span className="u-muted">{g.modelImage?.title ?? '삭제됨'}</span>
                        </span>
                      </td>
                      <td className="table__prompt" title={g.prompt || ''}>{g.prompt || <span className="u-muted">—</span>}</td>
                      <td>
                        <StatusBadge status={g.status}>{STATUS_LABEL[g.status]}</StatusBadge>
                        {g.errorMessage && <div className="table__err" title={g.errorMessage}>{g.errorMessage}</div>}
                      </td>
                      <td className="u-muted">{g.provider || '—'}</td>
                      <td className="num u-muted">{formatDateTime(g.createdAt)}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.totalPages > 1 && (
        <div className="pager">
          <Button size="sm" variant="secondary" icon="chevronLeft" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Prev</Button>
          <span className="num">{page + 1} / {data.totalPages}</span>
          <Button size="sm" variant="secondary" iconRight="chevronRight" disabled={!data.hasNext} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}
    </section>
  );
}

export default function AdminPage() {
  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin</h1>
          <p className="page-subtitle">공용 샘플(가상 모델 · 상품)과 전체 생성 내역을 관리합니다.</p>
        </div>
        <span className="admin-badge"><Icon name="shield" size={14} /> ADMIN</span>
      </div>
      <div>
        <SamplesSection />
        <GenerationsSection />
      </div>
    </div>
  );
}
