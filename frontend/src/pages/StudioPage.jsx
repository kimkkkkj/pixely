import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { generationApi, setApi } from '../api';
import { useAuthStore } from '../store/authStore';
import { useStudioStore } from '../store/studioStore';
import { toast, useUiStore } from '../store/uiStore';
import { useResultActions } from '../hooks/useResultActions';
import { saveBlob } from '../lib/download';
import { SHOT_BY_KEY } from '../lib/shots';
import AssetFeed from '../components/studio/AssetFeed';
import Builder from '../components/studio/Builder';
import ShareFallbackModal from '../components/studio/ShareFallbackModal';
import '../styles/studio.css';

const POLL_MS = 1500;

/** 세트가 끝났을 때 한 번 알려 준다 */
function notifyFinished(s) {
  if (s.status === 'DONE') toast.success(`세트가 완성됐어요 · ${s.progress.total}장`);
  else if (s.status === 'PARTIAL') toast.error(`${s.progress.failed}장은 만들지 못했어요. 실패한 컷만 다시 만들 수 있어요.`);
  else if (s.status === 'FAILED') toast.error('세트를 만들지 못했어요.');
}

export default function StudioPage() {
  const token = useAuthStore((s) => s.token);
  const openLogin = useUiStore((s) => s.openLogin);
  const { product, model, prompt, shots, set, setSet, setTab, loadFromHistory, loadSet } = useStudioStore();
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [shareId, setShareId] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const { share, sharing, shareFallbackUrl, closeShareFallback } = useResultActions();
  // 응답을 못 받고 끝난 요청(네트워크 끊김)의 키 — 다시 누르면 같은 키로 보내서 세트가 두 번 생기지 않게
  const pendingKey = useRef(null);

  // 내 기록에서 "스튜디오에서 열기" 로 들어온 경우 (?set= 세트, ?generation= 예전 한 장짜리)
  const fromSet = searchParams.get('set');
  const fromGeneration = searchParams.get('generation');
  useEffect(() => {
    if ((!fromSet && !fromGeneration) || !token) return;
    const load = fromSet ? setApi.get(fromSet).then(loadSet) : generationApi.get(fromGeneration).then(loadFromHistory);
    load
      .then(() => toast.info('이전 작업을 불러왔어요.'))
      .catch((e) => toast.error(e.message))
      .finally(() => setSearchParams({}, { replace: true }));
  }, [fromSet, fromGeneration, token, loadSet, loadFromHistory, setSearchParams]);

  // 세트가 진행 중이면 1.5초마다 상태를 다시 받는다
  const setId = set?.id;
  const setStatus = set?.status;
  useEffect(() => {
    if (!setId || setStatus !== 'PROCESSING') return undefined;
    let stopped = false;
    const timer = setInterval(async () => {
      try {
        const s = await setApi.get(setId);
        if (stopped) return;
        setSet(s);
        if (s.status !== 'PROCESSING') notifyFinished(s);
      } catch (e) {
        if (!stopped && e.status && e.status < 500) {
          stopped = true;
          clearInterval(timer);
          toast.error(e.message);
        }
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [setId, setStatus, setSet]);

  const handleGenerate = useCallback(async () => {
    if (!token) {
      openLogin('이미지를 만들려면 로그인이 필요해요. 고른 이미지와 요청사항은 그대로 유지돼요.');
      return;
    }
    if (!product) {
      toast.info('상품 이미지를 먼저 선택해 주세요.');
      setTab('PRODUCT');
      return;
    }
    if (!shots.length) return;
    if (shots.some((k) => SHOT_BY_KEY[k].needsModel) && !model) {
      toast.info('연출컷 · 사용법에는 모델 이미지가 필요해요.');
      setTab('MODEL');
      return;
    }
    const key = pendingKey.current ?? crypto.randomUUID();
    pendingKey.current = key;
    setSubmitting(true);
    try {
      const s = await setApi.create(
        { productImageId: product.id, modelImageId: model?.id ?? null, prompt: prompt.trim() || null, shots },
        key,
      );
      pendingKey.current = null;
      setSet(s);
    } catch (e) {
      if (e.status) pendingKey.current = null;   // 서버가 답했으면(성공이든 거절이든) 다음엔 새 요청
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  }, [token, product, model, prompt, shots, openLogin, setTab, setSet]);

  const handleRetry = useCallback(async () => {
    if (!set) return;
    setRetrying(true);
    try {
      setSet(await setApi.retry(set.id));
      toast.info('실패한 컷을 다시 만들고 있어요.');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setRetrying(false);
    }
  }, [set, setSet]);

  const handleDownload = useCallback(async () => {
    if (!set) return;
    setDownloading(true);
    try {
      const { blob, filename } = await setApi.download(set.id);
      saveBlob(blob, filename);
      toast.success(`${filename} 을(를) 저장했어요.`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setDownloading(false);
    }
  }, [set]);

  const handleShare = useCallback(
    (generationId) => {
      setShareId(generationId);
      share(generationId);
    },
    [share],
  );

  // 상품 · 모델 줄을 누르면 왼쪽 목록의 해당 탭으로 이동하고 검색창에 포커스
  const handlePick = useCallback(
    (type) => {
      setTab(type);
      setTimeout(() => document.querySelector('#studio-assets input[type="search"]')?.focus({ preventScroll: true }), 0);
    },
    [setTab],
  );

  return (
    <div className="studio">
      <AssetFeed />
      <Builder
        set={set}
        submitting={submitting}
        onPick={handlePick}
        onGenerate={handleGenerate}
        onRetry={handleRetry}
        retrying={retrying}
        onDownload={handleDownload}
        downloading={downloading}
        onShare={handleShare}
        sharingId={sharing ? shareId : null}
      />
      <ShareFallbackModal url={shareFallbackUrl} onClose={closeShareFallback} />
    </div>
  );
}
