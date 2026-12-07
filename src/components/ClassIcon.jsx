import { useState } from 'react';
import { getClassIconUrl, getClassName } from '../lib/classes';

export default function ClassIcon({ classId, size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!classId || failed) return null;

  const label = getClassName(classId);
  const sizeClass = size === 'sm' ? 'h-[18px] w-[18px]' : 'h-[22px] w-[22px]';

  return (
    <img
      src={getClassIconUrl(classId)}
      alt={label}
      title={label}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${sizeClass} inline-block shrink-0 rounded-sm object-contain ${className}`}
    />
  );
}
