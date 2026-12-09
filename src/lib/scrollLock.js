let lockCount = 0;
let prevHtmlOverflow = '';
let prevBodyOverflow = '';
let prevBodyPaddingRight = '';

export function lockBodyScroll() {
  if (typeof document === 'undefined') return () => {};

  if (lockCount === 0) {
    const docEl = document.documentElement;
    const fixedNav = document.querySelector('[data-scroll-lock-fixed]');

    const bodyWidthBefore = document.body.getBoundingClientRect().width;
    const navWidthBefore = fixedNav ? fixedNav.getBoundingClientRect().width : bodyWidthBefore;

    prevHtmlOverflow = docEl.style.overflow;
    prevBodyOverflow = document.body.style.overflow;
    prevBodyPaddingRight = document.body.style.paddingRight;

    docEl.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const bodyWidthAfter = document.body.getBoundingClientRect().width;
    const navWidthAfter = fixedNav ? fixedNav.getBoundingClientRect().width : bodyWidthAfter;

    const bodyShift = Math.max(0, Math.round(bodyWidthAfter - bodyWidthBefore));
    const navShift = Math.max(0, Math.round(navWidthAfter - navWidthBefore));

    if (bodyShift > 0) {
      const currentBodyPad = Number.parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentBodyPad + bodyShift}px`;
    }
    if (navShift > 0) {
      docEl.style.setProperty('--scrollbar-comp', `${navShift}px`);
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
