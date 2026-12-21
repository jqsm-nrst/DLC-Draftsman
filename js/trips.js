// =======================================================
//  Реестр командировок: текущая поездка, плитки, таблица, карта,
//  диалог добавления с основными и дополнительными расходами.
// =======================================================

const Trips = (() => {
  let statusFilter = 'all';
  let editingId = null;
  let deletingId = null;
  let selectedId = null;
  let busy = false;

  const statsEl = $('stats');
  const rowsEl = $('tripRows');
  const cardsEl = $('tripCards');
  const tableWrap = $('tableWrap');
  const emptyEl = $('emptyState');
  const searchEl = $('search');
  const segmentedEl = $('statusFilter');
  const legendEl = $('legend');
  const currentEl = $('currentTrip');
  const dialog = $('tripDialog');
  const form = $('tripForm');
  const extrasList = $('extrasList');
  const costPreview = $('costPreview');
  const formError = $('formError');
  const saveBtn = $('saveBtn');
  const confirmDialog = $('confirmDialog');

  // ---------------------------------------------------------------
  //  Статус текущей командировки
  // ---------------------------------------------------------------
  function renderCurrent() {
    currentEl.classList.remove('compact');
    const active = currentTrip();
    const next = state.trips.filter(t => tripStatus(t) === 'planned')
      .sort((a, b) => parseDate(a.start) - parseDate(b.start))[0];

    if (active) {
      const st = tripStage(active);
      // Сколько уже ушло по плану: проезд сразу, жильё и суточные по прошедшим дням
      const spent = active.transport + active.hotel * Math.min(st.day - 1, tripNights(active)) + active.perDiem * st.day + extrasCost(active);
      currentEl.hidden = false;
      currentEl.innerHTML = `
        <div class="current-main">
          <span class="current-label">Текущая командировка${isManualCurrent(active) ? ' · отмечена вручную' : ''}</span>
          <div class="current-title-row">
            <h2 class="current-title">${escapeHtml(active.object)}</h2>
            <span class="badge tone-active">${icon('circleDot')}${st.stage}</span>
          </div>
          <p class="muted-13">${escapeHtml(active.city)} · ${dateRange(active)}${active.purpose ? ' · ' + escapeHtml(active.purpose) : ''}</p>
        </div>
        <div class="current-progress">
          <div class="current-progress-head">
            <span>День ${st.day} из ${st.days}</span>
            <span class="muted-xs">${st.left ? `до возвращения ${st.left} ${daysWord(st.left)}` : 'сегодня возвращение'}</span>
          </div>
          ${dayScale(st)}
          <div class="current-steps">${['Выезд', 'На объекте', 'Возвращение'].map(s =>
            `<span class="step-${s === 'На объекте' ? 'work' : 'road'} ${s === st.stage ? 'on' : ''}">${s}</span>`).join('')}</div>
        </div>
        <dl class="current-facts">
          <div><dt>Израсходовано по плану</dt><dd>${money(spent)}</dd></div>
          <div><dt>Всего на поездку</dt><dd>${money(tripCost(active))}</dd></div>
        </dl>
        <div class="current-actions">
          ${isManualCurrent(active) ? `<button type="button" class="btn ghost" data-act="unmark">${icon('x')}Снять отметку</button>` : ''}
          ${avatarStack(active.team)}
          <button type="button" class="btn outline" data-act="map">${icon('mapPin')}На карте</button>
          <a class="btn outline" href="#/calculator/${active.id}">${icon('calculator')}Командировочные</a>
          <a class="btn" href="#/report/${active.id}">${icon('fileText')}Отчёт</a>
        </div>`;
      currentEl.dataset.id = active.id;
      return;
    }
    if (next) {
      const until = Math.round((parseDate(next.start) - today()) / DAY_MS);
      currentEl.hidden = false;
      currentEl.classList.add('compact');
      currentEl.innerHTML = `
        <div class="current-main">
          <span class="current-label">Сейчас вы не в командировке</span>
          <div class="current-title-row">
            <h2 class="current-title">Следующая: ${escapeHtml(next.object)}</h2>
            <span class="badge tone-planned">${icon('circleDashed')}Выезд через ${until} ${daysWord(until)}</span>
          </div>
          <p class="muted-13">${escapeHtml(next.city)} · ${dateRange(next)}</p>
        </div>
        <div class="current-actions">
          ${avatarStack(next.team)}
          <button type="button" class="btn outline" data-act="map">${icon('mapPin')}На карте</button>
        </div>`;
      currentEl.dataset.id = next.id;
      return;
    }
    currentEl.hidden = true;
  }
  // Шкала по дням: первый и последний день - в пути, между ними - работа на объекте.
  // Прошедшие дни залиты, впереди - бледные, сегодняшний выделен рамкой
  function dayScale(st) {
    const kindOf = (day) => (day === 1 || day === st.days ? 'road' : 'work');
    const cells = Array.from({ length: st.days }, (_, i) => {
      const day = i + 1;
      const when = day < st.day ? 'past' : day === st.day ? 'today' : 'next';
      const label = `День ${day}: ${kindOf(day) === 'road' ? 'в пути' : 'на объекте'}`;
      return `<span class="day-cell is-${kindOf(day)} is-${when}" title="${label}"></span>`;
    }).join('');
    return `<div class="day-scale" role="progressbar" aria-valuemin="0" aria-valuemax="${st.days}" aria-valuenow="${st.day}" aria-label="День ${st.day} из ${st.days}">${cells}</div>`;
  }

  currentEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="map"]')) focusOnMap(findTrip(currentEl.dataset.id));
    if (e.target.closest('[data-act="unmark"]')) {
      setCurrent(null);
      emitChange();
      showToast('Отметка снята: статус снова считается по датам');
    }
  });

  // ---------------------------------------------------------------
  //  Плитки показателей
  // ---------------------------------------------------------------
  function renderStats() {
    const now = today();
    const year = now.getFullYear();
    const thisYear = state.trips.filter(t => parseDate(t.start).getFullYear() === year);
    const daysThisYear = thisYear.reduce((s, t) => s + tripDays(t), 0);
    const thisMonth = state.trips.filter(t => {
      const d = parseDate(t.start);
      return d.getFullYear() === year && d.getMonth() === now.getMonth();
    });
    const costMonth = thisMonth.reduce((s, t) => s + tripCost(t), 0);
    const extraMonth = thisMonth.reduce((s, t) => s + extrasCost(t), 0);
    const due = state.trips.filter(t => tripStatus(t) === 'done' && reportStatus(t.id) !== 'ready').length;

    const tile = (label, value, hint) => `<div class="tile"><dt>${label}</dt><dd>${value}</dd><span class="hint">${hint}</span></div>`;
    statsEl.innerHTML =
      tile(`Поездок за ${year}`, thisYear.length, `всего в реестре ${state.trips.length}`) +
      tile('Дней в командировках', daysThisYear, `за ${year} год`) +
      tile('Расходы за месяц', money(costMonth), `из них дополнительные ${money(extraMonth)}`) +
      tile('Отчёты к сдаче', due, due ? 'по завершённым командировкам' : 'всё сдано');
  }

  // ---------------------------------------------------------------
  //  Фильтр статуса
  // ---------------------------------------------------------------
  function setFilter(value) {
    statusFilter = value;
    segmentedEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.value === value)));
    Shell.renderStatusLinks(value);
    renderList();
  }
  function toggleFilter(value) { setFilter(statusFilter === value ? 'all' : value); }
  segmentedEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-value]');
    if (btn) setFilter(btn.dataset.value);
  });

  // ---------------------------------------------------------------
  //  Таблица и карточки
  // ---------------------------------------------------------------
  function filtered() {
    const q = searchEl.value.trim().toLowerCase();
    return state.trips
      .filter(t => statusFilter === 'all' || tripStatus(t) === statusFilter)
      .filter(t => !q || t.object.toLowerCase().includes(q) || t.city.toLowerCase().includes(q))
      .sort((a, b) => parseDate(b.start) - parseDate(a.start));
  }

  function rowActions(t) {
    const rs = reportStatus(t.id);
    return `
      <span class="row-actions">
        <a class="btn ghost icon-xs row-action ${rs === 'ready' ? 'is-ready' : ''}" href="#/report/${t.id}" aria-label="Отчёт: ${REPORT_STATUS[rs].label.toLowerCase()}" title="Отчёт: ${REPORT_STATUS[rs].label.toLowerCase()}">${icon(rs === 'ready' ? 'fileCheck' : 'fileText')}</a>
        <button type="button" class="btn ghost icon-xs row-action" data-action="edit" aria-label="Изменить" title="Изменить">${icon('pencil')}</button>
        <button type="button" class="btn ghost icon-xs row-action danger" data-action="delete" aria-label="Удалить" title="Удалить">${icon('trash')}</button>
      </span>`;
  }

  function costCell(t) {
    const extra = extrasCost(t);
    return `<span class="cell-stack"><span>${money(tripCost(t))}</span>${extra ? `<span class="cell-sub">доп. ${money(extra)}</span>` : ''}</span>`;
  }

  function statusCell(t) {
    const s = tripStatus(t);
    const rs = reportStatus(t.id);
    const note = s === 'done' ? `<span class="cell-sub ${rs === 'ready' ? '' : 'warn-text'}">${REPORT_STATUS[rs].short}</span>` : '';
    return `<span class="cell-stack status-stack">${statusBadge(s)}${note}</span>`;
  }

  function renderList() {
    const list = filtered();
    $('totalCount').textContent = `· ${state.trips.length}`;

    if (!list.length) {
      tableWrap.hidden = true;
      cardsEl.hidden = true;
      emptyEl.innerHTML = state.trips.length === 0
        ? `<div class="empty">${icon('briefcase')}
             <p class="empty-title">Командировок пока нет</p>
             <p class="empty-text">Добавьте первый выезд: сроки, расходы и город - точка появится на карте.</p>
             <button type="button" class="btn" data-action="add">${icon('plus')}Новая командировка</button></div>`
        : `<div class="empty">${icon('search')}<p class="empty-title">Ничего не найдено</p></div>`;
      return;
    }
    emptyEl.innerHTML = '';
    tableWrap.hidden = false;
    cardsEl.hidden = false;

    rowsEl.innerHTML = list.map((t, i) => {
      const days = tripDays(t);
      const sub = [t.city, t.purpose].filter(Boolean).map(escapeHtml).join(' · ');
      return `
        <tr data-id="${t.id}" aria-selected="${String(t.id) === String(selectedId)}">
          <td class="num">${i + 1}</td>
          <td class="name"><span class="cell-stack"><span class="cell-main">${escapeHtml(t.object)}</span><span class="cell-sub">${sub}</span></span></td>
          <td><span class="cell-stack"><span>${dateRange(t)}</span><span class="cell-sub">${days} ${daysWord(days)}</span></span></td>
          <td class="col-sum">${costCell(t)}</td>
          <td>${statusCell(t)}</td>
          <td>${rowActions(t)}</td>
        </tr>`;
    }).join('');

    cardsEl.innerHTML = list.map(t => {
      const days = tripDays(t);
      return `
        <div class="card" data-id="${t.id}">
          <div class="card-top"><span class="card-title">${escapeHtml(t.object)}</span>${statusBadge(tripStatus(t))}</div>
          <div class="card-meta"><span>${escapeHtml(t.city)}</span><span>${dateRange(t)}</span><span>${days} ${daysWord(days)}</span></div>
          <div class="card-bottom"><span>${money(tripCost(t))}</span>${rowActions(t)}</div>
        </div>`;
    }).join('');
  }

  function onRegistryClick(e) {
    if (e.target.closest('a')) return; // ссылка на отчёт работает сама
    if (e.target.closest('[data-action="add"]')) { openDialog(); return; }
    const item = e.target.closest('[data-id]');
    if (!item) return;
    const trip = findTrip(item.dataset.id);
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'edit') openDialog(trip);
    else if (action === 'delete') askDelete(trip);
    else focusOnMap(trip);
  }
  rowsEl.addEventListener('click', onRegistryClick);
  cardsEl.addEventListener('click', onRegistryClick);
  emptyEl.addEventListener('click', onRegistryClick);
  searchEl.addEventListener('input', renderList);

  // ---------------------------------------------------------------
  //  Карта
  // ---------------------------------------------------------------
  const map = L.map('map', { scrollWheelZoom: false }).setView([48.0, 67.0], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap' }).addTo(map);
  const markersLayer = L.layerGroup().addTo(map);
  const markersById = {};

  function renderMap(fit = true) {
    markersLayer.clearLayers();
    Object.keys(markersById).forEach(id => delete markersById[id]);
    const points = [];
    const ring = cssVar('--card');
    state.trips.forEach(t => {
      if (t.lat == null || t.lng == null) return;
      const s = tripStatus(t);
      const marker = L.circleMarker([t.lat, t.lng], {
        radius: s === 'active' ? 9 : 7, color: ring, weight: 2, fillColor: cssVar(STATUS[s].viz), fillOpacity: 1
      }).bindPopup(`
        <div class="popup-title">${escapeHtml(t.object)}</div>
        <div class="popup-meta">${escapeHtml(t.city)} · ${dateRange(t)}</div>
        <div class="popup-meta">${STATUS[s].label} · ${money(tripCost(t))}</div>`);
      marker.on('click', () => selectRow(t.id));
      marker.addTo(markersLayer);
      markersById[t.id] = marker;
      points.push([t.lat, t.lng]);
    });
    if (fit && points.length > 1) map.fitBounds(points, { padding: [40, 40] });
  }

  function renderLegend() {
    const counts = { active: 0, road: 0, planned: 0, done: 0 };
    state.trips.forEach(t => counts[tripStatus(t)]++);
    legendEl.innerHTML = STATUS_ORDER.map(s => `<span>${statusIcon(s)}${STATUS[s].label} <b>${counts[s]}</b></span>`).join('');
  }

  function selectRow(id) {
    selectedId = id;
    rowsEl.querySelectorAll('tr').forEach(tr => tr.setAttribute('aria-selected', String(tr.dataset.id === String(id))));
  }

  function focusOnMap(trip) {
    if (!trip) return;
    if (trip.lat == null) { showToast('Для этого города нет координат'); return; }
    selectRow(trip.id);
    map.flyTo([trip.lat, trip.lng], 10, { duration: 1 });
    markersById[trip.id]?.openPopup();
    if (innerWidth < 1600) $('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function geocodeCity(city) {
    const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ru&q=' + encodeURIComponent(city);
    const response = await fetch(url);
    if (!response.ok) throw new Error('Ошибка сервера карт');
    const data = await response.json();
    return data.length ? { lat: Number(data[0].lat), lng: Number(data[0].lon) } : null;
  }

  window.addEventListener('themechange', () => renderMap(false));
  window.addEventListener('layoutchange', () => setTimeout(() => map.invalidateSize(), 220));

  // ---------------------------------------------------------------
  //  Диалог: основные и дополнительные расходы
  // ---------------------------------------------------------------
  function extraRow(x) {
    return `
      <div class="extra-row" data-xid="${x.id}">
        <label class="field">
          <span class="sr-only">Название расхода</span>
          <input class="input" name="xname" value="${escapeHtml(x.name)}" placeholder="Название расхода">
        </label>
        <label class="field extra-amount">
          <span class="sr-only">Сумма, ₸</span>
          <input class="input" type="number" name="xamount" min="0" step="100" value="${x.amount || 0}">
        </label>
        <button type="button" class="btn ghost icon-sm row-action danger" data-remove aria-label="Удалить расход" title="Удалить расход">${icon('trash')}</button>
      </div>`;
  }

  // Сроки и участники - свои поля с панелью под ними (js/pickers.js)
  const datesPicker = DateRangePicker($('datesPicker'), {
    onChange({ start, end }) {
      form.elements.start.value = start;
      form.elements.end.value = end;
      datesPicker.setInvalid(false);
      updateCostPreview();
    }
  });
  const teamPicker = PeoplePicker($('teamPicker'));

  // Escape в открытой панели закрывает только её, а не весь диалог
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openPopover && dialog.contains(openPopover.panel)) {
      e.preventDefault();
      e.stopPropagation();
      const trigger = openPopover.trigger;
      closePopover();
      trigger.focus();
    }
  }, true);

  function readExtras() {
    return [...extrasList.querySelectorAll('.extra-row')].map(row => ({
      id: row.dataset.xid,
      name: row.querySelector('[name="xname"]').value.trim(),
      amount: Number(row.querySelector('[name="xamount"]').value) || 0
    }));
  }

  function openDialog(trip = null) {
    editingId = trip ? trip.id : null;
    $('dialogTitle').textContent = trip ? 'Изменить командировку' : 'Новая командировка';
    form.reset();
    setError('');
    form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
    if (trip) {
      for (const key of ['object', 'city', 'purpose', 'transport', 'hotel', 'perDiem']) form.elements[key].value = trip[key] ?? '';
    }
    // Скрытые поля сроков reset() не очищает - задаём явно
    form.elements.start.value = trip ? trip.start : '';
    form.elements.end.value = trip ? trip.end : '';
    datesPicker.set(form.elements.start.value, form.elements.end.value);
    datesPicker.setInvalid(false);
    teamPicker.set(trip ? trip.team : [state.profile.name]);
    form.elements.isCurrent.checked = trip ? isManualCurrent(trip) : false;
    const extras = trip ? trip.extras : DEFAULT_EXTRAS.map(name => ({ id: uid('x'), name, amount: 0 }));
    extrasList.innerHTML = extras.map(extraRow).join('');
    updateCostPreview();
    dialog.showModal();
  }

  $('addExtraBtn').addEventListener('click', () => {
    extrasList.insertAdjacentHTML('beforeend', extraRow({ id: uid('x'), name: '', amount: 0 }));
    extrasList.lastElementChild.querySelector('input').focus();
    updateCostPreview();
  });
  extrasList.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) { rm.closest('.extra-row').remove(); updateCostPreview(); }
  });

  function readForm() {
    const f = form.elements;
    return {
      object: f.object.value.trim(), city: f.city.value.trim(), start: f.start.value, end: f.end.value,
      purpose: f.purpose.value.trim(),
      team: teamPicker.get(),
      transport: Number(f.transport.value) || 0, hotel: Number(f.hotel.value) || 0, perDiem: Number(f.perDiem.value) || 0,
      extras: readExtras()
    };
  }

  function setError(text) { formError.textContent = text; formError.hidden = !text; }

  function updateCostPreview() {
    const d = readForm();
    if (!d.start || !d.end || d.end < d.start) {
      costPreview.innerHTML = '<div class="placeholder">Укажите даты, чтобы увидеть расчёт</div>';
      return;
    }
    const days = tripDays(d), nights = tripNights(d);
    const extras = d.extras.filter(x => x.amount > 0);
    costPreview.innerHTML = `
      <div class="kv-group">Основные</div>
      <div><dt>Проезд</dt><dd>${money(d.transport)}</dd></div>
      <div><dt>Жильё, ${nights} ${nightsWord(nights)}</dt><dd>${money(d.hotel * nights)}</dd></div>
      <div><dt>Суточные, ${days} ${daysWord(days)}</dt><dd>${money(d.perDiem * days)}</dd></div>
      <div class="kv-group">Дополнительные</div>
      ${extras.length ? extras.map(x => `<div><dt>${escapeHtml(x.name || 'Без названия')}</dt><dd>${money(x.amount)}</dd></div>`).join('')
        : '<div><dt>Нет</dt><dd>0 ₸</dd></div>'}
      <div class="total"><dt>Итого</dt><dd>${money(mainCost(d) + extrasCost(d))}</dd></div>`;
  }
  form.addEventListener('input', (e) => { e.target.removeAttribute?.('aria-invalid'); updateCostPreview(); });

  function validate(d) {
    const missing = ['object', 'city'].filter(k => !d[k]);
    missing.forEach(k => form.elements[k].setAttribute('aria-invalid', 'true'));
    const noDates = !d.start || !d.end;
    datesPicker.setInvalid(noDates);
    if (missing.length || noDates) {
      missing.length ? form.elements[missing[0]].focus() : datesPicker.focus();
      return noDates && !missing.length ? 'Выберите в календаре дни выезда и возвращения' : 'Заполните обязательные поля';
    }
    const unnamed = [...extrasList.querySelectorAll('.extra-row')].find(r =>
      !r.querySelector('[name="xname"]').value.trim() && Number(r.querySelector('[name="xamount"]').value) > 0);
    if (unnamed) { const inp = unnamed.querySelector('[name="xname"]'); inp.setAttribute('aria-invalid', 'true'); inp.focus(); return 'Назовите дополнительный расход'; }
    return '';
  }

  function setBusy(value, label) {
    busy = value;
    form.querySelectorAll('button').forEach(b => { b.disabled = value; });
    saveBtn.textContent = label;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = readForm();
    const error = validate(data);
    setError(error);
    if (error) return;
    // Пустые строки без суммы и названия не храним
    data.extras = data.extras.filter(x => x.name || x.amount);

    const old = findTrip(editingId);
    let coords = old && old.city === data.city ? { lat: old.lat, lng: old.lng } : null;
    if (!coords) {
      setBusy(true, 'Ищу город на карте...');
      try {
        coords = await geocodeCity(data.city);
        if (!coords) showToast('Город не найден на карте, поездка сохранена без точки');
      } catch (err) {
        showToast('Нет связи с сервером карт, поездка сохранена без точки');
      }
      setBusy(false, 'Сохранить');
    }
    const trip = normalizeTrip({ ...data, lat: coords?.lat ?? null, lng: coords?.lng ?? null });

    if (old) {
      Object.assign(old, trip, { id: old.id });
      logEvent('updated', old, `Изменена командировка: ${old.object}`);
      showToast('Изменения сохранены');
    } else {
      trip.id = Date.now();
      state.trips.push(trip);
      logEvent('added', trip, `Добавлена командировка: ${trip.object}`);
      showToast('Командировка добавлена');
    }
    saveTrips();
    dialog.close();
    const saved = old || trip;
    // Отметка «Текущая» одна на реестр: новая отметка заменяет прежнюю
    if (form.elements.isCurrent.checked) setCurrent(saved.id);
    else if (isManualCurrent(saved)) setCurrent(null);
    emitChange();
    // Из отчёта поездку правят на месте - карту показываем, только если открыт реестр
    if (saved.lat != null && parseRoute().view === 'trips') focusOnMap(saved);
  });

  $('addBtn').addEventListener('click', () => openDialog());
  wireDialog(dialog, () => busy);

  // ---------------------------------------------------------------
  //  Удаление
  // ---------------------------------------------------------------
  function askDelete(trip) {
    deletingId = trip.id;
    const hasReport = reportStatus(trip.id) !== 'none';
    $('confirmText').textContent = `«${trip.object}», ${trip.city}, ${dateRange(trip)}.${hasReport ? ' Отчёт о командировке тоже удалится.' : ''} Действие нельзя отменить.`;
    confirmDialog.showModal();
  }
  $('confirmDelete').addEventListener('click', () => {
    const trip = findTrip(deletingId);
    state.trips = state.trips.filter(t => t.id !== deletingId);
    delete state.reports[deletingId];
    if (String(state.currentId) === String(deletingId)) setCurrent(null);
    if (selectedId === deletingId) selectedId = null;
    saveTrips();
    saveReports();
    if (trip) logEvent('deleted', null, `Удалена командировка: ${trip.object}`);
    confirmDialog.close();
    emitChange();
    showToast('Командировка удалена');
  });
  wireDialog(confirmDialog);

  // ---------------------------------------------------------------
  //  Экспорт CSV
  // ---------------------------------------------------------------
  $('exportBtn').addEventListener('click', () => {
    const header = ['Объект', 'Город', 'Начало', 'Конец', 'Дней', 'Цель', 'Проезд', 'Жильё за ночь', 'Суточные',
      'Основные расходы', 'Дополнительные расходы', 'Состав дополнительных', 'Итого', 'Статус', 'Отчёт'];
    const rows = [...state.trips].sort((a, b) => parseDate(a.start) - parseDate(b.start)).map(t => [
      t.object, t.city, t.start, t.end, tripDays(t), t.purpose, t.transport, t.hotel, t.perDiem,
      mainCost(t), extrasCost(t), t.extras.filter(x => x.amount).map(x => `${x.name}: ${x.amount}`).join(', '),
      tripCost(t), STATUS[tripStatus(t)].label, REPORT_STATUS[reportStatus(t.id)].label
    ]);
    const csv = [header, ...rows].map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `komandirovki_${isoDate(new Date())}.csv`);
    showToast('Реестр скачан');
  });

  // ---------------------------------------------------------------
  function renderAll() {
    renderCurrent();
    renderStats();
    renderLegend();
    renderList();
    renderMap();
  }

  function show(params) {
    setTimeout(() => {
      map.invalidateSize();
      if (params.trip) focusOnMap(findTrip(params.trip));
    }, 50);
  }

  return { renderAll, show, openDialog, toggleFilter, getFilter: () => statusFilter, focusOnMap };
})();

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
