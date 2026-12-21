// =======================================================
//  Оболочка кабинета: сайдбар, аккаунт, шапка (путь, поиск, язык, тема,
//  лента уведомлений, помощник), мобильное меню. Повторяет Draftsman:
//  routes/app/route.tsx, features/shell/ui/*, features/inbox/ui/*.
// =======================================================

const Shell = (() => {
  // ---------------------------------------------------------------
  //  Сайдбар: сворачивание, активный пункт, быстрый набор статусов
  // ---------------------------------------------------------------
  const sidebar = $('sidebar');
  const collapseBtn = $('collapseBtn');

  function applySidebar(collapsed) {
    sidebar.classList.toggle('collapsed', collapsed);
    const label = collapsed ? 'Развернуть меню' : 'Свернуть меню';
    collapseBtn.innerHTML = icon(collapsed ? 'panelOpen' : 'panelClose');
    collapseBtn.setAttribute('aria-label', label);
    collapseBtn.title = label;
    renderUserChip();
  }
  collapseBtn.addEventListener('click', () => {
    const collapsed = !sidebar.classList.contains('collapsed');
    applySidebar(collapsed);
    store.setRaw(KEYS.sidebar, collapsed ? '1' : '0');
    window.dispatchEvent(new Event('layoutchange'));
  });

  function setActiveNav(view) {
    document.querySelectorAll('[data-nav]').forEach(a => {
      const on = a.dataset.nav === view;
      a.toggleAttribute('data-status', false);
      if (on) a.setAttribute('data-status', 'active');
      on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    });
  }

  // Статусы в сайдбаре ведут в реестр с фильтром; повторное нажатие снимает фильтр
  const statusLinksEl = $('statusLinks');
  // Первая строка - кнопка «Текущая командировка»: открывает её, а не фильтрует список.
  // Ниже - фильтры реестра по остальным статусам
  function renderStatusLinks(current) {
    const counts = { active: 0, road: 0, planned: 0, done: 0 };
    state.trips.forEach(t => counts[tripStatus(t)]++);
    const cur = currentTrip();
    statusLinksEl.innerHTML = '<h2 class="nav-group-title">Статус</h2>' + `
      <button type="button" class="nav-status nav-current" data-current ${cur ? `title="${escapeHtml(cur.object)}, ${escapeHtml(cur.city)}"` : ''}>
        ${statusIcon('active')}<span>Текущая командировка</span>${cur ? '' : '<span class="count">нет</span>'}
      </button>` + ['road', 'planned', 'done'].map(s => `
      <button type="button" class="nav-status" data-value="${s}" ${current === s ? 'data-status="active" aria-current="true"' : ''}>
        ${statusIcon(s)}<span>${STATUS[s].plural}</span><span class="count">${counts[s]}</span>
      </button>`).join('');
  }

  function openCurrentTrip() {
    const cur = currentTrip();
    if (!cur) {
      showToast('Сейчас нет текущей командировки. Отметьте поездку в окне «Изменить»');
      return;
    }
    if (parseRoute().view !== 'trips') location.hash = '#/';
    setTimeout(() => {
      $('currentTrip').scrollIntoView({ behavior: 'smooth', block: 'start' });
      Trips.focusOnMap(cur);
    }, 60);
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-current]')) {
      $('mobileMenu').open && $('mobileMenu').close();
      openCurrentTrip();
      return;
    }
    const btn = e.target.closest('.nav-status');
    if (!btn) return;
    Trips.toggleFilter(btn.dataset.value);
    if (location.hash && location.hash !== '#/') location.hash = '#/';
    $('mobileMenu').open && $('mobileMenu').close();
  });

  // Остальные разделы кабинета живут в Draftsman
  document.addEventListener('click', (e) => {
    const stub = e.target.closest('[data-stub]');
    if (!stub) return;
    e.preventDefault();
    showToast('Этот раздел есть в Draftsman, здесь только «Командировки»');
  });

  // ---------------------------------------------------------------
  //  Аккаунт (UserChip): аватар организации, название, имя · роль
  // ---------------------------------------------------------------
  const chip = $('userChip');
  const userPop = $('userPop');

  // Содержимое чипа: аватар организации, а в развёрнутом виде ещё название и имя
  function userChipHtml({ compact = false, chevron = true } = {}) {
    const p = state.profile;
    const avatar = `<span class="org-avatar" aria-hidden="true">${escapeHtml(initialsOf(p.organization))}</span>`;
    if (compact) return avatar;
    return `${avatar}
      <span class="user-chip-text">
        <span class="user-chip-org">${escapeHtml(p.organization)}</span>
        <span class="user-chip-person">${escapeHtml(`${p.name} · ${p.role}`)}</span>
      </span>
      ${chevron ? icon('chevronsUpDown', 'user-chip-chev') : ''}`;
  }

  function renderUserChip() {
    const p = state.profile;
    const person = `${p.name} · ${p.role}`;
    const collapsed = sidebar.classList.contains('collapsed');
    chip.title = collapsed ? `${p.organization} · ${person}` : '';
    chip.innerHTML = userChipHtml({ compact: collapsed });
    userPop.innerHTML = `
      <div class="user-pop-head">
        <p class="user-pop-org">${escapeHtml(p.organization)}</p>
        <p class="user-pop-person">${escapeHtml(person)}</p>
      </div>
      <div class="user-pop-actions">
        <button type="button" class="btn ghost xs menu-btn" data-act="logout">${icon('logOut')}Выйти</button>
      </div>`;
  }
  chip.addEventListener('click', () => togglePopover(chip, userPop));
  userPop.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    closePopover();
    if (act === 'logout') logout();
  });

  function logout() { showToast('Вход и выход появятся вместе с аккаунтами Draftsman'); }

  // Профиль: имя, должность и организация идут в отчёт. Открывается из отчёта и поиска (Ctrl K)
  const profileDialog = $('profileDialog');
  const profileForm = $('profileForm');
  function openProfile() {
    const p = state.profile;
    for (const k of ['name', 'position', 'role', 'organization']) profileForm.elements[k].value = p[k] ?? '';
    profileDialog.showModal();
  }
  profileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = profileForm.elements;
    if (!f.name.value.trim()) { f.name.setAttribute('aria-invalid', 'true'); f.name.focus(); return; }
    Object.assign(state.profile, {
      name: f.name.value.trim(),
      position: f.position.value.trim(),
      role: f.role.value.trim() || 'Сотрудник',
      organization: f.organization.value.trim() || 'Организация'
    });
    saveProfile();
    profileDialog.close();
    renderUserChip();
    emitChange();
    showToast('Профиль сохранён');
  });
  profileForm.addEventListener('input', (e) => e.target.removeAttribute?.('aria-invalid'));
  wireDialog(profileDialog);

  // ---------------------------------------------------------------
  //  Путь (крошки)
  // ---------------------------------------------------------------
  function setCrumbs(items) {
    $('crumbs').innerHTML = items.map((c, i) => {
      const last = i === items.length - 1;
      const sep = i > 0 ? icon('chevronRight', 'crumb-sep') : '';
      const body = last || !c.href
        ? `<span class="crumb-current" aria-current="page">${escapeHtml(c.label)}</span>`
        : `<a href="${c.href}">${escapeHtml(c.label)}</a>`;
      return `<li>${sep}${body}</li>`;
    }).join('');
    document.title = `${items[items.length - 1].label} - QDraftsman`;
  }

  // ---------------------------------------------------------------
  //  Тема
  // ---------------------------------------------------------------
  function renderThemeButtons() {
    const dark = document.documentElement.classList.contains('dark');
    document.querySelectorAll('.theme-toggle').forEach(b => {
      b.innerHTML = icon(dark ? 'sun' : 'moon');
      const label = dark ? 'Светлая тема' : 'Тёмная тема';
      b.setAttribute('aria-label', label);
      b.title = label;
    });
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.theme-toggle')) return;
    // Как в Draftsman: фон меняется сразу, кнопки и поля догоняют своим переходом в 150ms
    const dark = document.documentElement.classList.toggle('dark');
    store.setRaw(KEYS.theme, dark ? 'dark' : 'light');
    renderThemeButtons();
    window.dispatchEvent(new Event('themechange'));
  });

  // ---------------------------------------------------------------
  //  Язык: нативные названия, как LanguageSwitcher
  // ---------------------------------------------------------------
  const LANGS = [['ru', 'Русский'], ['kk', 'Қазақша'], ['en', 'English']];
  const langBtn = $('langBtn');
  const langPop = $('langPop');
  langPop.innerHTML = LANGS.map(([code, name]) =>
    `<button type="button" role="option" class="menu-row" data-lang="${code}" lang="${code}" aria-selected="${code === 'ru'}">${name}</button>`).join('');
  langBtn.addEventListener('click', () => togglePopover(langBtn, langPop));
  langPop.addEventListener('click', (e) => {
    const code = e.target.closest('[data-lang]')?.dataset.lang;
    if (!code) return;
    closePopover();
    if (code !== 'ru') showToast('Қазақша и English подключатся вместе со словарями Draftsman при переносе');
  });

  // ---------------------------------------------------------------
  //  Лента уведомлений (InboxButton + InboxPanel)
  // ---------------------------------------------------------------
  const bellBtn = $('bellBtn');
  const inboxPop = $('inboxPop');
  const bellCount = $('bellCount');
  let inboxFilter = 'all';

  const EVENT_LOOK = {
    added:   { icon: 'plus',        tone: 'icon-planned' },
    updated: { icon: 'pencil',      tone: 'icon-planned' },
    deleted: { icon: 'trash',       tone: 'icon-danger' },
    report:  { icon: 'fileCheck',   tone: 'icon-done' },
    soon:    { icon: 'calendar',    tone: 'icon-active' },
    today:   { icon: 'circleDot',   tone: 'icon-active' },
    remind:  { icon: 'circleAlert', tone: 'icon-warn' }
  };

  function at(dateStr, hour) {
    const d = parseDate(dateStr);
    d.setHours(hour, 0, 0, 0);
    return d;
  }

  // Напоминания считаются из данных, события - из журнала действий
  function inboxItems() {
    const items = [];
    const now = today();
    const todayIso = isoDate(now);
    for (const t of state.trips) {
      const s = tripStatus(t);
      if (s === 'planned') {
        const until = Math.round((parseDate(t.start) - now) / DAY_MS);
        if (until <= 2) {
          items.push({ id: `soon:${t.id}:${t.start}`, kind: 'soon', title: `Выезд ${until === 1 ? 'завтра' : `через ${until} ${daysWord(until)}`}: ${t.object}`,
            sub: `${t.city} · ${dateRange(t)}`, at: at(todayIso, 8), href: `#/?trip=${t.id}` });
        }
      } else if (s === 'active' || s === 'road') {
        if (t.start === todayIso) items.push({ id: `go:${t.id}`, kind: 'today', title: `Сегодня выезд: ${t.object}`, sub: t.city, at: at(todayIso, 8), href: `#/?trip=${t.id}` });
        if (t.end === todayIso) items.push({ id: `back:${t.id}`, kind: 'today', title: `Сегодня возвращение из командировки: ${t.city}`, sub: t.object, at: at(todayIso, 8), href: `#/?trip=${t.id}` });
      } else if (reportStatus(t.id) !== 'ready' && (now - parseDate(t.end)) / DAY_MS <= 60) {
        const next = new Date(parseDate(t.end).getTime() + DAY_MS);
        items.push({ id: `report:${t.id}`, kind: 'remind', title: `Составьте отчёт о командировке: ${t.object}`,
          sub: `${t.city} · ${dateRange(t)}`, at: at(isoDate(next), 9), href: `#/report/${t.id}` });
      }
    }
    for (const ev of state.events) {
      items.push({ id: ev.id, kind: ev.kind, title: ev.title, sub: ev.sub, at: new Date(ev.at),
        href: ev.tripId && findTrip(ev.tripId) ? (ev.kind === 'report' ? `#/report/${ev.tripId}` : `#/?trip=${ev.tripId}`) : null });
    }
    return items.filter(i => i.at <= new Date(Date.now() + DAY_MS)).sort((a, b) => b.at - a.at);
  }

  function dayLabel(d) {
    const diff = Math.round((today() - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / DAY_MS);
    if (diff <= 0) return 'Сегодня';
    if (diff === 1) return 'Вчера';
    return d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' });
  }
  function timeLabel(d) {
    const diff = Math.round((today() - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / DAY_MS);
    return diff <= 0 ? d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
  }

  function renderBell() {
    const unread = inboxItems().filter(i => !state.read.has(i.id)).length;
    bellCount.hidden = unread === 0;
    bellCount.textContent = unread > 99 ? '99+' : unread;
    const label = unread ? `Уведомления, непрочитанных: ${unread}` : 'Уведомления';
    bellBtn.setAttribute('aria-label', label);
    bellBtn.title = label;
    if (!inboxPop.hidden) renderInbox();
  }

  function renderInbox() {
    const all = inboxItems();
    const unread = all.filter(i => !state.read.has(i.id)).length;
    const list = inboxFilter === 'unread' ? all.filter(i => !state.read.has(i.id)) : all;
    const groups = [];
    for (const item of list) {
      const label = dayLabel(item.at);
      const g = groups[groups.length - 1];
      g && g.label === label ? g.items.push(item) : groups.push({ label, items: [item] });
    }
    inboxPop.innerHTML = `
      <div class="inbox-head">
        <h2>Уведомления</h2>
        <button type="button" class="btn ghost xs" data-act="readAll" ${unread ? '' : 'disabled'}>Прочитать все</button>
      </div>
      <div class="inbox-tabs">
        <div class="tabs" role="tablist">
          <button type="button" role="tab" data-filter="all" aria-selected="${inboxFilter === 'all'}">Все</button>
          <button type="button" role="tab" data-filter="unread" aria-selected="${inboxFilter === 'unread'}">Непрочитанные</button>
        </div>
      </div>
      <div class="inbox-list">
        ${groups.length ? groups.map(g => `
          <section>
            <h3 class="inbox-day">${g.label}</h3>
            ${g.items.map(item => {
              const look = EVENT_LOOK[item.kind] || EVENT_LOOK.updated;
              const isUnread = !state.read.has(item.id);
              return `
                <button type="button" class="inbox-row" data-id="${escapeHtml(item.id)}" data-href="${item.href || ''}">
                  ${icon(look.icon, `inbox-icon ${look.tone}`)}
                  <span class="inbox-text">
                    <span class="inbox-title ${isUnread ? 'unread' : ''}">${escapeHtml(item.title)}</span>
                    ${item.sub ? `<span class="inbox-sub">${escapeHtml(item.sub)}</span>` : ''}
                  </span>
                  <span class="inbox-meta">
                    <span class="inbox-time">${timeLabel(item.at)}</span>
                    <span class="${isUnread ? 'unread-dot' : 'dot-space'}">${isUnread ? '<span class="sr-only">Не прочитано</span>' : ''}</span>
                  </span>
                </button>`;
            }).join('')}
          </section>`).join('')
        : `<div class="inbox-empty">
             <p class="inbox-empty-title">${inboxFilter === 'unread' ? 'Всё прочитано' : 'Уведомлений пока нет'}</p>
             <p class="muted-13">Здесь появятся выезды, возвращения и напоминания об отчётах.</p>
           </div>`}
      </div>`;
  }

  function markRead(ids) {
    ids.forEach(id => state.read.add(id));
    store.set(KEYS.read, [...state.read].slice(-300));
    renderBell();
  }

  bellBtn.addEventListener('click', () => {
    togglePopover(bellBtn, inboxPop);
    if (!inboxPop.hidden) renderInbox();
  });
  inboxPop.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-filter]');
    if (tab) { inboxFilter = tab.dataset.filter; renderInbox(); return; }
    if (e.target.closest('[data-act="readAll"]')) { markRead(inboxItems().map(i => i.id)); return; }
    const row = e.target.closest('.inbox-row');
    if (!row) return;
    markRead([row.dataset.id]);
    closePopover();
    if (row.dataset.href) location.hash = row.dataset.href;
  });

  // ---------------------------------------------------------------
  //  Палитра поиска (SearchPalette): Ctrl K / ⌘K
  // ---------------------------------------------------------------
  const palette = $('palette');
  const pInput = $('paletteInput');
  const pList = $('paletteList');
  const pTabs = $('paletteTabs');
  const pClear = $('paletteClear');
  let pSection = 'all';
  let pIndex = 0;
  let pRows = [];
  let lastFocus = null;

  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  $('searchKbd').textContent = isMac ? '⌘K' : 'Ctrl K';

  const PAGES = [
    { title: 'Командировки', sub: 'реестр, карта, статусы', href: '#/', icon: 'briefcase' },
    { title: 'Командировочные', sub: 'суточные и авансовый отчёт', href: '#/calculator', icon: 'calculator' },
    { title: 'Новая командировка', sub: 'действие', action: () => { location.hash = '#/'; Trips.openDialog(); }, icon: 'plus' },
    { title: 'Профиль', sub: 'действие', action: () => openProfile(), icon: 'user' }
  ];

  function paletteData(q) {
    const match = (...parts) => !q || parts.join(' ').toLowerCase().includes(q);
    const trips = [...state.trips].sort((a, b) => parseDate(b.start) - parseDate(a.start))
      .filter(t => match(t.object, t.city, t.purpose));
    const reports = trips.filter(t => tripStatus(t) !== 'planned' || reportStatus(t.id) !== 'none');
    const pages = PAGES.filter(p => match(p.title, p.sub));
    return { trips, reports, pages };
  }

  function renderPalette() {
    const q = pInput.value.trim().toLowerCase();
    pClear.hidden = !q;
    const data = paletteData(q);
    const counts = { all: data.trips.length + data.reports.length + data.pages.length, trips: data.trips.length, reports: data.reports.length, pages: data.pages.length };
    const TABS = [['all', 'Все'], ['trips', 'Командировки'], ['reports', 'Отчёты'], ['pages', 'Разделы']];
    pTabs.innerHTML = `<div class="segmented flat">${TABS.map(([k, l]) =>
      `<button type="button" role="tab" data-section="${k}" aria-checked="${pSection === k}">${l} <span class="seg-count">${counts[k]}</span></button>`).join('')}</div>`;

    const want = (k) => pSection === 'all' || pSection === k;
    const limit = pSection === 'all' ? 6 : 50;
    // Каждая строка: куда ведёт (href или action) и что показать
    pRows = [];
    const add = (target, cls, cells) => pRows.push({ ...target, cls, cells });
    if (want('trips')) data.trips.slice(0, limit).forEach(t => add({ href: `#/?trip=${t.id}` }, 'trip-row', `
        <span class="p-main"><span class="p-title">${escapeHtml(t.object)}</span><span class="p-sub">${escapeHtml(t.city)}</span></span>
        <span class="p-sub">${dateRange(t)}</span>
        <span>${statusBadge(tripStatus(t))}</span>`));
    if (want('reports')) data.reports.slice(0, limit).forEach(t => add({ href: `#/report/${t.id}` }, '', `
        <span class="p-main">${icon('fileText', 'p-icon')}<span class="p-title">Отчёт: ${escapeHtml(t.object)}</span></span>
        <span class="p-sub">${escapeHtml(t.city)}</span>
        <span class="p-sub">${REPORT_STATUS[reportStatus(t.id)].label}</span>`));
    if (want('pages')) data.pages.forEach(p => add({ href: p.href, action: p.action }, '', `
        <span class="p-main">${icon(p.icon, 'p-icon')}<span class="p-title">${p.title}</span></span>
        <span class="p-sub">${p.sub}</span><span></span>`));

    pIndex = Math.min(pIndex, Math.max(pRows.length - 1, 0));
    pList.innerHTML = pRows.length
      ? pRows.map((r, i) => `<div class="p-row ${r.cls}" role="option" data-i="${i}" aria-selected="${i === pIndex}">${r.cells}</div>`).join('')
      : `<p class="p-empty">${q ? 'Ничего не найдено' : 'Начните вводить название объекта или города'}</p>`;
  }

  function highlight(i) {
    pIndex = i;
    pList.querySelectorAll('.p-row').forEach(r => r.setAttribute('aria-selected', String(Number(r.dataset.i) === i)));
    pList.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  function openPalette() {
    lastFocus = document.activeElement;
    palette.hidden = false;
    pInput.value = '';
    pSection = 'all';
    pIndex = 0;
    renderPalette();
    pInput.focus();
  }
  function closePalette() {
    palette.hidden = true;
    lastFocus?.focus?.();
  }
  function choose(i) {
    const row = pRows[i];
    if (!row) return;
    closePalette();
    if (row.action) row.action();
    else location.hash = row.href;
  }

  $('searchBtn').addEventListener('click', openPalette);
  palette.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { closePalette(); return; }
    const tab = e.target.closest('[data-section]');
    if (tab) { pSection = tab.dataset.section; pIndex = 0; renderPalette(); pInput.focus(); return; }
    const row = e.target.closest('.p-row');
    if (row) choose(Number(row.dataset.i));
  });
  pList.addEventListener('mousemove', (e) => {
    const row = e.target.closest('.p-row');
    if (row && Number(row.dataset.i) !== pIndex) highlight(Number(row.dataset.i));
  });
  pClear.addEventListener('click', () => { pInput.value = ''; renderPalette(); pInput.focus(); });
  pInput.addEventListener('input', () => { pIndex = 0; renderPalette(); });
  pInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(pIndex + 1, pRows.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(pIndex - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); choose(pIndex); }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyK' || e.key?.toLowerCase() === 'k')) {
      e.preventDefault();
      palette.hidden ? openPalette() : closePalette();
    } else if (e.key === 'Escape' && !palette.hidden) {
      closePalette();
    }
  });

  // ---------------------------------------------------------------
  //  ИИ-помощник «колонкой»: отвечает по данным командировок
  // ---------------------------------------------------------------
  const assistant = $('assistant');
  const aiBtn = $('aiBtn');
  const aiBody = $('aiBody');
  const aiForm = $('aiForm');
  const aiInput = $('aiInput');
  let turns = [];
  let thinking = false;

  function setAssistant(open) {
    assistant.hidden = !open;
    aiBtn.setAttribute('aria-pressed', String(open));
    aiBtn.classList.toggle('secondary', open);
    aiBtn.classList.toggle('outline', !open);
    store.setRaw(KEYS.assistant, open ? '1' : '0');
    window.dispatchEvent(new Event('layoutchange'));
    if (open) { renderAssistant(); aiInput.focus(); }
  }
  aiBtn.addEventListener('click', () => setAssistant(assistant.hidden));
  $('aiClose').addEventListener('click', () => setAssistant(false));
  $('aiNew').addEventListener('click', () => { turns = []; renderAssistant(); aiInput.focus(); });

  const SUGGESTIONS = ['Где я сейчас?', 'Сколько потрачено за месяц?', 'Какие отчёты не сданы?', 'Когда следующая поездка?'];

  function greeting() {
    const h = new Date().getHours();
    const part = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
    const first = state.profile.name.split(/\s+/)[0];
    return `${part}, ${first}`;
  }

  function renderAssistant() {
    if (!turns.length) {
      const text = greeting();
      aiBody.innerHTML = `
        <div class="ai-welcome">
          ${icon('logo', 'ai-mark')}
          <p class="ai-hello" data-type-line>${[...text].map((ch, i) => `<span data-type-char style="--i:${i}">${escapeHtml(ch)}</span>`).join('')}</p>
          <p class="ai-intro">${fullDate()}. Отвечаю по командировкам, сохранённым на этом устройстве.</p>
          <div class="ai-chips">${SUGGESTIONS.map(s => `<button type="button" class="ai-chip">${s}</button>`).join('')}</div>
        </div>`;
      return;
    }
    aiBody.innerHTML = `<div class="ai-transcript">${turns.map(t => t.role === 'user'
      ? `<div class="ai-q"><p>${escapeHtml(t.text)}</p></div>`
      : `<div class="ai-a">${t.html}</div>`).join('')}
      ${thinking ? `<div class="ai-thinking">${icon('logo', 'ai-spin')}Думаю...</div>` : ''}</div>`;
    aiBody.scrollTop = aiBody.scrollHeight;
  }

  aiBody.addEventListener('click', (e) => {
    const chip = e.target.closest('.ai-chip');
    if (chip) ask(chip.textContent);
  });
  aiForm.addEventListener('submit', (e) => { e.preventDefault(); ask(aiInput.value); });
  aiInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(aiInput.value); }
  });
  aiInput.addEventListener('input', () => {
    aiInput.style.height = 'auto';
    aiInput.style.height = Math.min(aiInput.scrollHeight, 160) + 'px';
  });

  function ask(text) {
    text = text.trim();
    if (!text || thinking) return;
    aiInput.value = '';
    aiInput.style.height = 'auto';
    turns.push({ role: 'user', text });
    thinking = true;
    renderAssistant();
    setTimeout(() => {
      thinking = false;
      turns.push({ role: 'assistant', html: answer(text.toLowerCase()) });
      renderAssistant();
    }, 500);
  }

  const link = (href, label) => `<a class="ai-link" href="${href}">${escapeHtml(label)}</a>`;

  // Ответы по ключевым словам: без внешнего сервиса, только по данным реестра
  function answer(q) {
    const trips = state.trips;
    const now = today();
    const active = currentTrip();
    const next = trips.filter(t => tripStatus(t) === 'planned').sort((a, b) => parseDate(a.start) - parseDate(b.start))[0];

    if (/где|сейчас|текущ/.test(q)) {
      if (!active) return `<p>Сейчас вы не в командировке.${next ? ` Следующий выезд - ${link(`#/?trip=${next.id}`, next.city)}, ${shortDate(next.start)}.` : ''}</p>`;
      const st = tripStage(active);
      return `<p>Вы в командировке: <b>${escapeHtml(active.object)}</b>, ${escapeHtml(active.city)}.</p>
        <p>День ${st.day} из ${st.days}, этап «${st.stage}». ${st.left ? `До возвращения ${st.left} ${daysWord(st.left)}.` : 'Сегодня возвращение.'}</p>
        <p>Расходы по плану: ${money(tripCost(active))}. ${link(`#/report/${active.id}`, 'Открыть отчёт')}</p>`;
    }
    if (/отч[её]т/.test(q)) {
      const due = trips.filter(t => tripStatus(t) === 'done' && reportStatus(t.id) !== 'ready');
      if (!due.length) return '<p>Все отчёты по завершённым командировкам готовы.</p>';
      return `<p>Не сданы отчёты: ${due.length}.</p><ul>${due.map(t =>
        `<li>${link(`#/report/${t.id}`, t.object)} · ${escapeHtml(t.city)} · ${REPORT_STATUS[reportStatus(t.id)].label.toLowerCase()}</li>`).join('')}</ul>`;
    }
    if (/след|ближ|когда/.test(q)) {
      if (!next) return '<p>Запланированных поездок нет.</p>';
      const until = Math.round((parseDate(next.start) - now) / DAY_MS);
      return `<p>Следующая поездка: <b>${escapeHtml(next.object)}</b>, ${escapeHtml(next.city)}, ${dateRange(next)}.</p><p>Выезд через ${until} ${daysWord(until)}. ${link(`#/?trip=${next.id}`, 'Показать на карте')}</p>`;
    }
    if (/командировочн|суточн|получ|аванс|доход/.test(q)) {
      const t = active || trips.filter(x => tripStatus(x) === 'done').sort((a, b) => parseDate(b.end) - parseDate(a.end))[0];
      if (!t) return `<p>Пока не по чему считать. ${link('#/calculator', 'Открыть командировочные')}</p>`;
      const d = Calc.defaultsFor(t);
      const r = Calc.compute(d);
      return `<p>По командировке «${escapeHtml(t.object)}» суточные составят <b>${money(r.perDiemTotal)}</b> (${d.days} ${daysWord(d.days)} × ${money(d.perDiem)}).</p>
        <p>Расходы к возмещению по авансовому отчёту: ${money(d.expenses)}. Всего сотрудник получит ${money(r.total)}${d.advance ? ` с учётом аванса ${money(d.advance)}` : ''}.</p>
        <p>${link(`#/calculator/${t.id}`, 'Подробный расчёт')}</p>`;
    }
    if (/потрач|расход|стоим|сколько/.test(q)) {
      const year = now.getFullYear();
      const inMonth = trips.filter(t => { const d = parseDate(t.start); return d.getFullYear() === year && d.getMonth() === now.getMonth(); });
      const inYear = trips.filter(t => parseDate(t.start).getFullYear() === year);
      const sum = (list) => list.reduce((s, t) => s + tripCost(t), 0);
      const extra = inMonth.reduce((s, t) => s + extrasCost(t), 0);
      return `<p>За ${now.toLocaleDateString(LOCALE, { month: 'long' })}: ${money(sum(inMonth))}, поездок ${inMonth.length}. Из них дополнительные расходы (дорожные, такси и другое) - ${money(extra)}.</p><p>За ${year} год: ${money(sum(inYear))}, поездок ${inYear.length}.</p>`;
    }
    return `<p>Я отвечаю по данным командировок. Спросите, например:</p><ul>${SUGGESTIONS.map(s => `<li>${s}</li>`).join('')}<li>Сколько я получу за командировку?</li></ul>`;
  }

  // ---------------------------------------------------------------
  //  Мобильное меню: те же пункты и аккаунт в шторке
  // ---------------------------------------------------------------
  const mobileMenu = $('mobileMenu');
  $('mobileMenuBtn').addEventListener('click', () => {
    $('mobileMenuBody').innerHTML = `
      <div class="drawer-head"><h2>Меню</h2><button type="button" class="btn outline icon-sm" data-close aria-label="Закрыть">${icon('x')}</button></div>
      <nav class="nav">${sidebar.querySelector('.nav').innerHTML}</nav>
      <div class="sidebar-footer">${sidebar.querySelector('.sidebar-footer > .nav-item').outerHTML}
        <div class="user-chip" aria-hidden="true">${userChipHtml({ chevron: false })}</div>
        <button type="button" class="btn ghost xs menu-btn" data-act="logout">${icon('logOut')}Выйти</button></div>`;
    mobileMenu.showModal();
  });
  mobileMenu.addEventListener('click', (e) => {
    if (e.target === mobileMenu || e.target.closest('[data-close]') || e.target.closest('a[href^="#/"]')) mobileMenu.close();
    if (e.target.closest('[data-act="logout"]')) { mobileMenu.close(); logout(); }
  });

  // ---------------------------------------------------------------
  function init() {
    hydrateIcons();
    renderThemeButtons();
    applySidebar(store.raw(KEYS.sidebar) === '1');
    if (store.raw(KEYS.assistant) === '1' && innerWidth >= 768) setAssistant(true);
    renderBell();
  }

  return { init, setCrumbs, setActiveNav, renderStatusLinks, renderBell, renderUserChip, openProfile };
})();
