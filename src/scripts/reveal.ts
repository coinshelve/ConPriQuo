/**
 * Things that come into view with a short, quiet motion: a rule is drawn, a block settles
 * into place. An element opts in with `data-reveal`. It is shown in full from the start for
 * a visitor who asks for reduced motion, when there is no IntersectionObserver, and before
 * this script has run, so nothing is ever left hidden by it.
 */
export function initReveal() {
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
  if (items.length === 0) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches || !('IntersectionObserver' in window)) {
    items.forEach((item) => item.classList.add('is-in'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.08 },
  );

  // What is already on screen is in place from the first frame, so the page never flickers.
  const fold = window.innerHeight * 0.92;
  const waiting: HTMLElement[] = [];
  for (const item of items) {
    const box = item.getBoundingClientRect();
    if (box.top < fold && box.bottom > 0) item.classList.add('is-in');
    else waiting.push(item);
  }
  document.documentElement.classList.add('js-ready');
  waiting.forEach((item) => observer.observe(item));

  // A page opened part way down (a link to an anchor, a reload) must not leave the sections above it hidden.
  window.addEventListener(
    'load',
    () => {
      for (const item of waiting) if (item.getBoundingClientRect().top < 0) item.classList.add('is-in');
    },
    { once: true },
  );
}
