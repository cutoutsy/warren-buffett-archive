(() => {
  // 有 JS 时移除 no-js：没有 JS 的话，窄屏侧栏保持展开（见 style.css）。
  document.documentElement.classList.remove('no-js');

  const body = document.body;
  const toggle = document.querySelector('.nav-toggle');
  const sidebar = document.getElementById('sidebar');

  if (toggle && sidebar) {
    const narrow = window.matchMedia('(max-width: 860px)');

    const setOpen = (open, { moveFocusToToggle = false } = {}) => {
      body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      // 抽屉关闭时移出无障碍树与 Tab 顺序；桌面端侧栏始终可达。
      sidebar.inert = narrow.matches && !open;

      if (open) sidebar.querySelector('a')?.focus();
      else if (moveFocusToToggle) toggle.focus();
    };

    const sync = () => {
      sidebar.inert = narrow.matches && !body.classList.contains('nav-open');
    };

    setOpen(false);
    narrow.addEventListener('change', sync);

    toggle.addEventListener('click', () => {
      setOpen(!body.classList.contains('nav-open'));
    });

    sidebar.addEventListener('click', (event) => {
      if (event.target.closest('a')) setOpen(false);
    });

    body.addEventListener('click', (event) => {
      if (!body.classList.contains('nav-open')) return;
      if (event.target.closest('.sidebar, .nav-toggle')) return;
      setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !body.classList.contains('nav-open')) return;
      setOpen(false, { moveFocusToToggle: true });
    });
  }

  const tocLinks = Array.from(document.querySelectorAll('.toc a[href^="#"]'));
  if (!tocLinks.length) return;

  const byId = new Map();
  for (const link of tocLinks) {
    const id = decodeURIComponent(link.getAttribute('href').slice(1));
    if (id) byId.set(id, link);
  }

  const headings = Array.from(document.querySelectorAll('.prose h2[id], .prose h3[id]')).filter(
    (heading) => byId.has(heading.id),
  );
  if (!headings.length) return;

  let active = null;
  const setActive = (heading) => {
    if (heading === active) return;
    if (active) byId.get(active.id)?.classList.remove('is-active');
    active = heading;
    if (active) byId.get(active.id)?.classList.add('is-active');
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting);
      if (visible.length) {
        setActive(visible[0].target);
        return;
      }
      const above = headings.filter((heading) => heading.getBoundingClientRect().top < 100);
      if (above.length) setActive(above[above.length - 1]);
    },
    { rootMargin: '-72px 0px -70% 0px', threshold: 0 },
  );

  for (const heading of headings) observer.observe(heading);
})();
