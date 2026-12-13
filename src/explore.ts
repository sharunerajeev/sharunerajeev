import snapshot from './activity.json';

// The clock always shows Kochi time regardless of the visitor's timezone.
export function initializeActivity() {
  const clock = document.querySelector('#clock')!;
  const local = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
  });
  const tick = () => (clock.textContent = ' · ' + local.format(new Date()));
  tick();
  setInterval(tick, 30000);

  document.querySelector<HTMLElement>('#activity')!.hidden = false;
  const list = document.querySelector('#repositories')!;
  const date = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  for (const repo of snapshot.projects) {
    const link = document.createElement('a');
    link.href = 'https://github.com/sharunerajeev/' + encodeURIComponent(repo.name);
    const title = document.createElement('strong');
    title.textContent = repo.name + ' ↗';
    const detail = document.createElement('small');
    detail.textContent = [repo.language, 'Pushed ' + date.format(new Date(repo.pushed_at))]
      .filter(Boolean)
      .join(' · ');
    link.append(title, detail);
    list.append(link);
  }
  const summary = document.querySelector('#activity-summary')!;
  const total = Object.values(snapshot.counts).reduce((sum, n) => sum + n, 0);
  summary.textContent =
    total +
    ' authored commit' +
    (total === 1 ? '' : 's') +
    ' on these default branches over 26 weeks · Updated ' +
    date.format(new Date(snapshot.asOf));
}

// Reuse each card's repository link and keep the case study next to its source in HTML.
export function initializeExplorer(followSystem?: () => void) {
  const reader = document.querySelector<HTMLDialogElement>('#reader')!;
  const story = reader.querySelector('article')!;
  const palette = document.querySelector<HTMLDialogElement>('#commands')!;
  const launcher = document.querySelector<HTMLButtonElement>('#launcher')!;
  const input = palette.querySelector('input')!;
  const results = palette.querySelector<HTMLElement>('#results')!;
  const actions = new Map<string, () => void>();
  const keywords = new Map<string, string>();
  for (const section of document.querySelectorAll<HTMLElement>('main section[id]')) {
    const label = 'Go to ' + (section.querySelector('h2')?.textContent || 'Home');
    actions.set(label, () => {
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
      location.hash = section.id;
    });
    if (section.id === 'experience' || section.id === 'certifications')
      keywords.set(label, section.textContent || '');
  }
  for (const group of document.querySelectorAll<HTMLElement>('.skill')) {
    const label = 'Explore ' + group.querySelector('dt')!.textContent!.trim() + ' skills';
    keywords.set(label, group.querySelector('dd')!.textContent || '');
    actions.set(label, () => {
      group.tabIndex = -1;
      group.focus({ preventScroll: true });
      group.scrollIntoView({ block: 'center' });
    });
  }
  for (const card of document.querySelectorAll('.project-copy')) {
    const trigger = card.querySelector<HTMLButtonElement>('.study')!;
    const template = card.querySelector('template')!;
    const open = () => {
      story.replaceChildren(
        template.content.cloneNode(true),
        card.querySelector('a')!.cloneNode(true)
      );
      story.querySelector('h2')!.id = 'study-title';
      reader.showModal();
      reader.scrollTop = 0;
    };
    trigger.hidden = false;
    trigger.onclick = open;
    const label = 'Read about ' + card.querySelector('h3')!.textContent;
    keywords.set(label, card.textContent + ' ' + template.content.textContent);
    actions.set(label, open);
  }
  const download = document.querySelector<HTMLAnchorElement>('a[download]')!;
  actions.set('Download résumé', () => download.click());
  if (followSystem) actions.set('Use system theme', followSystem);
  actions.set('Switch theme', () => document.getElementById('theme')!.click());
  actions.set('Open GitHub', () => location.assign('https://github.com/sharunerajeev'));
  actions.set('Copy email address', async () => {
    const email = document.querySelector<HTMLAnchorElement>('a[href^="mailto:"]')!.href.slice(7);
    try {
      await navigator.clipboard.writeText(email);
      document.querySelector('#notice')!.textContent = 'Email copied';
      setTimeout(() => (document.querySelector('#notice')!.textContent = ''), 2400);
    } catch {
      window.prompt('Copy email address', email);
    }
  });

  // Keep typing focus in the search field while moving the active option.
  const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  let selected = 0;
  const select = (i: number) => {
    const buttons = results.querySelectorAll('button');
    if (!buttons.length) return;
    selected = (i + buttons.length) % buttons.length;
    buttons.forEach((button, index) =>
      button.setAttribute('aria-selected', String(index === selected))
    );
    input.setAttribute('aria-activedescendant', buttons[selected].id);
    buttons[selected].scrollIntoView({ block: 'nearest' });
  };
  const render = () => {
    results.replaceChildren();
    input.removeAttribute('aria-activedescendant');
    const term = normalize(input.value.trim());
    const matches = [...actions].filter(([label]) =>
      normalize(label + ' ' + (keywords.get(label) || '')).includes(term)
    );
    matches.sort(
      ([a], [b]) => Number(normalize(b).includes(term)) - Number(normalize(a).includes(term))
    );
    for (const [label, run] of matches) {
      const item = document.createElement('button');
      item.textContent = label;
      item.setAttribute('role', 'option');
      item.tabIndex = -1;
      item.id = 'command-' + results.childElementCount;
      item.onclick = () => {
        palette.close();
        run();
      };
      results.append(item);
    }
    if (!results.childElementCount) results.textContent = 'No matches. Try “projects” or “email”.';
    select(0);
  };
  input.oninput = render;
  input.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      palette.close();
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      results.querySelector<HTMLButtonElement>('button[aria-selected=true]')?.click();
    }
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      select(selected + (e.key === 'ArrowDown' ? 1 : -1));
    }
  };
  launcher.hidden = false;
  if (/Mac|iPhone|iPad/.test(navigator.platform))
    launcher.querySelector('kbd')!.textContent = '⌘ K';
  launcher.onclick = () => {
    document.querySelector<HTMLButtonElement>('.menu-toggle[aria-expanded="true"]')?.click();
    input.value = '';
    palette.showModal();
    render();
  };
  palette.querySelector('footer button')!.addEventListener('click', () => palette.close());
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (reader.open) reader.close();
      if (palette.open) palette.close();
      else launcher.click();
    }
  });
  for (const dialog of [palette, reader])
    dialog.onclick = (e) => {
      const rect = dialog.getBoundingClientRect();
      if (
        e.target === dialog &&
        (e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom)
      )
        dialog.close();
    };
}
