import { create } from 'zustand';

let toastSeq = 0;

/** 토스트 · 확인 모달 · 로그인 모달 (alert/confirm 대체) + 상단 바 액션 슬롯 */
export const useUiStore = create((set, get) => ({
  toasts: [],
  confirmState: null,
  loginModal: { open: false, reason: null },
  /** 상단 바 오른쪽 액션 영역 DOM 노드 — 페이지가 portal 로 버튼을 넣는다 (스튜디오: 공유/다운로드) */
  topbarSlot: null,

  toast: (message, type = 'info', duration = 3200) => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, type }] }));
    if (duration > 0) setTimeout(() => get().dismissToast(id), duration);
    return id;
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  confirm: (options) =>
    new Promise((resolve) => {
      set({ confirmState: { ...options, resolve } });
    }),
  resolveConfirm: (value) => {
    const state = get().confirmState;
    if (state) state.resolve(value);
    set({ confirmState: null });
  },

  openLogin: (reason = null) => set({ loginModal: { open: true, reason } }),
  closeLogin: () => set({ loginModal: { open: false, reason: null } }),

  setTopbarSlot: (node) => set({ topbarSlot: node }),

  /** 사용법 투어 · FAQ 패널: 같은 버튼을 다시 누르면 닫힌다. 둘은 동시에 열리지 않는다 */
  tourOpen: false,
  faqOpen: false,
  toggleTour: () => set((s) => ({ tourOpen: !s.tourOpen, faqOpen: false })),
  closeTour: () => set({ tourOpen: false }),
  toggleFaq: () => set((s) => ({ faqOpen: !s.faqOpen, tourOpen: false })),
  closeFaq: () => set({ faqOpen: false }),
}));

export const toast = {
  success: (m) => useUiStore.getState().toast(m, 'success'),
  error: (m) => useUiStore.getState().toast(m, 'error', 4500),
  info: (m) => useUiStore.getState().toast(m, 'info'),
};

export const confirmDialog = (options) => useUiStore.getState().confirm(options);
