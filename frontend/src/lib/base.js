/**
 * 앱이 올라간 하위 경로. 배포(kgjdev.com/pixely)에서는 '/pixely/', 로컬 개발에서는 '/'.
 * 빌드 때 VITE_BASE_PATH 로 정해지고 Vite 가 import.meta.env.BASE_URL 로 넣어 준다.
 */
export const BASE_URL = import.meta.env.BASE_URL;

/** React Router basename: '/pixely' 또는 '/' */
export const ROUTER_BASENAME = BASE_URL.replace(/\/+$/, '') || '/';

/** 앱 안의 절대 경로('/api/...', '/icons/...')를 실제 주소로 */
export const withBase = (path) => BASE_URL.replace(/\/+$/, '') + path;
