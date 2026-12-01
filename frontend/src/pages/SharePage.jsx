import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { shareApi } from '../api';
import { downloadImage } from '../lib/download';
import { formatDateTime } from '../lib/format';
import Button from '../components/common/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/common/Display';
import { toast } from '../store/uiStore';
import '../styles/pages.css';

/** 비로그인 공개 결과 페이지 */
export default function SharePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    shareApi
      .get(token)
      .then((d) => {
        if (cancelled) return;
        setData(d);
      })
      .catch((e) => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const download = async () => {
    try {
      await downloadImage(data.resultUrl, `pixely-share-${data.generationId}.png`);
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (error) {
    return (
      <div className="page page--fill"><div className="page-center">
        {error.status === 404 || error.status === 410 ? (
          <EmptyState
            icon="lock"
            title={error.status === 410 ? '만료된 공유 링크예요' : '공유 링크를 찾을 수 없어요'}
            description={error.message}
            action={<Button variant="primary" iconRight="arrowRight" onClick={() => navigate('/')}>시작하기</Button>}
          />
        ) : (
          <ErrorState description={error.message} onRetry={() => window.location.reload()} />
        )}
      </div></div>
    );
  }

  return (
    <div className="page">
      <div className="share">
        <div className="share__stage">
          {data ? <img className="share__img" src={data.resultUrl} alt="공유된 광고 이미지" /> : <Skeleton height="100%" radius="0" />}
        </div>
        <aside className="panel share__info">
          {data ? (
            <div className="panel__body u-stack-4">
              <div>
                <p className="page-eyebrow">SHARED</p>
                <h1 className="share__title">{data.creatorNickname}님이 만든 광고 컷</h1>
                <p className="page-subtitle num">{formatDateTime(data.createdAt)} · {formatDateTime(data.expiresAt)}까지 공개</p>
              </div>
              {data.prompt && <blockquote className="share__prompt">{data.prompt}</blockquote>}
              <div className="u-stack-2">
                <Button variant="dark" icon="download" block onClick={download}>다운로드</Button>
                <Button icon="sparkles" block onClick={() => navigate('/studio')}>나도 만들어 보기</Button>
              </div>
            </div>
          ) : (
            <div className="panel__body u-stack">
              <Skeleton height={20} width="80%" />
              <Skeleton height={12} width="60%" />
              <Skeleton height={56} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
