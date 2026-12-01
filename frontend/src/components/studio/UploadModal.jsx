import { useEffect, useId, useRef, useState } from 'react';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Modal from '../common/Modal';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
const MAX = 10 * 1024 * 1024;
const TYPE_OPTIONS = [
  { value: 'PRODUCT', label: '상품', icon: 'box', desc: '합성할 제품 사진' },
  { value: 'MODEL', label: '모델', icon: 'user', desc: '제품을 들 사람 사진' },
];
/** 종류별로 잘 나오는 사진 안내 */
const TIP = {
  PRODUCT: '배경이 흰색이거나 투명한 PNG면 합성이 더 자연스러워요',
  MODEL: '얼굴과 손이 잘 보이는 정면 사진이 좋아요',
};

const formatSize = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`);

/** 내 이미지 / 공용 샘플 업로드 공용 모달 */
export default function UploadModal({ open, onClose, defaultType = 'PRODUCT', onUpload, title = '이미지 올리기', allowTypeChange = true }) {
  const id = useId();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [type, setType] = useState(defaultType);
  const [name, setName] = useState('');
  const [tags, setTags] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (open) {
      setType(defaultType);
      setFile(null);
      setName('');
      setTags('');
      setAgree(false);
      setError(null);
    }
  }, [open, defaultType]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (f) => {
    if (!f) return;
    if (!ACCEPT.includes(f.type)) return setError('jpg, png, webp 이미지만 올릴 수 있어요.');
    if (f.size > MAX) return setError('10MB 이하 파일만 올릴 수 있어요.');
    setError(null);
    setFile(f);
    if (!name) setName(f.name.replace(/\.[^.]+$/, ''));
  };

  const submit = async () => {
    if (!file || !agree) return;
    setSubmitting(true);
    setError(null);
    try {
      await onUpload({ file, type, title: name.trim(), tags: tags.trim() });
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const dropProps = {
    onDragOver: (e) => {
      e.preventDefault();
      setDragOver(true);
    },
    onDragLeave: () => setDragOver(false),
    onDrop: (e) => {
      e.preventDefault();
      setDragOver(false);
      pick(e.dataTransfer.files?.[0]);
    },
  };

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title={title}
      description="jpg · png · webp, 10MB까지 올릴 수 있어요."
      className="upload-modal"
      footer={
        <>
          <Button variant="ghost" size="lg" className="upload-modal__cancel" onClick={onClose} disabled={submitting}>취소</Button>
          <Button variant="primary" size="lg" onClick={submit} loading={submitting} disabled={!file || !agree}>올리기</Button>
        </>
      }
    >
      <div className="upload-modal__body">
        {allowTypeChange && (
          <div className="upload-type" role="radiogroup" aria-label="이미지 종류">
            {TYPE_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={type === o.value}
                className="upload-type__item"
                onClick={() => setType(o.value)}
              >
                <span className="upload-type__icon"><Icon name={o.icon} size={18} /></span>
                <span className="upload-type__text">
                  <b>{o.label}</b>
                  <span>{o.desc}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {preview ? (
          <div className={`upload-preview ${dragOver ? 'is-over' : ''}`} {...dropProps}>
            <div className={`upload-preview__img ${type === 'PRODUCT' ? 'product-shot' : ''}`}>
              <img src={preview} alt="올릴 이미지 미리보기" />
            </div>
            <div className="upload-preview__bar">
              <span className="upload-preview__name u-truncate" title={file.name}>{file.name}</span>
              <span className="upload-preview__size num">{formatSize(file.size)}</span>
              <button type="button" className="upload-preview__change" onClick={() => inputRef.current?.click()}>바꾸기</button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={`upload-drop ${dragOver ? 'is-over' : ''}`}
            onClick={() => inputRef.current?.click()}
            aria-label="이미지 파일 선택"
            {...dropProps}
          >
            <span className="upload-drop__empty">
              <span className="upload-drop__icon"><Icon name="imagePlus" size={24} /></span>
              <strong>사진을 끌어다 놓거나 눌러서 골라 주세요</strong>
              <span>{TIP[type]}</span>
            </span>
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT.join(',')}
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <div className="upload-field">
          <label htmlFor={`${id}-title`}>이름</label>
          <input id={`${id}-title`} className="upload-input" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="예: 봄 시즌 수분 크림" />
        </div>
        <div className="upload-field">
          <label htmlFor={`${id}-tags`}>태그 <span>선택</span></label>
          <input id={`${id}-tags`} className="upload-input" value={tags} maxLength={300} onChange={(e) => setTags(e.target.value)} placeholder="스킨케어, 크림" />
          <p className="upload-field__help">쉼표로 나눠 적으면 검색할 때 쓰여요</p>
        </div>

        <button type="button" role="checkbox" aria-checked={agree} className="upload-agree" onClick={() => setAgree((v) => !v)}>
          <span className="upload-agree__check" aria-hidden="true"><Icon name="check" size={14} strokeWidth={2.5} /></span>
          <span className="upload-agree__text">
            <b>사용 권한이 있는 이미지예요</b>
            <span>허락받지 않은 타인 · 연예인 사진이나 남의 상품 사진은 올릴 수 없어요.</span>
          </span>
        </button>

        {error && <p className="upload-error" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
