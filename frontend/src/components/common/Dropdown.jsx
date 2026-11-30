import { useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon';

/**
 * 드롭다운 메뉴. trigger 는 (props) => <button {...props}/> 형태의 렌더 함수.
 * items: [{ label, icon?, onSelect, danger? } | { divider: true } | { header: ReactNode }]
 */
export default function Dropdown({ trigger, items, align = 'end', label }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        rootRef.current?.querySelector('[aria-haspopup]')?.focus();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const list = [...rootRef.current.querySelectorAll('[role="menuitem"]')];
        const idx = list.indexOf(document.activeElement);
        const next = e.key === 'ArrowDown' ? (idx + 1) % list.length : (idx - 1 + list.length) % list.length;
        list[next]?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    rootRef.current?.querySelector('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="dropdown" ref={rootRef}>
      {trigger({
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': open ? menuId : undefined,
        onClick: () => setOpen((v) => !v),
      })}
      {open && (
        <div id={menuId} className={`dropdown__menu dropdown__menu--${align}`} role="menu" aria-label={label}>
          {items.map((item, i) => {
            if (item.divider) return <div key={`d-${i}`} className="dropdown__divider" role="separator" />;
            if (item.header) return <div key={`h-${i}`} className="dropdown__header">{item.header}</div>;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={`dropdown__item ${item.danger ? 'is-danger' : ''}`}
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
              >
                {item.icon && <Icon name={item.icon} size={16} />}
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
