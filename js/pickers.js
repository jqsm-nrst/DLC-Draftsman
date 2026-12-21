// =======================================================
//  Поля выбора для диалога командировки:
//  - DateRangePicker: сроки поездки календарём, как shared/ui/date-range-picker
//    в Draftsman (свой календарь, понедельник - первый день недели);
//  - PeoplePicker: участники из списка сотрудников.
//  Оба открывают панель под полем через общий togglePopover.
// =======================================================

// -------------------------------------------------------
//  Сроки: первый клик - начало, второй - конец
// -------------------------------------------------------
function DateRangePicker(root, { onChange }) {
  const trigger = root.querySelector('.picker-trigger');
  const panel = root.querySelector('.picker-pop');
  const monthFmt = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });
  const weekdayFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' });
  // 1 января 2024 - понедельник: от него берём подписи дней недели
  const WEEKDAYS = Array.from({ length: 7 }, (_, i) => weekdayFmt.format(new Date(2024, 0, 1 + i)));

  let from = '';
  let to = '';
  let month = firstOfMonth(new Date());

  function firstOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }

  function gridDays() {
    const shift = (month.getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - shift + i));
  }

  // «18 дек. - 23 дек. 2026 · 6 дней»: год один раз, если поездка в пределах года
  function rangeText() {
    if (!from) return '';
    if (!to) return `${longDate(from)} - выберите конец`;
    const days = tripDays({ start: from, end: to });
    const sameYear = from.slice(0, 4) === to.slice(0, 4);
    const start = sameYear ? shortDate(from) : longDate(from);
    return `${start} - ${shortDate(to)} ${to.slice(0, 4)} · ${days} ${daysWord(days)}`;
  }

  function renderTrigger() {
    const text = rangeText();
    trigger.innerHTML = `${icon('calendar', 'picker-icon')}<span class="${text ? '' : 'picker-placeholder'}">${text || 'Выберите даты поездки'}</span>`;
  }

  function renderPanel() {
    const todayIso = isoDate(today());
    panel.innerHTML = `
      <div class="cal-head">
        <button type="button" class="btn outline icon-xs" data-month="-1" aria-label="Предыдущий месяц">${icon('chevronLeft')}</button>
        <span class="cal-title">${monthFmt.format(month)}</span>
        <button type="button" class="btn outline icon-xs" data-month="1" aria-label="Следующий месяц">${icon('chevronRight')}</button>
      </div>
      <div class="cal-grid" role="grid">
        ${WEEKDAYS.map(w => `<span class="cal-weekday">${w}</span>`).join('')}
        ${gridDays().map(day => {
          const iso = isoDate(day);
          const cls = [
            'cal-day',
            day.getMonth() !== month.getMonth() && 'is-outside',
            from && to && iso > from && iso < to && 'is-range',
            iso === todayIso && 'is-today'
          ].filter(Boolean).join(' ');
          return `<button type="button" class="${cls}" data-day="${iso}" aria-pressed="${iso === from || iso === to}">${day.getDate()}</button>`;
        }).join('')}
      </div>
      <p class="cal-hint muted-xs">${!from || to ? 'Выберите день выезда' : 'Теперь день возвращения'}</p>`;
  }

  function pick(iso) {
    if (!from || to || iso < from) { from = iso; to = ''; }
    else { to = iso; }
    renderTrigger();
    renderPanel();
    onChange({ start: from, end: to });
    if (from && to) closePopover();
  }

  trigger.addEventListener('click', () => {
    togglePopover(trigger, panel);
    if (!panel.hidden) renderPanel();
  });
  panel.addEventListener('click', (e) => {
    const step = e.target.closest('[data-month]');
    if (step) {
      month = new Date(month.getFullYear(), month.getMonth() + Number(step.dataset.month), 1);
      renderPanel();
      return;
    }
    const day = e.target.closest('[data-day]');
    if (day) pick(day.dataset.day);
  });

  return {
    set(start, end) {
      from = start || '';
      to = end || '';
      month = firstOfMonth(from ? parseDate(from) : new Date());
      renderTrigger();
    },
    focus() { trigger.focus(); },
    setInvalid(on) { on ? trigger.setAttribute('aria-invalid', 'true') : trigger.removeAttribute('aria-invalid'); }
  };
}

// -------------------------------------------------------
//  Участники: список сотрудников с поиском, выбранные - чипами в поле.
//  В Draftsman это выбор из сотрудников организации, доступный руководителю
// -------------------------------------------------------
function PeoplePicker(root, { onChange = () => {} } = {}) {
  const trigger = root.querySelector('.picker-trigger');
  const panel = root.querySelector('.picker-pop');
  let selected = [];
  let query = '';

  // Сотрудники фирмы; владелец профиля - всегда в списке
  function directory() {
    const list = [...EMPLOYEES];
    if (!list.some(p => p.name === state.profile.name)) list.unshift({ name: state.profile.name, position: state.profile.position });
    // Участники старых поездок, которых нет в справочнике, тоже видны и снимаются
    selected.filter(n => !list.some(p => p.name === n)).forEach(name => list.push({ name, position: '' }));
    return list;
  }

  function renderTrigger() {
    trigger.innerHTML = selected.length
      ? selected.map(name => `
          <span class="chip">
            <span class="avatar" aria-hidden="true">${escapeHtml(initialsOf(name))}</span>${escapeHtml(name)}
            <button type="button" class="chip-remove" data-remove-person="${escapeHtml(name)}" aria-label="Убрать: ${escapeHtml(name)}">${icon('x')}</button>
          </span>`).join('')
      : '<span class="picker-placeholder">Выберите сотрудников</span>';
    trigger.insertAdjacentHTML('beforeend', icon('chevronDown', 'picker-chev'));
  }

  function renderList() {
    const q = query.trim().toLowerCase();
    const people = directory().filter(p => !q || `${p.name} ${p.position}`.toLowerCase().includes(q));
    panel.querySelector('.people-list').innerHTML = people.length
      ? people.map(p => {
          const on = selected.includes(p.name);
          return `
            <button type="button" class="people-row" role="option" aria-selected="${on}" data-person="${escapeHtml(p.name)}">
              <span class="avatar" aria-hidden="true">${escapeHtml(initialsOf(p.name))}</span>
              <span class="people-text"><span>${escapeHtml(p.name)}</span>${p.position ? `<span class="muted-xs">${escapeHtml(p.position)}</span>` : ''}</span>
              ${on ? icon('check', 'people-check') : ''}
            </button>`;
        }).join('')
      : '<p class="people-empty muted-13">Никого не нашли</p>';
  }

  function toggle(name) {
    selected = selected.includes(name) ? selected.filter(n => n !== name) : [...selected, name];
    renderTrigger();
    if (!panel.hidden) renderList();
    onChange(selected);
  }

  function open() {
    if (!panel.hidden) return;
    togglePopover(trigger, panel);
    query = '';
    panel.innerHTML = `
      <label class="people-search">${icon('search')}<span class="sr-only">Поиск сотрудника</span>
        <input type="search" placeholder="Имя или должность" autocomplete="off"></label>
      <div class="people-list" role="listbox" aria-multiselectable="true" aria-label="Сотрудники"></div>
      <p class="people-note muted-xs">Участников назначает руководитель</p>`;
    renderList();
    panel.querySelector('input').focus();
  }

  trigger.addEventListener('click', (e) => {
    const remove = e.target.closest('[data-remove-person]');
    if (remove) { toggle(remove.dataset.removePerson); return; }
    panel.hidden ? open() : closePopover();
  });
  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); open(); }
  });
  panel.addEventListener('input', (e) => { query = e.target.value; renderList(); });
  panel.addEventListener('click', (e) => {
    const row = e.target.closest('[data-person]');
    if (row) toggle(row.dataset.person);
  });

  return {
    set(names) { selected = [...(names || [])]; renderTrigger(); },
    get() { return [...selected]; }
  };
}
