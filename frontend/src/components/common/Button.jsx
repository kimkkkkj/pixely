import { forwardRef } from 'react';
import Icon from './Icon';

/**
 * variant: primary | secondary | ghost | danger
 * size: sm(28) | md(32) | lg(40)
 */
const Button = forwardRef(function Button(
  { variant = 'secondary', size = 'md', block, icon, iconRight, loading, iconOnly, className = '', children, type = 'button', disabled, ...rest },
  ref,
) {
  const classes = [
    'btn',
    `btn--${variant}`,
    size !== 'md' && `btn--${size}`,
    block && 'btn--block',
    iconOnly && 'btn--icon',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  const iconSize = size === 'lg' ? 18 : 16;
  return (
    <button ref={ref} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <Spinner size={iconSize} /> : icon && <Icon name={icon} size={iconSize} />}
      {children}
      {iconRight && !loading && <Icon name={iconRight} size={iconSize} />}
    </button>
  );
});

export function Spinner({ size = 16, className = '' }) {
  return (
    <span className={`spinner ${className}`} aria-hidden="true">
      <Icon name="loader" size={size} />
    </span>
  );
}

export default Button;
