import { useId } from 'react';
import { IMAGE_TYPES, useStudioStore } from '../../store/studioStore';
import { confirmDialog } from '../../store/uiStore';
import { STATUS_LABEL } from '../../lib/format';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { ErrorState, Loader, StatusBadge, Tooltip } from '../common/Display';

const MAX_PROMPT = 1000;
/** 빠른 연출: 누르면 요청사항에 이어 붙고, 다시 누르면 빠진다 (여러 개 조합 가능) */
const PRESETS = [
  { icon: 'hand', title: '손에 들고', desc: '들고 미소 짓는 컷', text: '모델이 상품을 손에 들고 미소 짓는 느낌으로' },
  { icon: 'contrast', title: '밝게 보정', desc: '화사한 피부 톤', text: '피부 잡티를 정리하고 화면을 밝게 해줘' },
  { icon: 'cloudSun', title: '햇살 감성', desc: '따뜻한 오후 빛', text: '따뜻한 햇살이 들어오는 감성적인 분위기' },
  { icon: 'camera', title: '화이트 스튜디오', desc: '깔끔 · 선명하게', text: '깔끔한 화이트 스튜디오 배경으로 선명하게' },
];
const SEP = ', ';

function togglePreset(prompt, text) {
  const parts = prompt.split(SEP).map((p) => p.trim()).filter(Boolean);
  const next = parts.includes(text) ? parts.filter((p) => p !== text) : [...parts, text];
  return next.join(SEP);
}
const TYPE_ICON = { [IMAGE_TYPES.PRODUCT]: 'box', [IMAGE_TYPES.MODEL]: 'user' };
const TYPE_KO = { [IMAGE_TYPES.PRODUCT]: '상품', [IMAGE_TYPES.MODEL]: '모델' };

/** 선택 카드: 정사각 이미지 + 이름. 비었으면 아이콘이 있는 빈 카드 — 크기는 항상 같다 */
function Slot({ type, image, onEmptyClick }) {
  const clearSlot = useStudioStore((s) => s.clearSlot);
  const ko = TYPE_KO[type];

  if (!image) {
    return (
      <button type="button" className="slot slot--empty" onClick={() => onEmptyClick(type)} aria-label={`${ko} 이미지 선택하러 가기`}>
        <span className="slot__media">
          <span className="slot__icon" aria-hidden="true"><Icon name={TYPE_ICON[type]} size={18} /></span>
          <span className="slot__pick">{ko} 고르기</span>
        </span>
        <span className="slot__cap">
          <span className="slot__label">{ko}</span>
          <span className="slot__name">왼쪽 목록에서 선택</span>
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
      </span>
      <button type="button" className="slot__remove" onClick={remove} aria-label={`${ko} 이미지 ${image.title} 선택 해제`}>
        <Icon name="x" size={13} />
      </button>
      <span className="slot__cap">
        <span className="slot__label">{ko}</span>
        <span className="slot__name u-truncate" title={image.title}>{image.title}</span>
      </span>
    </div>
  );
}

function Preview({ generation, onRetry, product, model }) {
  const status = generation?.status;
  if (status === 'PENDING' || status === 'PROCESSING') {
    return (
      <div className="preview preview--busy" aria-busy="true">
        <Loader text="생성 중…" sub={status === 'PENDING' ? '요청을 접수했어요' : '두 이미지를 합성하고 있어요'} />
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
  // 결과가 없을 때: 고른 상품 · 모델 카드 두 장과 진행 단계 (빈 흰 상자 대신)
  const ready = !!product && !!model;
  const steps = [
    { label: '상품 고르기', done: !!product },
    { label: '모델 고르기', done: !!model },
    { label: '생성하기', done: false },
  ];
  const current = steps.findIndex((s) => !s.done);
  return (
    <div className="preview preview--empty">
      <div className="stage">
        <div className="stage__pair" aria-hidden="true">
          <span className={`stage__card stage__card--product ${product ? 'is-filled product-shot' : ''}`}>
            {product ? <img src={product.imageUrl} alt="" /> : <Icon name="box" size={20} />}
          </span>
          <span className={`stage__card stage__card--model ${model ? 'is-filled' : ''}`}>
            {model ? <img src={model.imageUrl} alt="" /> : <Icon name="user" size={20} />}
          </span>
        </div>
        <p className="stage__title">{ready ? '준비됐어요' : '여기에 광고 컷이 나타나요'}</p>
        <p className="stage__desc">{ready ? '오른쪽 아래 생성하기를 눌러 주세요' : '왼쪽에서 상품과 모델을 하나씩 골라 주세요'}</p>
        <ol className="stage__steps">
          {steps.map((s, i) => (
            <li key={s.label} className={s.done ? 'is-done' : i === current ? 'is-now' : ''}>
              <span className="stage__dot" aria-hidden="true">{s.done ? <Icon name="check" size={9} /> : i + 1}</span>
              {s.label}
            </li>
          ))}
        </ol>
      </div>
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
        <Preview generation={generation} onRetry={onRetry} product={product} model={model} />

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
              <Button variant="dark" icon="download" aria-label="다운로드" disabled={!done} loading={actions.downloading} onClick={actions.onDownload}>다운로드</Button>
            </Tooltip>
          </div>
        </div>
      </div>

      <div className="builder__scroll">
        <h2 id="builder-title" className="sr-only">광고 이미지 만들기</h2>

        {/* 상품 · 모델 */}
        <div className="builder__section builder__section--first">
          <div className="slots" data-tour="images" role="group" aria-label="선택한 이미지">
            <Slot type={IMAGE_TYPES.PRODUCT} image={product} onEmptyClick={onEmptyClick} />
            <Slot type={IMAGE_TYPES.MODEL} image={model} onEmptyClick={onEmptyClick} />
          </div>
        </div>

        <div className="builder__section" data-tour="prompt">
          <div className="composer">
            <div className="composer__head">
              <label className="composer__title" htmlFor={`${id}-prompt`}>요청사항</label>
              <span className="composer__sub">어떤 광고 컷을 원하세요?</span>
            </div>
            <textarea
              id={`${id}-prompt`}
              className="prompt__input composer__input"
              value={prompt}
              maxLength={MAX_PROMPT}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && ready && !generating) {
                  e.preventDefault();
                  onGenerate();
                }
              }}
              placeholder="분위기, 배경, 모델의 동작을 자유롭게 적어 주세요. 비워 두면 기본 연출로 만들어요."
              aria-describedby={`${id}-count`}
            />
            <div className="composer__bar">
              <span id={`${id}-count`} className="composer__count num" aria-label={`${prompt.length}자 / 최대 ${MAX_PROMPT}자`}>
                <b>{prompt.length}</b> / {MAX_PROMPT}
              </span>
              <button type="button" className="composer__clear" onClick={() => setPrompt('')} disabled={!prompt} aria-label="요청사항 지우기">
                <Icon name="eraser" size={12} />지우기
              </button>
            </div>
          </div>

          <div className="presets" role="group" aria-label="빠른 연출 (여러 개 고를 수 있어요)">
            <p className="presets__title">빠른 연출 <span>여러 개를 함께 고를 수 있어요</span></p>
            <div className="presets__grid">
              {PRESETS.map((p) => {
                const on = prompt.split(SEP).map((x) => x.trim()).includes(p.text);
                return (
                  <button
                    key={p.text}
                    type="button"
                    className={`preset ${on ? 'is-on' : ''}`}
                    aria-pressed={on}
                    title={p.text}
                    onClick={() => setPrompt(togglePreset(prompt, p.text).slice(0, MAX_PROMPT))}
                  >
                    <span className="preset__icon"><Icon name={p.icon} size={14} /></span>
                    <span className="preset__text">
                      <span className="preset__title">{p.title}</span>
                      <span className="preset__desc">{p.desc}</span>
                    </span>
                    <span className="preset__check" aria-hidden="true"><Icon name="check" size={9} /></span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="builder__foot" data-tour="generate">
        <Tooltip text={generating ? null : reason} block>
          <Button
            variant="primary"
            size="lg"
            block
            className={`builder__generate ${ready ? 'is-ready' : ''}`}
            onClick={onGenerate}
            loading={generating}
            disabled={generating || !ready}
            aria-describedby={`${id}-hint`}
          >
            {!generating && <span className="gen__icon" aria-hidden="true"><Icon name="sparkles" size={15} /></span>}
            <span className="gen__label">{generating ? '생성 중…' : '생성하기'}</span>
            {!generating && <span className="gen__kbd" aria-hidden="true">Ctrl ↵</span>}
          </Button>
        </Tooltip>
        <p className="builder__hint" id={`${id}-hint`}>
          {generating ? '보통 몇 초 걸려요' : ready ? '광고 컷 1장을 만들어요' : reason}
        </p>
      </div>
    </aside>
  );
}
