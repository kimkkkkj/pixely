import { useId } from 'react';
import { IMAGE_TYPES, useStudioStore } from '../../store/studioStore';
import { confirmDialog } from '../../store/uiStore';
import { STATUS_LABEL } from '../../lib/format';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { ErrorState, Loader, StatusBadge, Tooltip } from '../common/Display';

const MAX_PROMPT = 1000;
const PROMPT_CHIPS = [
  '주근깨를 모두 지우고 화면을 밝게 해줘',
  '모델이 상품을 손에 들고 미소 짓는 느낌으로',
  '따뜻한 햇살이 들어오는 감성적인 분위기',
  '깔끔한 화이트 스튜디오 배경, 선명하게',
];
// 화면 라벨은 영문, 문장 · 스크린리더용은 한국어
const TYPE_LABEL = { [IMAGE_TYPES.PRODUCT]: 'Product', [IMAGE_TYPES.MODEL]: 'Model' };
const TYPE_KO = { [IMAGE_TYPES.PRODUCT]: '상품', [IMAGE_TYPES.MODEL]: '모델' };

/** 선택 카드: 정사각 이미지 + 번호 + 이름. 비었으면 점선 카드 — 크기는 항상 같다 */
function Slot({ type, num, image, onEmptyClick }) {
  const clearSlot = useStudioStore((s) => s.clearSlot);
  const label = TYPE_LABEL[type];
  const ko = TYPE_KO[type];

  if (!image) {
    return (
      <button type="button" className="slot slot--empty" onClick={() => onEmptyClick(type)} aria-label={`${ko} 이미지 선택하러 가기`}>
        <span className="slot__media">
          <span className="slot__num" aria-hidden="true">{num}</span>
          <span className="slot__pick"><Icon name="plus" size={14} />{ko} 선택</span>
        </span>
        <span className="slot__cap">
          <span className="slot__label">{label}</span>
          <span className="slot__name">왼쪽 목록에서 고르세요</span>
        </span>
      </button>
    );
  }

  const remove = async () => {
    const ok = await confirmDialog({
      title: '선택을 해제할까요?',
      message: `선택한 ${ko} 이미지 "${image.title}"가 빠집니다.`,
      confirmText: 'Remove',
    });
    if (ok) clearSlot(type);
  };

  return (
    <div className="slot">
      <span className={`slot__media ${type === IMAGE_TYPES.PRODUCT ? 'slot__media--product product-shot' : ''}`}>
        <img src={image.imageUrl} alt="" />
        <span className="slot__num" aria-hidden="true">{num}</span>
      </span>
      <button type="button" className="slot__remove" onClick={remove} aria-label={`${ko} 이미지 ${image.title} 선택 해제`}>
        <Icon name="x" size={13} />
      </button>
      <span className="slot__cap">
        <span className="slot__label">{label}</span>
        <span className="slot__name u-truncate" title={image.title}>{image.title}</span>
      </span>
    </div>
  );
}

function Preview({ generation, onRetry }) {
  const status = generation?.status;
  if (status === 'PENDING' || status === 'PROCESSING') {
    return (
      <div className="preview preview--busy" aria-busy="true">
        <Loader text="Generating…" sub={status === 'PENDING' ? '요청을 접수했어요' : '두 이미지를 합성하고 있어요'} />
      </div>
    );
  }
  if (status === 'FAILED') {
    return (
      <div className="preview">
        <ErrorState compact title="만들지 못했어요" description={generation.errorMessage || '잠시 후 다시 시도해 주세요.'} onRetry={onRetry} />
      </div>
    );
  }
  if (status === 'DONE' && generation.resultUrl) {
    return (
      <div className="preview preview--done">
        <img className="preview__img" src={generation.resultUrl} alt="생성된 광고 이미지" />
      </div>
    );
  }
  return (
    <div className="preview preview--empty">
      <Icon name="image" size={28} />
      <p>상품과 모델을 고르고<br />이미지를 생성해 보세요</p>
    </div>
  );
}

/** 오른쪽: 만들기 카드 (미리보기 · 선택한 이미지 · 요청사항 · 생성) */
export default function Builder({ generation, onEmptyClick, onGenerate, generating, onRetry, actions }) {
  const id = useId();
  const product = useStudioStore((s) => s.product);
  const model = useStudioStore((s) => s.model);
  const prompt = useStudioStore((s) => s.prompt);
  const setPrompt = useStudioStore((s) => s.setPrompt);

  const ready = !!product && !!model;
  const done = generation?.status === 'DONE' && !!generation.resultUrl;
  const reason = ready ? null : !product && !model ? '상품과 모델을 하나씩 선택해 주세요' : !product ? '상품 이미지를 선택해 주세요' : '모델 이미지를 선택해 주세요';

  return (
    <aside className="builder" aria-labelledby="builder-title" id="studio-builder">
      {/* 미리보기 + 결과 버튼은 고정 (아래 입력 영역만 스크롤) */}
      <div className="builder__top" data-tour="result">
        <Preview generation={generation} onRetry={onRetry} />

        <div className="builder__result-bar">
          {generation?.status ? (
            <StatusBadge status={generation.status} pill>{STATUS_LABEL[generation.status]}</StatusBadge>
          ) : (
            <StatusBadge status="idle" pill>No result</StatusBadge>
          )}
          <div className="u-row">
            <Tooltip text="원본 새 탭에서 보기">
              <Button variant="secondary" iconOnly icon="external" aria-label="원본 새 탭에서 보기" disabled={!done} onClick={() => window.open(generation.resultUrl, '_blank', 'noopener')} />
            </Tooltip>
            <Tooltip text={done ? '공유 링크 복사' : '이미지를 생성하면 공유할 수 있어요'}>
              <Button variant="secondary" iconOnly icon="share" aria-label="공유하기" disabled={!done} loading={actions.sharing} onClick={actions.onShare} />
            </Tooltip>
            <Tooltip text={done ? null : '이미지를 생성하면 다운로드할 수 있어요'}>
              <Button variant="dark" icon="download" aria-label="다운로드" disabled={!done} loading={actions.downloading} onClick={actions.onDownload}>Download</Button>
            </Tooltip>
          </div>
        </div>
      </div>

      <div className="builder__scroll">
        <h2 id="builder-title" className="sr-only">광고 이미지 만들기</h2>

        {/* ① 상품 + ② 모델 (가운데 '+') */}
        <div className="builder__section builder__section--first">
          <div className="slots" data-tour="images" role="group" aria-label="선택한 이미지">
            <Slot type={IMAGE_TYPES.PRODUCT} num={1} image={product} onEmptyClick={onEmptyClick} />
            <Slot type={IMAGE_TYPES.MODEL} num={2} image={model} onEmptyClick={onEmptyClick} />
            <span className="slots__plus" aria-hidden="true"><span>+</span></span>
          </div>
        </div>

        <div className="builder__section">
          <label className="builder__label" htmlFor={`${id}-prompt`}><span className="step" aria-hidden="true">3</span>Prompt</label>
          <div className="prompt" data-tour="prompt">
            <textarea
              id={`${id}-prompt`}
              className="textarea prompt__input"
              value={prompt}
              maxLength={MAX_PROMPT}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && ready && !generating) {
                  e.preventDefault();
                  onGenerate();
                }
              }}
              placeholder="어떤 컷을 원하세요? 예) 모델이 상품을 들고 웃는 밝은 컷"
              aria-describedby={`${id}-count`}
            />
            <span id={`${id}-count`} className="prompt__count num">{prompt.length}/{MAX_PROMPT}</span>
          </div>
          <div className="prompt__chips" aria-label="예시 요청사항">
            {PROMPT_CHIPS.map((chip) => (
              <button key={chip} type="button" className="chip" onClick={() => setPrompt(chip)} title={chip}>
                <span>{chip}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="builder__foot" data-tour="generate">
        <Tooltip text={generating ? null : reason} block>
          <Button
            variant="primary"
            size="lg"
            block
            className="builder__generate"
            icon="sparkles"
            onClick={onGenerate}
            loading={generating}
            disabled={generating || !ready}
            aria-describedby={`${id}-hint`}
          >
            {generating ? 'Generating…' : 'Generate'}
          </Button>
        </Tooltip>
        <p className="builder__hint" id={`${id}-hint`}>
          {ready ? <><kbd>Ctrl</kbd> + <kbd>Enter</kbd> 로도 생성할 수 있어요</> : reason}
        </p>
      </div>
    </aside>
  );
}
