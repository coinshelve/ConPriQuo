/**
 * The home page's sale line. A small quote travels the drawn sale, stop by stop, and the board
 * says what happens at each one. Pointing at a line of work shows what ConPriQuo does on it. A
 * slider lets the visitor carry the quote themselves.
 *
 * The drawing and every sentence are in the page already; this script only moves things. It
 * does nothing at all for a visitor who asks for reduced motion, except answer the slider and
 * the lines, and it stops by itself when the map is off screen, the tab is hidden, a line is
 * being pointed at, or the visitor has pressed Pause.
 *
 * There are two layouts. The wide one is a drawing, and the quote follows a path drawn in it.
 * The tall one (small screens) is a list whose rows have whatever height their words need, so
 * the quote follows a route measured from where those rows actually are.
 */

type Layout = 'wide' | 'tall';
type Point = { x: number; y: number };

/** Somewhere to travel: a length, and the point at any distance along it. */
interface Route {
  total: number;
  at(distance: number): Point;
}

interface StopInfo {
  el: HTMLElement;
  id: string;
  name: string;
  text: string;
  lanes: string[];
  handoff: boolean;
  /** Distance along the route, per layout. */
  at: Record<Layout, number>;
}

const LOOPS = 2;
const DWELL = 1900;
const SPEED = 330; // map units (or pixels, in the tall layout) per second
const LANE_NAMES: Record<string, string> = { cx: 'Oracle CX', sf: 'Salesforce', cpq: 'Oracle CPQ', erp: 'Your ERP', staff: 'IT Staffing' };
const LANE_COLORS: Record<string, string> = {
  cx: 'var(--orange)',
  sf: 'var(--cyan)',
  cpq: 'var(--magenta)',
  erp: 'var(--hair-strong)',
  staff: 'var(--ink)',
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Puts the quote in the picture, or takes it out. (The `hidden` attribute means nothing on an SVG element.) */
const show = (token: Element, shown: boolean) => token.classList.toggle('is-flying', shown);

const pathRoute = (path: SVGPathElement): Route => ({
  total: path.getTotalLength(),
  at: (distance) => path.getPointAtLength(distance),
});

/** A route through points joined by straight lines. */
function lineRoute(points: Point[]): Route {
  const sums = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    sums.push(sums[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = sums[sums.length - 1]!;
  return {
    total,
    at(distance) {
      const d = Math.min(Math.max(distance, 0), total);
      let i = 1;
      while (i < sums.length - 1 && sums[i]! < d) i++;
      const a = points[i - 1]!;
      const b = points[i]!;
      const span = sums[i]! - sums[i - 1]!;
      const t = span === 0 ? 0 : (d - sums[i - 1]!) / span;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    },
  };
}

/** The distance along a route of the point nearest to a target, looking forward from `from`. */
function nearest(route: Route, target: Point, from: number) {
  let best = from;
  let bestGap = Infinity;
  for (let d = from; d <= route.total; d += 2) {
    const p = route.at(d);
    const gap = (p.x - target.x) ** 2 + (p.y - target.y) ** 2;
    if (gap < bestGap) {
      bestGap = gap;
      best = d;
    }
  }
  return best;
}

function init(root: HTMLElement) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const svgs: Record<Layout, SVGSVGElement> = {
    wide: root.querySelector<SVGSVGElement>('[data-layout="wide"]')!,
    tall: root.querySelector<SVGSVGElement>('[data-layout="tall"]')!,
  };
  const rows = root.querySelector<HTMLElement>('[data-rows]')!;
  const board = root.querySelector<HTMLElement>('[data-board]')!;
  const nowTitle = board.querySelector<HTMLElement>('[data-now-title]')!;
  const nowText = board.querySelector<HTMLElement>('[data-now-text]')!;
  const nowWho = board.querySelector<HTMLElement>('[data-now-who]')!;
  const nowKicker = board.querySelector<HTMLElement>('[data-now-kicker]')!;
  const idleBlock = board.querySelector<HTMLElement>('[data-board-idle]')!;
  const nowBlock = board.querySelector<HTMLElement>('[data-board-now]')!;
  const pickBlock = board.querySelector<HTMLElement>('[data-board-pick]')!;
  const pickTitle = board.querySelector<HTMLElement>('[data-pick-title]')!;
  const pickText = board.querySelector<HTMLElement>('[data-pick-text]')!;
  const pickDot = board.querySelector<HTMLElement>('[data-pick-dot]')!;
  const pickLink = board.querySelector<HTMLAnchorElement>('[data-pick-link]')!;
  const pickLinkText = board.querySelector<HTMLElement>('[data-pick-link-text]')!;
  const announce = board.querySelector<HTMLElement>('[data-announce]')!;
  const controls = root.querySelector<HTMLElement>('[data-controls]')!;
  const playButton = root.querySelector<HTMLButtonElement>('[data-play]')!;
  const playLabel = root.querySelector<HTMLElement>('[data-play-label]')!;
  const slider = root.querySelector<HTMLInputElement>('[data-slider]')!;
  const pills = Array.from(root.querySelectorAll<HTMLAnchorElement>('.pill'));

  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-stop-item]'));
  const stops: StopInfo[] = items.map((el) => ({
    el,
    id: el.dataset.stopItem!,
    name: el.querySelector('.stop__name')!.textContent!.trim(),
    text: el.querySelector('.stop__text')!.textContent!.trim(),
    lanes: (el.dataset.lanes ?? '').split(' ').filter(Boolean),
    handoff: el.classList.contains('stop--handoff'),
    at: { wide: 0, tall: 0 },
  }));

  const routes: Record<Layout, Route | null> = { wide: null, tall: null };
  const totals: Record<Layout, number> = { wide: 0, tall: 0 };

  // The wide drawing never changes shape: the distance at which each stop sits is found once,
  // by walking the path and keeping the point nearest to the stop.
  const measureWide = () => {
    const route = pathRoute(svgs.wide.querySelector<SVGPathElement>('[data-route]')!);
    routes.wide = route;
    totals.wide = route.total;
    let from = 0;
    stops.forEach((stop) => {
      from = nearest(route, { x: Number(stop.el.dataset.x), y: Number(stop.el.dataset.y) }, from);
      stop.at.wide = from;
    });
    const trail = svgs.wide.querySelector<SVGPathElement>('[data-trail]')!;
    trail.style.strokeDasharray = `${route.total}`;
    trail.style.strokeDashoffset = `${route.total}`;
  };

  // The tall list changes height with the width of the screen and the size of the type, so its
  // route is measured from where the rows are: down each line of work, across at a handoff.
  const measureTall = () => {
    const base = rows.getBoundingClientRect();
    const center = (el: Element): Point => {
      const box = el.getBoundingClientRect();
      return { x: box.left - base.left + box.width / 2, y: box.top - base.top + box.height / 2 };
    };
    const anchors = stops.map((stop) => center(stop.el.querySelector('.node, .stop__badge')!));
    const points: Point[] = [];
    anchors.forEach((point, i) => {
      if (i === 0) points.push({ x: point.x, y: Math.max(0, point.y - 44) });
      if (stops[i]!.handoff) {
        const before = anchors[i - 1];
        const after = anchors[i + 1];
        if (before) points.push({ x: before.x, y: point.y });
        points.push(point);
        if (after) points.push({ x: after.x, y: point.y });
      } else {
        points.push(point);
      }
    });
    const route = lineRoute(points);
    routes.tall = route;
    totals.tall = route.total;
    let from = 0;
    stops.forEach((stop, i) => {
      from = nearest(route, anchors[i]!, from);
      stop.at.tall = from;
    });
  };

  const currentLayout = (): Layout => (getComputedStyle(svgs.wide).display === 'none' ? 'tall' : 'wide');
  let layout = currentLayout();
  measureWide();
  if (layout === 'tall') measureTall();

  const route = () => routes[layout]!;
  const token = () => svgs[layout].querySelector<SVGGElement>('[data-token]')!;
  const trail = () => svgs[layout].querySelector<SVGPathElement>('[data-trail]');

  // ---- state ----------------------------------------------------------------------------
  let progress = 0; // distance along the route, in the current layout
  let current = -1; // index of the stop the quote is at, or -1
  let userPaused = false;
  let previewing = false;
  let visible = false;
  let finished = false;
  let scrubbed = false;
  let runId = 0;

  const setMode = (mode: 'idle' | 'now' | 'pick') => {
    board.dataset.mode = mode;
    idleBlock.hidden = mode !== 'idle';
    nowBlock.hidden = mode !== 'now';
    pickBlock.hidden = mode !== 'pick';
  };

  const setStopStates = (index: number) => {
    stops.forEach((stop, i) => {
      const on = i === index;
      const done = index >= 0 && i < index;
      stop.el.classList.toggle('is-on', on);
      root.querySelectorAll<Element>(`[data-stop="${stop.id}"]`).forEach((shape) => {
        shape.classList.toggle('is-on', on);
        shape.classList.toggle('is-done', done);
      });
    });
  };

  const showNow = (index: number) => {
    const stop = stops[index];
    if (!stop) return;
    nowKicker.textContent = stop.handoff ? 'A handoff' : 'Now at';
    nowTitle.textContent = stop.name;
    nowText.textContent = stop.text;
    nowWho.replaceChildren(
      ...stop.lanes.map((lane) => {
        const span = document.createElement('span');
        span.style.setProperty('--c', LANE_COLORS[lane] ?? 'var(--ink)');
        const dot = document.createElement('i');
        span.append(dot, document.createTextNode(LANE_NAMES[lane] ?? lane));
        return span;
      }),
    );
    slider.setAttribute('aria-valuetext', stop.name);
    slider.value = String(index);
    slider.style.setProperty('--fill', `${(index / (stops.length - 1)) * 100}%`);
  };

  const arrive = (index: number) => {
    if (index === current) return;
    current = index;
    setStopStates(index);
    // the board follows the quote, unless the visitor is pointing at a line
    if (!previewing) setMode('now');
    showNow(index);
  };

  const place = (distance: number) => {
    progress = distance;
    const p = route().at(distance);
    token().setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    const line = trail();
    if (line) line.style.strokeDashoffset = `${totals[layout] - distance}`;
  };

  const reset = () => {
    current = -1;
    finished = false;
    setStopStates(-1);
    show(token(), false);
    const line = trail();
    if (line) line.style.strokeDashoffset = `${totals[layout]}`;
    setMode(previewing ? 'pick' : 'idle');
  };

  // In the tall list the quote can be far below the screen. It waits until it is in view.
  const quoteOffscreen = () => {
    if (layout !== 'tall' || !routes.tall) return false;
    const y = rows.getBoundingClientRect().top + routes.tall.at(progress).y;
    return y < 72 || y > window.innerHeight - 24;
  };

  const paused = () => userPaused || previewing || !visible || document.hidden || reduce.matches || quoteOffscreen();

  const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  /** Waits while the run is paused. Returns false when this run has been replaced. */
  const gate = async (id: number) => {
    while (id === runId && paused()) await sleep(120);
    return id === runId;
  };

  /** Moves the quote along the route, pausing when asked to. */
  const travel = async (id: number, from: number, to: number, speed = SPEED) => {
    const duration = Math.min(1700, Math.max(520, (Math.abs(to - from) / speed) * 1000));
    let elapsed = 0;
    let last = performance.now();
    while (elapsed < duration) {
      if (!(await gate(id))) return false;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const now = performance.now();
      elapsed += Math.min(now - last, 64);
      last = now;
      place(from + (to - from) * ease(Math.min(1, elapsed / duration)));
    }
    return id === runId;
  };

  /** Plays the journey. `startAt` carries on from a stop the quote is already at. */
  const run = async (startAt = -1) => {
    const id = ++runId;
    finished = false;
    for (let loop = 0; loop < LOOPS; loop++) {
      if (!(await gate(id))) return;
      let first = 0;
      if (loop === 0 && startAt >= 0) {
        first = startAt + 1;
      } else {
        reset();
        show(token(), true);
        place(0);
        // the quote enters from the start of the line, up to the first stop
        if (!(await travel(id, 0, stops[0]!.at[layout], 260))) return;
      }
      for (let i = first; i < stops.length; i++) {
        if (i > 0) {
          const from = i === first && startAt >= 0 && loop === 0 ? stops[startAt]!.at[layout] : stops[i - 1]!.at[layout];
          if (!(await travel(id, from, stops[i]!.at[layout]))) return;
        }
        arrive(i);
        // a stop is read, not passed: the dwell is longer at a handoff, where the sentence is longest
        let waited = 0;
        const dwell = stops[i]!.handoff ? DWELL + 300 : DWELL;
        while (waited < dwell) {
          if (!(await gate(id))) return;
          await sleep(100);
          waited += 100;
        }
      }
      // the line ends at the service request: a short beat, then the quote starts again
      await sleep(600);
    }
    if (id !== runId) return;
    finished = true;
    reset();
    playButton.dataset.state = 'play';
    playLabel.textContent = 'Replay';
    userPaused = false;
    scrubbed = false;
  };

  // ---- the slider: the visitor carries the quote ----------------------------------------
  const goTo = async (index: number) => {
    runId++;
    const id = runId;
    show(token(), true);
    const target = stops[index]!.at[layout];
    if (reduce.matches) {
      place(target);
    } else {
      const from = progress;
      let elapsed = 0;
      let last = performance.now();
      const duration = Math.min(900, Math.max(260, (Math.abs(target - from) / 900) * 1000));
      while (elapsed < duration) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        if (id !== runId) return;
        const now = performance.now();
        elapsed += Math.min(now - last, 64);
        last = now;
        place(from + (target - from) * ease(Math.min(1, elapsed / duration)));
      }
      place(target);
    }
    // everything up to this stop is lit
    arrive(index);
  };

  slider.addEventListener('input', () => {
    userPaused = true;
    scrubbed = true;
    if (!reduce.matches) labelPlay(false);
    const index = Number(slider.value);
    slider.style.setProperty('--fill', `${(index / (stops.length - 1)) * 100}%`);
    setMode(previewing ? 'pick' : 'now');
    showNow(index);
    void goTo(index);
  });

  const labelPlay = (playing: boolean) => {
    playButton.dataset.state = playing ? 'pause' : 'play';
    playLabel.textContent = playing ? 'Pause' : 'Play';
  };

  playButton.addEventListener('click', () => {
    if (reduce.matches) {
      // nothing plays for this visitor: the button steps to the next stop instead
      const next = (current + 1) % stops.length;
      setMode(previewing ? 'pick' : 'now');
      showNow(next);
      void goTo(next);
      return;
    }
    if (finished || runId === 0) {
      userPaused = false;
      labelPlay(true);
      void run();
      return;
    }
    userPaused = !userPaused;
    labelPlay(!userPaused);
    // after the visitor has carried the quote themselves, Play carries on from where it is
    if (!userPaused && scrubbed) {
      scrubbed = false;
      void run(current);
    }
  });

  // ---- the lines of work -----------------------------------------------------------------
  const preview = (pill: HTMLAnchorElement) => {
    const lane = pill.dataset.lane!;
    root.dataset.line = lane;
    previewing = true;
    pickTitle.textContent = pill.dataset.title ?? '';
    pickText.textContent = pill.dataset.text ?? '';
    pickDot.style.setProperty('--dot', LANE_COLORS[lane] ?? 'var(--ink)');
    pickLink.href = pill.href;
    pickLinkText.textContent = pill.dataset.link ?? 'Read more';
    setMode('pick');
    announce.textContent = `${pill.dataset.title}: ${pill.dataset.text}`;
  };

  const clearPreview = () => {
    if (!previewing) return;
    previewing = false;
    delete root.dataset.line;
    announce.textContent = '';
    setMode(current >= 0 ? 'now' : 'idle');
  };

  pills.forEach((pill) => {
    pill.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') preview(pill);
    });
    pill.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
        if (!pill.matches(':focus-visible') && !pickBlock.contains(document.activeElement)) clearPreview();
      }
    });
    pill.addEventListener('focus', () => preview(pill));
    // A backward Tab from a pill lands on the board's own link first, which keeps the preview open.
    pill.addEventListener('blur', (event) => {
      if (!pickBlock.contains(event.relatedTarget as Node | null)) clearPreview();
    });
    // A tap shows what the line is. The link follows on the next tap, or from the board.
    pill.addEventListener('click', (event) => {
      const touch = (event as PointerEvent).pointerType === 'touch';
      if (touch && root.dataset.line !== pill.dataset.lane) {
        event.preventDefault();
        preview(pill);
      }
    });
  });
  // Focus leaving the board's link for anything but a pill puts the board back.
  const pillList = root.querySelector<HTMLElement>('.sale__pills')!;
  pickBlock.addEventListener('focusout', (event) => {
    const next = event.relatedTarget as Node | null;
    if (next && (pickBlock.contains(next) || pillList.contains(next))) return;
    clearPreview();
  });
  // A tap anywhere else puts the board back.
  document.addEventListener('pointerdown', (event) => {
    if (!previewing) return;
    const target = event.target as Node;
    if (!root.querySelector('.sale__pills')!.contains(target) && !pickBlock.contains(target)) clearPreview();
  });

  // In the list the board sits in the flow with the pills and the controls under it, and its height
  // follows its words. It is held at the height of its tallest state, measured on a hidden copy, so
  // that nothing under it moves while the quote travels or a line is pointed at.
  const reserveBoard = (next: Layout) => {
    board.style.minHeight = '';
    if (next !== 'tall') return;
    const probe = board.cloneNode(true) as HTMLElement;
    probe.removeAttribute('data-board');
    probe.setAttribute('aria-hidden', 'true');
    probe.inert = true;
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.minHeight = '0';
    board.after(probe);
    const part = (name: string) => probe.querySelector<HTMLElement>(`[${name}]`)!;
    const blocks = { idle: part('data-board-idle'), now: part('data-board-now'), pick: part('data-board-pick') };
    const reveal = (which: keyof typeof blocks) => {
      probe.dataset.mode = which;
      (Object.keys(blocks) as (keyof typeof blocks)[]).forEach((key) => (blocks[key].hidden = key !== which));
      return probe.getBoundingClientRect().height;
    };
    let tallest = reveal('idle');
    stops.forEach((stop) => {
      part('data-now-title').textContent = stop.name;
      part('data-now-text').textContent = stop.text;
      part('data-now-who').replaceChildren(
        ...stop.lanes.map((lane) => {
          const span = document.createElement('span');
          span.append(document.createElement('i'), document.createTextNode(LANE_NAMES[lane] ?? lane));
          return span;
        }),
      );
      tallest = Math.max(tallest, reveal('now'));
    });
    pills.forEach((pill) => {
      part('data-pick-title').textContent = pill.dataset.title ?? '';
      part('data-pick-text').textContent = pill.dataset.text ?? '';
      part('data-pick-link-text').textContent = pill.dataset.link ?? '';
      tallest = Math.max(tallest, reveal('pick'));
    });
    probe.remove();
    board.style.minHeight = `${Math.ceil(tallest)}px`;
  };

  // ---- visibility, layout --------------------------------------------------------------
  // The tall list is far taller than the screen, so it counts as in view with much less of it showing.
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1]!;
      visible = entry.isIntersecting && entry.intersectionRatio >= (layout === 'wide' ? 0.4 : 0.06);
      if (visible && runId === 0 && !reduce.matches && !userPaused) {
        // the first run begins a moment after the map comes into view
        setTimeout(() => {
          if (runId === 0 && visible && !reduce.matches) void run();
        }, 900);
      }
    },
    { threshold: [0, 0.06, 0.4, 0.7] },
  ).observe(root.querySelector('.sale__canvas')!);

  const relayout = () => {
    const next = currentLayout();
    reserveBoard(next);
    const ratio = totals[layout] ? progress / totals[layout] : 0;
    if (next === 'tall') measureTall();
    if (next === layout) {
      // the rows may now wrap differently: keep the quote where it was along the line
      if (next === 'tall' && current >= 0 && token().classList.contains('is-flying')) place(ratio * totals.tall);
      return;
    }
    show(token(), false);
    layout = next;
    if (current >= 0) {
      show(token(), true);
      place(stops[current]!.at[layout]);
    }
  };
  window.addEventListener('resize', relayout);
  new ResizeObserver(relayout).observe(rows);
  void document.fonts?.ready.then(relayout);

  reduce.addEventListener('change', () => {
    if (reduce.matches) {
      runId++;
      reset();
      setMode('idle');
    }
  });

  // The script has taken over: show what only it can do.
  controls.hidden = false;
  root.classList.add('has-controls');
  root.querySelectorAll<HTMLElement>('[data-js]').forEach((el) => (el.hidden = false));
  slider.style.setProperty('--fill', '0%');
  if (reduce.matches) {
    playLabel.textContent = 'Next stop';
    playButton.dataset.state = 'play';
    userPaused = true;
  }
}

const root = document.querySelector<HTMLElement>('[data-saleline]');
if (root) {
  try {
    init(root);
  } catch (error) {
    // The map is complete without the script: a failure here leaves it as it is.
    console.warn('The sale line could not start.', error);
  }
}
