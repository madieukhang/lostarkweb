import { Check, Minus } from 'lucide-react';
import { useEffect, useRef } from 'react';

export default function SyncCheckbox({
  checked = false,
  indeterminate = false,
  disabled = false,
  tone = 'violet',
  size = 'md',
  standalone = false,
  onChange,
  ariaLabel,
  title,
  className = '',
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = Boolean(indeterminate) && !checked;
    }
  }, [checked, indeterminate]);

  const visualState = checked ? 'checked' : indeterminate ? 'indeterminate' : 'unchecked';
  const boxSizeClass = size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';
  const iconSizeClass = size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3';

  const content = (
    <>
      <input
        ref={inputRef}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        aria-label={ariaLabel}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        data-state={visualState}
        data-tone={tone}
        data-disabled={disabled ? 'true' : 'false'}
        className={`admin-sync-cb ${boxSizeClass}`}
      >
        {checked ? (
          <Check className={`admin-sync-cb-glyph ${iconSizeClass}`} strokeWidth={3.2} />
        ) : indeterminate ? (
          <Minus className={`admin-sync-cb-glyph ${iconSizeClass}`} strokeWidth={3.2} />
        ) : null}
      </span>
    </>
  );

  if (standalone) {
    return (
      <label
        title={title}
        className={`admin-sync-cb-wrap ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${className}`}
      >
        {content}
      </label>
    );
  }

  return (
    <span
      title={title}
      className={`admin-sync-cb-wrap ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${className}`}
    >
      {content}
    </span>
  );
}
