import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { BASE_URL } from '../lib/base';

/** 모든 요청은 {하위 경로}/api 로 나가고, 개발에서는 Vite 프록시가 · 배포에서는 Caddy 가 백엔드로 넘긴다 */
export const http = axios.create({ baseURL: BASE_URL, timeout: 30000 });

http.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (res) => res,
  async (error) => {
    const status = error.response?.status;
    let body = error.response?.data;
    // zip 처럼 파일로 받는 요청은 오류 응답도 Blob 으로 온다 → JSON 이면 풀어서 서버 메시지를 쓴다
    if (body instanceof Blob && body.type.includes('json')) {
      try {
        body = JSON.parse(await body.text());
      } catch {
        body = null;
      }
    }
    if (status === 401 && useAuthStore.getState().token) {
      useAuthStore.getState().logout();
    }
    const message =
      body?.message ||
      (error.code === 'ECONNABORTED'
        ? '요청 시간이 초과되었습니다.'
        : !error.response
          ? '서버에 연결할 수 없습니다. 백엔드가 실행 중인지 확인해 주세요.'
          : '알 수 없는 오류가 발생했습니다.');
    return Promise.reject(new ApiError(message, status, body?.code, body?.errors));
  },
);

export class ApiError extends Error {
  constructor(message, status, code, errors) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors || [];
  }
}

/** { success, data } 래퍼를 벗겨서 data 만 반환 */
export const unwrap = (promise) => promise.then((res) => res.data?.data);
