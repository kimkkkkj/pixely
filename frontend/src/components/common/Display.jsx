import logoFull from '../../assets/brand/logo.gif';
import Button, { Spinner } from './Button';
import Icon from './Icon';
import { withBase } from '../../lib/base';

export function Card({ as: Tag = 'div', pad = true, className = '', children, ...rest }) {
  return (
    <Tag className={`card ${pad ? 'card--pad' : ''} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

function useArrowKeys(options, value, onChange, idPrefix) {
  return (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const idx = options.findIndex((o) => o.value === value);
    const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length;
    onChange(options[next].value);
    document.getElementById(`${idPrefix}-${options[next].value}`)?.focus();
  };
}

/** 밑줄형 대문자 탭 (PACKAGES / INVOICES / HISTORY). role=tablist 또는 radiogroup */
export function Tabs({ options, value, onChange, label, idPrefix = 'tab', role = 'tablist', block }) {
  const isTabs = role === 'tablist';
  const onKeyDown = useArrowKeys(options, value, onChange, idPrefix);
  return (
    <div className={`tabs ${block ? 'tabs--block' : ''}`} role={role} aria-label={label} onKeyDown={onKeyDown}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            id={`${idPrefix}-${o.value}`}
            type="button"
            role={isTabs ? 'tab' : 'radio'}
            className="tabs__item"
            aria-selected={isTabs ? active : undefined}
            aria-checked={isTabs ? undefined : active}
            aria-controls={isTabs ? `${idPrefix}-panel` : undefined}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
          >
            {o.icon && <Icon name={o.icon} size={16} />}
            {o.label}
            {o.count != null && <span className="tabs__count num">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** 알약형 세그먼트 컨트롤 (정렬 · 종류 토글) */
export function SegmentedControl({ options, value, onChange, label, idPrefix = 'seg', role = 'tablist', size = 'md', block = true }) {
  const isTabs = role === 'tablist';
  const onKeyDown = useArrowKeys(options, value, onChange, idPrefix);
  return (
    <div className={`segmented ${size === 'sm' ? 'segmented--sm' : ''} ${block ? 'segmented--block' : ''}`} role={role} aria-label={label} onKeyDown={onKeyDown}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            id={`${idPrefix}-${o.value}`}
            type="button"
            role={isTabs ? 'tab' : 'radio'}
            className="segmented__item"
            aria-selected={isTabs ? active : undefined}
            aria-checked={isTabs ? undefined : active}
            aria-controls={isTabs ? `${idPrefix}-panel` : undefined}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
          >
            {o.icon && <Icon name={o.icon} size={14} />}
            {o.label}
            {o.count != null && <span className="segmented__count num">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** 접이식 섹션 — 대문자 라벨 헤더 */
export function PanelSection({ title, meta, open, onToggle, children, id }) {
  return (
    <section className={`psection ${open ? 'is-open' : ''}`} aria-labelledby={`${id}-title`}>
      <h3 className="psection__head">
        <button type="button" id={`${id}-title`} className="psection__toggle" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle}>
          <span>{title}</span>
          {meta && <span className="psection__meta num">{meta}</span>}
          <Icon name="chevronDown" size={14} className="psection__chev" />
        </button>
      </h3>
      <div id={`${id}-body`} className="psection__body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}

/** 다크 툴팁: 비활성 버튼도 감싸서 이유를 보여줄 수 있다 */
export function Tooltip({ text, children, placement = 'top', block, className = '' }) {
  if (!text) return children;
  return (
    <span className={`tooltip-wrap ${block ? 'tooltip-wrap--block' : ''} ${className}`} data-placement={placement}>
      {children}
      <span className="tooltip" role="tooltip">{text}</span>
    </span>
  );
}

export function Skeleton({ width = '100%', height = 16, radius, className = '', style }) {
  return (
    <div className={`skeleton ${className}`} style={{ width, height, borderRadius: radius, ...style }} aria-hidden="true" />
  );
}

export function EmptyState({ icon = 'image', title, description, action, compact }) {
  return (
    <div className={`state ${compact ? 'state--compact' : ''}`}>
      <div className="state__icon"><Icon name={icon} size={22} /></div>
      <p className="state__title">{title}</p>
      {description && <p className="state__desc">{description}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title = '불러오지 못했어요', description, onRetry, compact }) {
  return (
    <div className={`state state--error ${compact ? 'state--compact' : ''}`} role="alert">
      <div className="state__icon"><Icon name="alert" size={22} /></div>
      <p className="state__title">{title}</p>
      {description && <p className="state__desc">{description}</p>}
      {onRetry && (
        <Button size="sm" variant="secondary" icon="refresh" onClick={onRetry}>
          다시 시도
        </Button>
      )}
    </div>
  );
}

/** 상태: 점 + 굵은 라벨. pill 이면 솔리드 알약 */
export function StatusBadge({ status, children, pill }) {
  return (
    <span className={`badge badge--${String(status).toLowerCase()} ${pill ? 'badge--pill' : ''}`}>
      <span className="badge__dot" aria-hidden="true" />
      {children}
    </span>
  );
}

export function Loader({ text = '불러오는 중…', sub }) {
  return (
    <div className="loader" role="status" aria-live="polite">
      <Spinner size={24} />
      <p className="loader__text">{text}</p>
      {sub && <p className="loader__sub">{sub}</p>}
    </div>
  );
}

/** variant: full(워드마크) | mark(심볼만) */
export function Logo({ height = 20, variant = 'full', className = '' }) {
  if (variant === 'mark') {
    return (
      <span className={`logo ${className}`}>
        <img src={withBase('/icons/icon-512.png')} alt="Pixely" width={height} height={height} style={{ borderRadius: '22%' }} />
      </span>
    );
  }
  return (
    <span className={`logo ${className}`}>
      <img src={logoFull} alt="Pixely" height={height} style={{ height, width: 'auto' }} />
    </span>
  );
}
