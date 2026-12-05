/**
 * On a narrow screen the strip of sibling pages under a service's masthead scrolls
 * sideways. Start it with the current page in view, so the visitor can see where they are.
 * Without this the strip still works; it just starts at its left edge.
 */
export function initSubnav() {
  const strip = document.querySelector<HTMLElement>('.subnav ul');
  const current = strip?.querySelector<HTMLElement>('[aria-current="page"]');
  if (!strip || !current || strip.scrollWidth <= strip.clientWidth) return;
  const offset = current.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft;
  strip.scrollLeft = Math.max(0, offset - (strip.clientWidth - current.offsetWidth) / 2);
}

/**
 * The small-screen menu is a native <details> element, so it opens and closes without
 * any script. This only adds what a disclosure does not do by itself: it closes when a
 * link is chosen, on Escape, and when the visitor moves on to something else.
 */
export function initChrome() {
  const header = document.querySelector<HTMLElement>('[data-header]');
  const menu = document.querySelector<HTMLDetailsElement>('[data-menu]');
  if (!header || !menu) return;

  const close = (returnFocus = false) => {
    menu.open = false;
    if (returnFocus) menu.querySelector('summary')?.focus();
  };
  const inside = (node: EventTarget | null) => node instanceof Node && header.contains(node);

  menu.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('a')) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    // Focus goes back to the button only when closing would otherwise strand it inside
    // the hidden panel. Elsewhere on the page it stays where the visitor put it.
    close(menu.contains(document.activeElement));
  });
  document.addEventListener('pointerdown', (event) => {
    if (menu.open && !inside(event.target)) close();
  });
  header.addEventListener('focusout', (event) => {
    // A null relatedTarget is the window losing focus, which should not close anything.
    if (menu.open && event.relatedTarget && !inside(event.relatedTarget)) close();
  });
  // Leaving the small-screen layout closes the panel so it cannot be stranded open.
  window.matchMedia('(min-width: 72.01rem)').addEventListener('change', (event) => {
    if (event.matches) close();
  });
}
