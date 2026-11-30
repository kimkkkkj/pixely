/** Blob 을 파일로 저장 */
export function saveBlob(blob, filename) {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

/** URL 의 이미지를 받아 파일로 저장 (결과 이미지는 서버에서 PNG 로 정규화되어 있다) */
export async function downloadImage(url, filename) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('이미지를 내려받지 못했어요.');
  saveBlob(await res.blob(), filename);
}

/** Content-Disposition 헤더에서 파일 이름 (없으면 fallback) */
export function filenameFrom(disposition, fallback) {
  const m = /filename="?([^";]+)"?/i.exec(disposition || '');
  return m ? m[1] : fallback;
}
