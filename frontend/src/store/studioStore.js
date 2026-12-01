import { create } from 'zustand';
import { DEFAULT_SHOT_KEYS, orderShots } from '../lib/shots';

export const IMAGE_TYPES = { PRODUCT: 'PRODUCT', MODEL: 'MODEL' };

const imageOf = (summary, type) => (summary ? { ...summary, type } : null);

/** 스튜디오 화면 상태: 탭, 고른 상품 · 모델, 만들 컷, 요청사항, 지금 보고 있는 세트 */
export const useStudioStore = create((set) => ({
  tab: IMAGE_TYPES.PRODUCT,
  product: null,
  model: null,
  shots: DEFAULT_SHOT_KEYS, // 만들 컷 (처음엔 연출컷만)
  prompt: '',
  set: null, // 서버의 세트 응답 (GET /api/sets/{id})

  setTab: (tab) => set({ tab }),
  select: (image) =>
    set((s) => {
      const key = image.type === IMAGE_TYPES.PRODUCT ? 'product' : 'model';
      const toggledOff = s[key]?.id === image.id;
      return { [key]: toggledOff ? null : image };
    }),
  clearSlot: (type) => set(type === IMAGE_TYPES.PRODUCT ? { product: null } : { model: null }),
  toggleShot: (key) =>
    set((s) => ({ shots: s.shots.includes(key) ? s.shots.filter((k) => k !== key) : orderShots([...s.shots, key]) })),
  setPrompt: (prompt) => set({ prompt }),
  setSet: (value) => set({ set: value }),

  /** 내 기록의 한 장짜리 → 같은 상품 · 모델 · 요청사항으로 연출컷 하나 */
  loadFromHistory: (g) =>
    set({
      product: imageOf(g.productImage, IMAGE_TYPES.PRODUCT),
      model: imageOf(g.modelImage, IMAGE_TYPES.MODEL),
      prompt: g.prompt || '',
      shots: ['MODEL_CUT'],
      set: null,
    }),

  /** 내 기록의 세트 → 그 세트를 그대로 보여 주고, 같은 조건으로 다시 만들 수 있게 */
  loadSet: (s) =>
    set({
      product: imageOf(s.productImage, IMAGE_TYPES.PRODUCT),
      model: imageOf(s.modelImage, IMAGE_TYPES.MODEL),
      prompt: s.prompt || '',
      shots: orderShots(s.shots.map((x) => x.shotType)),
      set: s,
    }),
}));
