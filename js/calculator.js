// =======================================================
//  Расчёт командировочных: суточные за дни поездки и расчёт по
//  авансовому отчёту (расходы к возмещению минус выданный аванс).
//  Оклад и удержания сюда не входят: считаем только командировочные.
// =======================================================

const Calc = (() => {
  const view = $('calcView');
  let current = null; // входные данные на экране

  function defaultsFor(trip) {
    const saved = trip ? (store.get(KEYS.calc, {})[trip.id] || {}) : {};
    return {
      tripId: trip ? trip.id : '',
      days: trip ? tripDays(trip) : 1,
      perDiem: trip ? trip.perDiem : 0,
      expenses: trip ? reimbursable(trip) : 0,
      advance: Number(saved.advance) || 0,
      // Аванс вводили сами - иначе ноль в поле ничего не значит
      advanceSet: !!saved.advanceSet
    };
  }

  function compute(d) {
    const perDiemTotal = d.perDiem * d.days;
    const settlement = d.expenses - d.advance;
    return { perDiemTotal, settlement, total: perDiemTotal + settlement };
  }

  function num(name, label, value, opts = {}) {
    const { suffix = '₸', step = 100, min = 0, hint = '', readonly = false } = opts;
    return `
      <label class="field">
        <span class="field-label">${label}${hint ? `<span class="field-hint" title="${escapeHtml(hint)}" aria-label="${escapeHtml(hint)}">${icon('info')}</span>` : ''}</span>
        <span class="input-unit">
          <input class="input" type="number" name="${name}" min="${min}" step="${step}" value="${value}" ${readonly ? 'readonly' : ''}>
          <span class="unit">${suffix}</span>
        </span>
      </label>`;
  }

  // Состав расходов к возмещению - строками, как в отчёте
  function expenseLines(trip) {
    if (!trip) return '';
    const nights = tripNights(trip);
    const rows = [
      ['Проезд', trip.transport, 'основной'],
      [`Жильё, ${nights} ${nightsWord(nights)}`, trip.hotel * nights, 'основной'],
      ...trip.extras.filter(x => x.amount > 0).map(x => [x.name, x.amount, 'дополнительный'])
    ];
    return `
      <dl class="kv">
        ${rows.map(([name, sum, kind]) => `<div><dt>${escapeHtml(name)} <span class="muted-xs">· ${kind}</span></dt><dd>${money(sum)}</dd></div>`).join('')}
        <div class="total"><dt>Итого к возмещению</dt><dd>${money(reimbursable(trip))}</dd></div>
      </dl>
      <p class="muted-xs">Суммы берутся из командировки. Чтобы их поменять, измените командировку в реестре.</p>`;
  }

  function render(params) {
    const trip = params.id ? findTrip(params.id) : null;
    current = defaultsFor(trip);
    const options = [...state.trips].sort((a, b) => parseDate(b.start) - parseDate(a.start))
      .map(t => `<option value="${t.id}" ${String(t.id) === String(current.tripId) ? 'selected' : ''}>${escapeHtml(t.object)} · ${escapeHtml(t.city)} · ${dateRange(t)}</option>`).join('');

    view.innerHTML = `
      <div class="section-head">
        <div class="section-title">
          <span class="title-row"><h1>Командировочные</h1></span>
          <p class="muted-13">Суточные за дни поездки и расчёт по авансовому отчёту: сколько доплатить сотруднику или сколько он возвращает</p>
        </div>
      </div>

      <div class="calc-grid">
        <form class="calc-form" id="calcForm" novalidate>
          <section class="panel">
            <div class="form-section-head"><h4>Командировка</h4><span class="muted-xs">подставит дни, суточные и расходы</span></div>
            <label class="field">
              <span class="field-label">Поездка</span>
              <select class="input select" name="tripId">
                <option value="">Без привязки, ввести вручную</option>${options}
              </select>
            </label>
          </section>

          <section class="panel">
            <div class="form-section-head"><h4>Суточные</h4><span class="muted-xs">за каждый день командировки</span></div>
            <div class="form-grid">
              ${num('days', 'Дней в командировке', current.days, { suffix: 'дн.', step: 1, min: 1, hint: 'Считаются все дни, включая выходные и дни в дороге' })}
              ${num('perDiem', 'Суточные в день', current.perDiem)}
            </div>
          </section>

          <section class="panel">
            <div class="form-section-head"><h4>Авансовый отчёт</h4><span class="muted-xs">возврат потраченного</span></div>
            <div class="form-grid">
              ${num('expenses', 'Расходы к возмещению', current.expenses, { hint: 'Проезд, жильё и дополнительные расходы без суточных', readonly: !!trip })}
              ${num('advance', 'Выдан аванс', current.advance, { hint: 'Сколько денег сотрудник получил до поездки' })}
            </div>
            ${expenseLines(trip)}
          </section>
        </form>

        <aside class="panel calc-result" id="calcResult" aria-live="polite"></aside>

        <div class="calc-side" id="calcSide">
          <section class="panel calc-card" id="calcChart" aria-labelledby="calcChartTitle"></section>
          <section class="panel calc-card" id="calcCheck" aria-labelledby="calcCheckTitle"></section>
        </div>
      </div>`;

    const form = view.querySelector('#calcForm');
    form.addEventListener('input', onInput);
    form.addEventListener('change', onInput);
    renderResult();
  }

  function readForm() {
    const f = view.querySelector('#calcForm').elements;
    const n = (k) => Math.max(0, Number(f[k].value) || 0);
    return { tripId: f.tripId.value, days: Math.max(1, n('days')), perDiem: n('perDiem'), expenses: n('expenses'), advance: n('advance') };
  }

  function onInput(e) {
    // Смена поездки - подставить её данные заново
    if (e.target.name === 'tripId') {
      if (e.type === 'change') location.hash = e.target.value ? `#/calculator/${e.target.value}` : '#/calculator';
      return;
    }
    const advanceSet = current.advanceSet || e.target.name === 'advance';
    current = { ...readForm(), advanceSet };
    if (current.tripId) {
      const all = store.get(KEYS.calc, {});
      all[current.tripId] = { advance: current.advance, advanceSet };
      store.set(KEYS.calc, all);
    }
    renderResult();
  }

  function renderResult() {
    const d = current;
    const r = compute(d);
    const trip = d.tripId ? findTrip(d.tripId) : null;
    const settleLabel = r.settlement >= 0 ? 'К доплате сотруднику' : 'Сотрудник возвращает';

    $('calcResult').innerHTML = `
      <div class="calc-head">
        <span class="muted-xs">Командировочные за поездку</span>
        <span class="calc-big">${money(r.perDiemTotal)}</span>
        <span class="muted-13">${trip ? `${escapeHtml(trip.object)} · ${dateRange(trip)}` : 'расчёт без привязки к поездке'}</span>
      </div>

      <dl class="kv">
        <div class="kv-group">Суточные</div>
        <div><dt>${money(d.perDiem)} × ${d.days} ${daysWord(d.days)}</dt><dd>${money(r.perDiemTotal)}</dd></div>
      </dl>

      <dl class="kv">
        <div class="kv-group">Авансовый отчёт</div>
        <div><dt>Расходы к возмещению</dt><dd>${money(d.expenses)}</dd></div>
        <div><dt>Выдан аванс</dt><dd>- ${money(d.advance)}</dd></div>
        <div class="total"><dt>${settleLabel}</dt><dd class="${r.settlement < 0 ? 'neg' : ''}">${money(Math.abs(r.settlement))}</dd></div>
      </dl>

      <div class="calc-total">
        <span>Всего сотруднику после командировки</span>
        <b>${money(r.total)}</b>
      </div>
      <p class="muted-xs calc-note">Суточные плюс возмещение расходов минус аванс. ${r.total < 0 ? 'Сумма отрицательная: аванс больше, чем положено, разницу сотрудник возвращает.' : ''}</p>

      ${trip ? `<div class="calc-actions"><a class="btn outline" href="#/report/${trip.id}">${icon('fileText')}Отчёт о командировке</a></div>` : ''}`;

    renderChart(trip);
    renderCheck(trip, r);
  }

  // ---------- Аналитика расходов: доли статей в расходах к возмещению ----------
  const pct = (part, total) => total > 0 ? Math.round(part / total * 1000) / 10 : 0;
  const pctText = (p) => p.toLocaleString(LOCALE, { maximumFractionDigits: 1 }) + ' %';

  function renderChart(trip) {
    const head = `<div class="form-section-head"><h4 id="calcChartTitle">Аналитика расходов</h4><span class="muted-xs">к возмещению, без суточных</span></div>`;
    const el = $('calcChart');
    if (!trip) {
      el.innerHTML = head + `<p class="calc-empty muted-13">Выберите поездку, чтобы увидеть, из чего складываются расходы.</p>`;
      return;
    }
    const parts = expenseBreakdown(trip);
    const total = parts.reduce((s, p) => s + p.amount, 0);
    if (total <= 0) {
      el.innerHTML = head + `<p class="calc-empty muted-13">В командировке пока нет сумм расходов. Добавьте их в окне «Изменить».</p>`;
      return;
    }
    // Кольцо: окружность длиной 100, сегменты по порядку статей
    let offset = 0;
    const R = 15.9155;
    const arcs = parts.filter(p => p.amount > 0).map(p => {
      const share = p.amount / total * 100;
      const gap = share < 100 ? 0.6 : 0;
      const arc = `<circle class="donut-seg seg-${p.key}" cx="21" cy="21" r="${R}" stroke-dasharray="${Math.max(share - gap, 0.1)} ${100 - Math.max(share - gap, 0.1)}" stroke-dashoffset="${25 - offset}"></circle>`;
      offset += share;
      return arc;
    }).join('');
    const top = parts.reduce((a, b) => b.amount > a.amount ? b : a);
    el.innerHTML = head + `
      <div class="donut-wrap">
        <figure class="donut" role="img" aria-label="${parts.map(p => `${p.label}: ${money(p.amount)}, ${pctText(pct(p.amount, total))}`).join('; ')}">
          <svg viewBox="0 0 42 42" aria-hidden="true">
            <circle class="donut-track" cx="21" cy="21" r="${R}"></circle>${arcs}
          </svg>
          <figcaption><b>${money(total)}</b><span class="muted-xs">всего</span></figcaption>
        </figure>
        <ul class="donut-legend">
          ${parts.map(p => `
            <li class="${p.amount > 0 ? '' : 'is-zero'}">
              <span class="swatch seg-${p.key}" aria-hidden="true"></span>
              <span class="lg-name">${p.label}${p.note ? `<span class="muted-xs">${escapeHtml(p.note)}</span>` : ''}</span>
              <span class="lg-sum">${p.amount > 0 ? money(p.amount) : 'нет'}</span>
              <span class="lg-pct muted-xs">${pctText(pct(p.amount, total))}</span>
            </li>`).join('')}
        </ul>
      </div>
      <p class="muted-xs">Больше всего ушло на статью «${top.label.toLowerCase()}»: ${pctText(pct(top.amount, total))} расходов.</p>`;
  }

  // ---------- Проверка отчёта: что уже заполнено для расчёта ----------
  function renderCheck(trip, r) {
    const d = current;
    const zeroExtras = trip ? trip.extras.filter(x => !(x.amount > 0)).map(x => x.name || 'без названия') : [];
    const items = [];

    if (d.expenses > 0 && !zeroExtras.length) items.push(['done', 'Расходы учтены', `${money(d.expenses)} к возмещению`]);
    else if (d.expenses > 0) items.push(['warn', 'Расходы учтены не полностью', `Без суммы: ${zeroExtras.map(n => `«${escapeHtml(n)}»`).join(', ')}`]);
    else items.push(['todo', 'Расходы не учтены', trip ? 'В командировке нет сумм расходов' : 'Укажите расходы к возмещению']);

    if (d.advanceSet) items.push(['done', 'Аванс учтён', d.advance > 0 ? `Выдано ${money(d.advance)}` : 'Аванс не выдавался']);
    else items.push(['todo', 'Аванс не указан', 'Введите выданную сумму, при отсутствии аванса - 0']);

    if (d.perDiem > 0 && d.days > 0) items.push(['done', 'Суточные рассчитаны', `${money(d.perDiem)} × ${d.days} ${daysWord(d.days)} = ${money(r.perDiemTotal)}`]);
    else items.push(['todo', 'Суточные не рассчитаны', 'Укажите ставку суточных в день']);

    const ready = items.every(i => i[0] === 'done');
    if (ready) items.push(['done', 'Итоговая сумма рассчитана', `Всего сотруднику ${money(r.total)}`]);
    else items.push(['todo', 'Итоговая сумма не рассчитана', 'Сначала заполните пункты выше']);

    const doneCount = items.filter(i => i[0] === 'done').length;
    const look = { done: 'circleCheck', warn: 'circleAlert', todo: 'circleDashed' };
    $('calcCheck').innerHTML = `
      <div class="form-section-head"><h4 id="calcCheckTitle">Проверка отчёта</h4><span class="muted-xs">${doneCount} из ${items.length}</span></div>
      <div class="check-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${doneCount}" aria-label="Готовность расчёта"><span style="width:${doneCount / items.length * 100}%"></span></div>
      <ul class="checklist">
        ${items.map(([s, title, sub]) => `
          <li class="is-${s}">${icon(look[s])}<span><b>${title}</b><span class="muted-xs">${sub}</span></span></li>`).join('')}
      </ul>
      ${trip && ready ? `<a class="btn outline xs" href="#/report/${trip.id}">${icon('fileText')}Перейти к отчёту</a>` : ''}`;
  }

  return { render, compute, defaultsFor };
})();
