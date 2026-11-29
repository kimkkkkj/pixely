import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { generationApi } from '../api';
import { useAuthStore } from '../store/authStore';
import { useStudioStore } from '../store/studioStore';
import { toast, useUiStore } from '../store/uiStore';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useResultActions } from '../hooks/useResultActions';
import AssetFeed from '../components/studio/AssetFeed';
import Builder from '../components/studio/Builder';
import ShareFallbackModal from '../components/studio/ShareFallbackModal';
import '../styles/studio.css';

const POLL_MS = 1500;

export default function StudioPage() {
  const token = useAuthStore((s) => s.token);
  const openLogin = useUiStore((s) => s.openLogin);
  const { product, model, prompt, generation, setGeneration, setTab, loadFromHistory } = useStudioStore();
  const [submitting, setSubmitting] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const stacked = useMediaQuery('(max-width: 1023px)');

  const actions = useResultActions();
  const isGenerating = submitting || generation?.status === 'PENDING' || generation?.status === 'PROCESSING';

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // 기록에서 "스튜디오에서 열기" 로 들어온 경우
  const fromId = searchParams.get('generation');
  useEffect(() => {
    if (!fromId || !token) return;
    generationApi
      .get(fromId)
      .then((g) => {
        loadFromHistory(g);
        toast.info('이전 작업을 불러왔어요.');
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSearchParams({}, { replace: true }));
  }, [fromId, token, loadFromHistory, setSearchParams]);

  // 상태 polling (1.5초)
  const generationId = generation?.id;
  const generationStatus = generation?.status;
  useEffect(() => {
    if (!generationId || (generationStatus !== 'PENDING' && generationStatus !== 'PROCESSING')) return undefined;
    let stopped = false;
    const timer = setInterval(async () => {
      try {
        const g = await generationApi.get(generationId);
        if (stopped) return;
        if (g.status !== generationStatus) {
          setGeneration({ id: g.id, status: g.status, resultUrl: g.resultUrl, errorMessage: g.errorMessage });
          if (g.status === 'DONE') toast.success('광고 이미지가 완성됐어요');
          if (g.status === 'FAILED') toast.error(g.errorMessage || '이미지 생성에 실패했어요.');
        }
      } catch (e) {
        if (!stopped && e.status && e.status < 500) {
          setGeneration({ id: generationId, status: 'FAILED', errorMessage: e.message });
        }
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [generationId, generationStatus, setGeneration]);

  const handleGenerate = useCallback(async () => {
    if (!token) {
      openLogin('이미지를 생성하려면 로그인이 필요해요. 선택한 이미지와 요청사항은 그대로 유지돼요.');
      return;
    }
    if (!product || !model) {
      toast.info(!product ? '상품 이미지를 먼저 선택해 주세요.' : '모델 이미지를 먼저 선택해 주세요.');
      setTab(!product ? 'PRODUCT' : 'MODEL');
      return;
    }
    setSubmitting(true);
    try {
      const { generationId: id, status } = await generationApi.create({
        productImageId: product.id,
        modelImageId: model.id,
        prompt: prompt.trim() || null,
      });
      setGeneration({ id, status, resultUrl: null, errorMessage: null });
      if (stacked) scrollTo('studio-builder');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  }, [token, product, model, prompt, openLogin, setTab, setGeneration, stacked]);

  // 빈 슬롯 클릭 → 피드의 해당 탭으로 이동하고 검색창에 포커스
  const handleEmptySlot = useCallback(
    (type) => {
      setTab(type);
      if (stacked) scrollTo('studio-assets');
      setTimeout(() => document.querySelector('#studio-assets input[type="search"]')?.focus({ preventScroll: true }), stacked ? 350 : 0);
    },
    [setTab, stacked],
  );

  return (
    <div className="studio">
      <AssetFeed />
      <Builder
        generation={generation}
        onEmptyClick={handleEmptySlot}
        onGenerate={handleGenerate}
        onRetry={handleGenerate}
        generating={isGenerating}
        actions={{
          sharing: actions.sharing,
          downloading: actions.downloading,
          onShare: () => actions.share(generation.id),
          onDownload: () => actions.download(generation.id, generation.resultUrl),
        }}
      />
      <ShareFallbackModal url={actions.shareFallbackUrl} onClose={actions.closeShareFallback} />
    </div>
  );
}
