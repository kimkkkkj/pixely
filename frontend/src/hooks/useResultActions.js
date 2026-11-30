import { useCallback, useState } from 'react';
import { generationApi } from '../api';
import { downloadImage } from '../lib/download';
import { isTouchDevice } from '../lib/format';
import { toast } from '../store/uiStore';

/** 결과 PNG 다운로드 + 공유 링크 생성/복사/네이티브 공유 */
export function useResultActions() {
  const [downloading, setDownloading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareFallbackUrl, setShareFallbackUrl] = useState(null);

  const download = useCallback(async (generationId, resultUrl) => {
    if (!resultUrl) return;
    setDownloading(true);
    try {
      await downloadImage(resultUrl, `pixely-${generationId}.png`);
      toast.success('PNG를 저장했어요.');
    } catch (e) {
      toast.error(e.message || '다운로드에 실패했어요.');
    } finally {
      setDownloading(false);
    }
  }, []);

  const share = useCallback(async (generationId) => {
    setSharing(true);
    try {
      const { url } = await generationApi.share(generationId);
      if (isTouchDevice() && navigator.share) {
        try {
          await navigator.share({ title: 'Pixely 광고 이미지', text: 'Pixely로 만든 광고 이미지를 확인해 보세요.', url });
          return;
        } catch (e) {
          if (e?.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        toast.success('공유 링크를 클립보드에 복사했어요.');
      } catch {
        setShareFallbackUrl(url);
      }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSharing(false);
    }
  }, []);

  return { download, share, downloading, sharing, shareFallbackUrl, closeShareFallback: () => setShareFallbackUrl(null) };
}
