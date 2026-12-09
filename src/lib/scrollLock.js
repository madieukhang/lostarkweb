let lockCount = 0;
let prevHtmlOverflow = '';
let prevBodyOverflow = '';
let prevBodyPaddingRight = '';

export function lockBodyScroll() {
  if (typeof document === 'undefined') return () => {};

  if (lockCount === 0) {
    const docEl = document.documentElement;
    const widthBefore = docEl.clientWidth;

    prevHtmlOverflow = docEl.style.overflow;
    prevBodyOverflow = document.body.style.overflow;
    prevBodyPaddingRight = document.body.style.paddingRight;

    docEl.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const widthAfter = docEl.clientWidth;
    const shiftPx = Math.max(0, widthAfter - widthBefore);
    if (shiftPx > 0) {
      const currentBodyPad = Number.parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentBodyPad + shiftPx}px`;
      docEl.style.setProperty('--scrollbar-comp', `${shiftPx}px`);
    }
  }

  lockCount += 1;
  let released = false;

  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);

    if (lockCount === 0) {
      const docEl = document.documentElement;
      docEl.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      docEl.style.removeProperty('--scrollbar-comp');
    }
  };
}
