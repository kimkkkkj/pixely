import { useEffect, useState } from 'react';

/** PC 전용 기준 폭: 이보다 좁으면 안내 화면 */
export const DESKTOP_MIN = 1024;
const QUERY = `(max-width: ${DESKTOP_MIN - 1}px)`;

export function useIsNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const onChange = (e) => setNarrow(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return narrow;
}
