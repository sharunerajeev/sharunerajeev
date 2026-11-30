import { scroll, spring } from 'motion';
import { animate } from 'motion/mini';
import { mountCardGlow } from './card-glow';

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const uiSpring = { type: spring, stiffness: 315, damping: 27 };
const pointerMotion = matchMedia(
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
);

// The head script applies the saved appearance before paint. This control keeps it in sync.
function initializeTheme() {
  const themeButton = document.querySelector<HTMLButtonElement>('#theme');
  const themeIcon = themeButton?.querySelector('use');
  const themeStatus = document.querySelector('#theme-status');
  const appearances = [
    { value: 'system', name: 'System', icon: 'system' },
    { value: 'light', name: 'Light', icon: 'sun' },
    { value: 'dark', name: 'Dark', icon: 'moon' },
  ];

  if (!themeButton || !themeIcon) return;

  const iconFile = themeIcon.getAttribute('href')?.split('#')[0];
  let selected = Math.max(
    0,
    appearances.findIndex(({ value }) => value === root.dataset.theme)
  );

  const renderTheme = () => {
    const current = appearances[selected];
    const next = appearances[(selected + 1) % appearances.length];
    const label = `Appearance is ${current.name}. Switch to ${next.name}.`;
    if (iconFile) themeIcon.setAttribute('href', `${iconFile}#${current.icon}`);
    themeButton.setAttribute('aria-label', label);
    themeButton.title = label;
  };

  renderTheme();
  themeButton.hidden = false;
  themeButton.addEventListener('click', () => {
    selected = (selected + 1) % appearances.length;
    const { value, name } = appearances[selected];

    if (value === 'system') {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = value;
    }

    try {
      localStorage.setItem('portfolio-theme', value);
    } catch {
      // The selected theme still applies to the current page.
    }
    renderTheme();
    if (!reducedMotion.matches && themeIcon.parentElement) {
      animate(
        themeIcon.parentElement,
        { opacity: [0.45, 1], transform: ['rotate(-23deg) scale(0.76)', 'rotate(0deg) scale(1)'] },
        { ...uiSpring, opacity: { duration: 0.18 } }
      );
    }
    if (themeStatus) themeStatus.textContent = `${name} appearance selected.`;
  });
}

// Keep the responsive menu, docked header, and current-section state coordinated.
function initializeHeader() {
  const header = document.querySelector<HTMLElement>('.site-header');
  const nav = header?.querySelector<HTMLElement>('.site-nav');
  const menuButton = header?.querySelector<HTMLButtonElement>('.menu-toggle');

  if (!header || !nav || !menuButton) return;

  const sections = Array.from(header.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')).flatMap(
    (link) => {
      const section = document.getElementById(link.hash.slice(1));
      return section ? [{ link, section }] : [];
    }
  );
  const compact = matchMedia('(max-width: 900px)');
  const menuIcon = menuButton.querySelector('use');
  const iconFile = menuIcon?.getAttribute('href')?.split('#')[0];
  const setMenu = (open: boolean) => {
    header.dataset.menu = open ? 'open' : 'closed';
    nav.inert = compact.matches && !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    if (iconFile) menuIcon?.setAttribute('href', `${iconFile}#${open ? 'close' : 'menu'}`);
  };

  menuButton.hidden = false;
  setMenu(false);
  menuButton.addEventListener('click', () => setMenu(header.dataset.menu !== 'open'));
  compact.addEventListener('change', () => {
    if (compact.matches && nav.contains(document.activeElement)) menuButton.focus();
    setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && header.dataset.menu === 'open') {
      menuButton.focus();
      setMenu(false);
    }
  });
  document.addEventListener('pointerdown', (event) => {
    if (header.dataset.menu === 'open' && !header.contains(event.target as Node)) {
      setMenu(false);
    }
  });

  const scrolling = document.scrollingElement ?? root;
  let activeLink = header.querySelector('a[aria-current]');
  let anchorPosition = scrolling.scrollTop;
  let anchor = sections.find(({ link }) => link.hash === location.hash);
  let frame = 0;

  const update = () => {
    frame = 0;
    const scrolled = scrolling.scrollTop;
    const limit = Math.max(0, scrolling.scrollHeight - root.clientHeight);
    const atEnd = limit > 0 && limit - scrolled <= 2;

    // At the bottom of the page, short sections may share a scroll position. Keep
    // the explicit destination selected until the visitor scrolls again.
    if (Math.abs(scrolled - anchorPosition) > 6) anchor = undefined;
    header.toggleAttribute('data-scrolled', scrolled > 12);
    const line = header.getBoundingClientRect().bottom + 44;
    const current =
      anchor ??
      (atEnd ? sections.at(-1) : undefined) ??
      sections.findLast(({ section }) => section.getBoundingClientRect().top <= line) ??
      sections[0];
    if (!current || current.link === activeLink) return;

    activeLink?.removeAttribute('aria-current');
    current.link.setAttribute('aria-current', 'location');
    activeLink = current.link;

    if (nav.contains(current.link) && !nav.inert && !reducedMotion.matches) {
      animate(current.link, { transform: ['scale(0.94)', 'scale(1)'] }, uiSpring);
    }
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const selectHash = () => {
    anchor = sections.find(({ link }) => link.hash === location.hash);
    anchorPosition = scrolling.scrollTop;
    schedule();
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('hashchange', selectHash);
  window.addEventListener('pageshow', selectHash);
  header.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;
    if (link.hash === location.hash) requestAnimationFrame(selectHash);
    if (header.dataset.menu === 'open') {
      setMenu(false);

      if (event.detail === 0) {
        const section = sections.find((item) => item.link === link)?.section;
        if (section) {
          section.tabIndex = -1;
          requestAnimationFrame(() => section.focus({ preventScroll: true }));
        }
      }
    }
  });
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.body);
  schedule();
}

// Load the WebGL enhancement only when the portrait is visible and motion is allowed.
function initializeHeroScene() {
  const heroStage = document.querySelector<HTMLElement>('.hero-visual');
  const heroCanvas = heroStage?.querySelector('canvas');

  if (
    !heroStage ||
    !heroCanvas ||
    !('IntersectionObserver' in window) ||
    !('ResizeObserver' in window)
  )
    return;

  let visible = false;
  const loadScene = async () => {
    if (!visible || reducedMotion.matches) return;

    observer.disconnect();
    reducedMotion.removeEventListener('change', loadScene);

    try {
      const context = heroCanvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
      if (!context) return;

      const { mountHeroScene } = await import('./hero-scene');
      mountHeroScene(heroStage, heroCanvas, context, reducedMotion);
    } catch {
      // The CSS orbit remains available if WebGL or the scene module fails.
    }
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    void loadScene();
  });
  observer.observe(heroStage);
  reducedMotion.addEventListener('change', loadScene);
}

// Animate the visible headline once and restore its static copy when motion is disabled.
function initializeTypewriter() {
  const heroType = document.querySelector<HTMLElement>('#hero-type-text');

  if (!heroType || reducedMotion.matches) return;

  const first = heroType.textContent ?? '';
  const phrases = [first, 'With applied AI.', first];
  const frames = phrases.flatMap((phrase, index) =>
    Array.from({ length: phrase.length + 1 }, (_, length) => ({
      text: phrase.slice(0, length),
      delay: length === phrase.length && index < phrases.length - 1 ? 980 : 42,
    }))
  );
  let frameIndex = 0;
  let timer = 0;

  const finishTyping = () => {
    clearTimeout(timer);
    heroType.textContent = first;
    heroType.removeAttribute('data-typing');
    reducedMotion.removeEventListener('change', finishTyping);
  };

  const typeNext = () => {
    const frame = frames[frameIndex++];
    if (reducedMotion.matches || !frame) return finishTyping();

    heroType.dataset.typing = '';
    heroType.textContent = frame.text;
    timer = window.setTimeout(typeNext, frame.delay);
  };

  reducedMotion.addEventListener('change', finishTyping);
  typeNext();
}

// Scroll-linked effects enhance headings and background shapes. Clearing them restores the static layout.
function initializeScrollEffects() {
  const ambient = document.querySelector<HTMLElement>('.ambient-backdrop');
  const headings = document.querySelectorAll<HTMLElement>(
    '.section-heading, .contact > div:first-child'
  );
  let clearScrollEffects: (() => void) | undefined;

  function syncScrollEffects() {
    clearScrollEffects?.();
    if (reducedMotion.matches) return;

    const stops = [...headings].map((heading) =>
      scroll(
        (progress) => {
          const position = Math.max(0, Math.min(1, progress));
          heading.style.setProperty('--heading-shift', `${(0.5 - position) * 30}px`);
          heading.style.setProperty(
            '--heading-opacity',
            String(0.78 + Math.sin(position * Math.PI) * 0.22)
          );
        },
        { target: heading, offset: ['start end', 'end start'] }
      )
    );
    if (ambient) {
      stops.push(
        scroll((progress) => ambient.style.setProperty('--ambient-progress', String(progress)))
      );
    }

    clearScrollEffects = () => {
      for (const stop of stops) stop();
      for (const heading of headings) {
        heading.style.removeProperty('--heading-shift');
        heading.style.removeProperty('--heading-opacity');
      }
      ambient?.style.removeProperty('--ambient-progress');
    };
  }

  syncScrollEffects();
  reducedMotion.addEventListener('change', syncScrollEffects);
}

// Use local pointer coordinates for parallax and batch updates once per animation frame.
function initializePointerDepth() {
  for (const surface of document.querySelectorAll<HTMLElement>('[data-depth]')) {
    let frame = 0;
    let clientX = 0;
    let clientY = 0;

    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      surface.style.removeProperty('--pointer-x');
      surface.style.removeProperty('--pointer-y');
    };

    surface.addEventListener(
      'pointermove',
      (event) => {
        if (!pointerMotion.matches || event.pointerType === 'touch') return;

        clientX = event.clientX;
        clientY = event.clientY;
        if (frame) return;

        frame = requestAnimationFrame(() => {
          frame = 0;
          const { left, top, width, height } = surface.getBoundingClientRect();
          if (!width || !height) return;

          surface.style.setProperty(
            '--pointer-x',
            String(Math.min(1, Math.max(0, (clientX - left) / width)))
          );
          surface.style.setProperty(
            '--pointer-y',
            String(Math.min(1, Math.max(0, (clientY - top) / height)))
          );
        });
      },
      { passive: true }
    );

    surface.addEventListener('pointerleave', reset);
    surface.addEventListener('pointercancel', reset);
    pointerMotion.addEventListener('change', reset);
  }
}

// The animated digits are decorative. Accessible totals stay in the markup.
function countMetrics(group: Element) {
  const metrics = Array.from(group.querySelectorAll('.metric-value'), (element) => ({
    element,
    total: Number(element.textContent),
  }));
  const start = performance.now();

  const step = (now: number) => {
    const progress = reducedMotion.matches ? 1 : Math.min(1, (now - start) / 780);
    const eased = 1 - (1 - progress) ** 3;
    for (const { element, total } of metrics) {
      element.textContent = String(Math.round(total * eased));
    }
    if (progress < 1) requestAnimationFrame(step);
  };

  requestAnimationFrame(step);
}

// Reveal content once, without moving the target of an anchor jump or keyboard focus.
function initializeReveals() {
  if (!('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;

        const element = entry.target;
        observer.unobserve(element);
        if (reducedMotion.matches) continue;

        if (element.hasAttribute('data-metrics')) {
          countMetrics(element);
        } else if (
          element instanceof HTMLElement &&
          !element.closest(':target') &&
          !element.contains(document.activeElement)
        ) {
          animate(
            element,
            { opacity: [0.65, 1], transform: ['translateY(16px)', 'translateY(0px)'] },
            { ...uiSpring, opacity: { duration: 0.32 } }
          );
        }

        if (element.classList.contains('role-current')) element.setAttribute('data-in-view', '');
      }
    },
    { rootMargin: '0px 0px -32px' }
  );

  document
    .querySelectorAll('#projects, #contact, [data-reveal], [data-metrics]')
    .forEach((element) => {
      observer.observe(element);
    });
}

initializeTheme();
initializeHeader();
initializeHeroScene();
initializeTypewriter();
initializeScrollEffects();
initializePointerDepth();
initializeReveals();
mountCardGlow(pointerMotion);
