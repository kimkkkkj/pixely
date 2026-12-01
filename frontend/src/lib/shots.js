/** 세트 컷 종류 — 백엔드 ShotType 과 같은 값 · 크기 */
export const SHOTS = [
  { key: 'MODEL_CUT', label: '연출컷', width: 900, height: 1200, ratio: '3:4', needsModel: true },
  { key: 'TEXTURE', label: '텍스처', width: 1000, height: 1000, ratio: '1:1', needsModel: false },
  { key: 'THUMBNAIL', label: '썸네일', width: 1000, height: 1000, ratio: '1:1', needsModel: false },
  { key: 'HOW_TO', label: '사용법', width: 900, height: 1200, ratio: '3:4', needsModel: true },
];

export const SHOT_BY_KEY = Object.fromEntries(SHOTS.map((s) => [s.key, s]));

/** 처음 고른 컷: 썸네일만 (결과가 가장 안정적이고 모델 없이도 바로 만들 수 있다) */
export const DEFAULT_SHOT_KEYS = ['THUMBNAIL'];

/** 컷 하나를 시도할 수 있는 최대 횟수 (백엔드 Generation.MAX_ATTEMPTS) */
export const MAX_ATTEMPTS = 3;

/** 1분에 만들 수 있는 장수 (백엔드 GENERATION_RATE_LIMIT_PER_MINUTE 기본값) */
export const IMAGES_PER_MINUTE = 5;
/** 서버 DAILY_GENERATION_LIMIT_PER_IP 기본값과 같게 (안내 문구용) */
export const DAILY_CREATES = 4;

/** 고른 컷을 항상 같은 순서(연출컷 → 텍스처 → 썸네일 → 사용법)로 */
export const orderShots = (keys) => SHOTS.filter((s) => keys.includes(s.key)).map((s) => s.key);

export const sizeText = (shot) => `${shot.width}×${shot.height}`;
