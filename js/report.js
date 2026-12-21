// =======================================================
//  Отчёт о служебной командировке.
//  Лист как в features/report Draftsman: структура слева, лист в центре,
//  данные справа. Текстовые разделы редактируются прямо на листе и
//  сохраняются сами; таблицы и подписи собираются из данных поездки.
//  Экспорт: Word (.docx через библиотеку docx) и печать / PDF.
// =======================================================

const Report = (() => {
  const view = $('reportView');
  let trip = null;
  let report = null;   // текущий отчёт (может быть ещё не сохранён)
  let saveTimer = null;
  let saveState = 'idle';
  let activeKey = null;

  // Разделы отчёта. editable - текст набирается на листе, generated - собирается из данных
  const SECTIONS = [
    { key: 'basis', title: 'Основание', editable: true,
      template: () => '<p>Приказ № ____ от «____» ____________ 20__ г. о направлении в служебную командировку.</p>' },
    { key: 'goal', title: 'Цель командировки', editable: true,
      template: (t) => `<p>${escapeHtml(t.purpose || 'Опишите цель поездки.')} на объекте «${escapeHtml(t.object)}», г. ${escapeHtml(t.city)}.</p>` },
    { key: 'route', title: 'Сроки и место', generated: routeTable },
    { key: 'work', title: 'Выполненная работа', editable: true,
      template: (t) => `<p>В период командировки выполнено:</p><ul><li>прибытие на объект «${escapeHtml(t.object)}» и согласование порядка работ с представителем заказчика;</li><li>визуальное и инструментальное обследование конструкций;</li><li>фотофиксация дефектов и повреждений.</li></ul>` },
    { key: 'results', title: 'Результаты', editable: true,
      template: () => '<p>Опишите полученные результаты и выявленные замечания.</p>' },
    { key: 'expenses', title: 'Расходы', generated: expensesTable, note: 'expNote',
      noteTemplate: () => '<p>Подтверждающие документы (билеты, счета за проживание, чеки АЗС) прилагаются к авансовому отчёту.</p>' },
    { key: 'sign', title: 'Подписи', generated: signBlock }
  ];
  const EDITABLE_KEYS = SECTIONS.flatMap(s => s.editable ? [s.key] : s.note ? [s.note] : []);

  function templateFor(key) {
    const s = SECTIONS.find(x => x.key === key);
    if (s) return s.template(trip);
    const withNote = SECTIONS.find(x => x.note === key);
    return withNote ? withNote.noteTemplate(trip) : '';
  }

  // Раздел «Результаты и выводы» стал «Результаты»: нетронутую старую заготовку меняем на новую
  const OLD_RESULTS = '<p>Опишите полученные результаты, выявленные замечания и дальнейшие действия.</p>';
  function migrateReport(r) {
    if (r.sections.results === OLD_RESULTS) r.sections.results = templateFor('results');
  }

  function blankReport() {
    const r = { status: 'draft', number: '1', date: isoDate(new Date()), sections: {} };
    EDITABLE_KEYS.forEach(k => { r.sections[k] = templateFor(k); });
    return r;
  }

  // ---------------------------------------------------------------
  //  Таблицы и подписи из данных
  // ---------------------------------------------------------------
  function routeTable(t) {
    const p = state.profile;
    return `
      <table class="rp-table">
        <tbody>
          <tr><th class="rp-th-left">Командированный</th><td>${escapeHtml(p.name)}${p.position ? ', ' + escapeHtml(p.position) : ''}</td></tr>
          <tr><th class="rp-th-left">Организация</th><td>${escapeHtml(p.organization)}</td></tr>
          <tr><th class="rp-th-left">Объект</th><td>${escapeHtml(t.object)}</td></tr>
          <tr><th class="rp-th-left">Место назначения</th><td>г. ${escapeHtml(t.city)}</td></tr>
          <tr><th class="rp-th-left">Период</th><td>с ${longDate(t.start)} по ${longDate(t.end)}, ${tripDays(t)} ${daysWord(tripDays(t))}</td></tr>
        </tbody>
      </table>`;
  }

  function expenseRows(t) {
    const days = tripDays(t), nights = tripNights(t);
    const main = [
      { name: 'Проезд', calc: 'по билетам', sum: t.transport },
      { name: 'Проживание', calc: `${money(t.hotel)} × ${nights} ${nightsWord(nights)}`, sum: t.hotel * nights },
      { name: 'Суточные', calc: `${money(t.perDiem)} × ${days} ${daysWord(days)}`, sum: t.perDiem * days }
    ];
    const extra = t.extras.filter(x => x.amount > 0).map(x => ({ name: x.name, calc: 'по чекам', sum: x.amount }));
    return { main, extra };
  }

  function expensesTable(t) {
    const { main, extra } = expenseRows(t);
    let n = 0;
    const row = (r) => `<tr><td class="rp-num-col">${++n}</td><td>${escapeHtml(r.name)}</td><td>${r.calc}</td><td class="rp-sum">${money(r.sum)}</td></tr>`;
    return `
      <table class="rp-table">
        <thead><tr><th class="rp-num-col">№</th><th>Статья</th><th>Расчёт</th><th>Сумма</th></tr></thead>
        <tbody>
          <tr class="rp-group"><td colspan="4">Основные расходы</td></tr>
          ${main.map(row).join('')}
          <tr class="rp-subtotal"><td></td><td colspan="2">Итого основные</td><td class="rp-sum">${money(mainCost(t))}</td></tr>
          <tr class="rp-group"><td colspan="4">Дополнительные расходы</td></tr>
          ${extra.length ? extra.map(row).join('') : '<tr><td></td><td colspan="3">Нет</td></tr>'}
          <tr class="rp-subtotal"><td></td><td colspan="2">Итого дополнительные</td><td class="rp-sum">${money(extrasCost(t))}</td></tr>
          <tr class="rp-total"><td></td><td colspan="2">Всего</td><td class="rp-sum">${money(tripCost(t))}</td></tr>
        </tbody>
      </table>`;
  }

  function signBlock() {
    const p = state.profile;
    return `
      <table class="rp-sign">
        <tbody>
          <tr><td>Командированный${p.position ? `<br><span class="rp-small">${escapeHtml(p.position)}</span>` : ''}</td><td class="rp-line"></td><td>${escapeHtml(shortName(p.name))}</td></tr>
          <tr><td>Руководитель</td><td class="rp-line"></td><td>____________</td></tr>
        </tbody>
      </table>
      <p class="rp-date">«____» ____________ 20__ г.</p>`;
  }

  // Фамилия И. О.
  function shortName(name) {
    const parts = String(name).trim().split(/\s+/);
    if (parts.length < 2) return name;
    return `${parts[1].charAt(0)}. ${parts[0]}`;
  }

  // ---------------------------------------------------------------
  //  Экран
  // ---------------------------------------------------------------
  function render(params) {
    trip = findTrip(params.id);
    if (!trip) {
      view.innerHTML = `<div class="empty">${icon('fileText')}<p class="empty-title">Командировка не найдена</p>
        <p class="empty-text">Возможно, её удалили.</p><a class="btn outline" href="#/">${icon('arrowLeft')}К реестру</a></div>`;
      return;
    }
    // Шаблон собирается при открытии, а в хранилище отчёт попадает с первой правкой
    report = state.reports[trip.id] ? structuredClone(state.reports[trip.id]) : blankReport();
    EDITABLE_KEYS.forEach(k => { if (report.sections[k] == null) report.sections[k] = templateFor(k); });
    migrateReport(report);
    saveState = state.reports[trip.id] ? 'saved' : 'idle';

    view.innerHTML = `
      <div class="report-head">
        <div class="section-title">
          <span class="title-row">
            <h1>Отчёт о командировке</h1>
            <span id="rpBadge"></span>
          </span>
          <p class="muted-13">${escapeHtml(trip.object)} · ${escapeHtml(trip.city)} · ${dateRange(trip)}</p>
        </div>
        <div class="section-actions">
          <span class="save-state" id="rpSave" aria-live="polite"></span>
          <button type="button" class="btn outline" data-act="print">${icon('printer')}Печать</button>
          <button type="button" class="btn" data-act="docx">${icon('fileDown')}Скачать Word</button>
        </div>
      </div>

      <div class="report-grid">
        <nav class="rp-outline" aria-label="Структура отчёта">
          <h2 class="rp-side-title">Структура</h2>
          <ol id="rpOutline">
            <li><button type="button" data-goto="rp-top">Титул</button></li>
            ${SECTIONS.map((s, i) => `<li><button type="button" data-goto="sec-${s.key}"><span class="rp-num">${i + 1}</span>${s.title}${s.generated ? `<span class="rp-auto" title="Собирается из данных">авто</span>` : ''}</button></li>`).join('')}
          </ol>
        </nav>

        <div class="rp-stage">
          <div class="rp-toolbar" role="toolbar" aria-label="Форматирование">
            ${tool('undo', 'undo', 'Отменить')}${tool('redo', 'redo', 'Повторить')}<span class="tb-sep"></span>
            ${tool('bold', 'bold', 'Жирный')}${tool('italic', 'italic', 'Курсив')}${tool('underline', 'underline', 'Подчёркнутый')}<span class="tb-sep"></span>
            ${tool('insertUnorderedList', 'list', 'Маркированный список')}${tool('insertOrderedList', 'listOrdered', 'Нумерованный список')}<span class="tb-sep"></span>
            <button type="button" class="btn ghost xs tb-reset" data-reset disabled>${icon('rotateCcw')}Исходный текст раздела</button>
          </div>
          <div class="rp-canvas">
            <article class="rp-paper" id="rpPaper">${paperHtml()}</article>
          </div>
        </div>

        <aside class="rp-inspector" id="rpInspector"></aside>
      </div>`;

    bindPaper();
    renderBadge();
    renderSaveState();
    renderInspector();
  }

  function tool(cmd, ic, label) {
    return `<button type="button" class="btn ghost icon-sm tb" data-cmd="${cmd}" aria-label="${label}" title="${label}">${icon(ic)}</button>`;
  }

  function paperHtml() {
    const p = state.profile;
    return `
      <header class="rp-title-block" id="rp-top">
        <p class="rp-org">${escapeHtml(p.organization)}</p>
        <h2 class="rp-title">ОТЧЁТ</h2>
        <p class="rp-subtitle">о служебной командировке № <span class="rp-inline" contenteditable="true" data-inline="number" spellcheck="false">${escapeHtml(report.number)}</span> от ${longDate(report.date)}</p>
      </header>
      ${SECTIONS.map((s, i) => `
        <section class="rp-section" id="sec-${s.key}" data-key="${s.key}">
          <h3 class="rp-heading">${i + 1}. ${s.title}</h3>
          ${s.editable ? `<div class="rp-prose rp-editable" contenteditable="true" data-field="${s.key}" aria-label="${s.title}">${report.sections[s.key]}</div>` : ''}
          ${s.generated ? `<div class="rp-generated" title="Собирается из данных командировки и профиля">${s.generated(trip)}</div>` : ''}
          ${s.note ? `<div class="rp-prose rp-editable" contenteditable="true" data-field="${s.note}" aria-label="Примечание к расходам">${report.sections[s.note]}</div>` : ''}
        </section>`).join('')}`;
  }

  function renderBadge() {
    const ready = report.status === 'ready' && state.reports[trip.id];
    $('rpBadge').innerHTML = ready
      ? `<span class="badge tone-done">${icon('circleCheck')}Готов</span>`
      : `<span class="badge tone-planned">${icon('pencil')}Черновик</span>`;
  }

  function renderSaveState() {
    const el = $('rpSave');
    if (!el) return;
    el.textContent = { idle: 'Изменения сохраняются сами', saving: 'Сохраняю...', saved: 'Сохранено', error: 'Не удалось сохранить' }[saveState];
    el.classList.toggle('error', saveState === 'error');
  }

  function renderInspector() {
    const p = state.profile;
    const ready = report.status === 'ready' && state.reports[trip.id];
    const s = tripStatus(trip);
    $('rpInspector').innerHTML = `
      <section class="insp-section">
        <h2>Командировка</h2>
        <dl class="insp-dl">
          <div><dt>Объект</dt><dd>${escapeHtml(trip.object)}</dd></div>
          <div><dt>Город</dt><dd>${escapeHtml(trip.city)}</dd></div>
          <div><dt>Период</dt><dd>${dateRange(trip)}, ${tripDays(trip)} ${daysWord(tripDays(trip))}</dd></div>
          <div><dt>Статус</dt><dd>${statusBadge(s)}</dd></div>
          <div><dt>Сотрудник</dt><dd>${escapeHtml(p.name)}</dd></div>
        </dl>
      </section>
      <section class="insp-section">
        <h2>Расходы</h2>
        <dl class="insp-dl">
          <div><dt>Основные</dt><dd>${money(mainCost(trip))}</dd></div>
          <div><dt>Дополнительные</dt><dd>${money(extrasCost(trip))}</dd></div>
          <div><dt>Всего</dt><dd class="strong">${money(tripCost(trip))}</dd></div>
        </dl>
      </section>
      <section class="insp-section">
        <p class="muted-xs">Таблицы «Сроки и место», «Расходы» и подписи собираются из командировки и профиля. Чтобы их изменить, поправьте данные: отчёт обновится сам.</p>
        <div class="insp-links">
          <button type="button" class="btn outline xs" data-act="editTrip">${icon('pencil')}Командировка</button>
          <button type="button" class="btn outline xs" data-act="profile">${icon('user')}Профиль</button>
          <a class="btn outline xs" href="#/calculator/${trip.id}">${icon('calculator')}Командировочные</a>
        </div>
      </section>
      <div class="insp-actions">
        ${ready
          ? `<button type="button" class="btn outline" data-act="draft">${icon('pencil')}Вернуть в черновик</button>`
          : `<button type="button" class="btn" data-act="ready">${icon('fileCheck')}Отметить готовым</button>`}
      </div>`;
  }

  // ---------------------------------------------------------------
  //  Правка на листе
  // ---------------------------------------------------------------
  function bindPaper() {
    const paper = $('rpPaper');
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}

    paper.addEventListener('input', (e) => {
      const field = e.target.closest('[data-field]');
      const inline = e.target.closest('[data-inline]');
      if (field) report.sections[field.dataset.field] = cleanHtml(field.innerHTML);
      if (inline) report.number = inline.textContent.trim();
      scheduleSave();
    });

    // Вставка - только текстом: чужое оформление ломало бы вид листа и Word
    paper.addEventListener('paste', (e) => {
      if (!e.target.closest('[contenteditable="true"]')) return;
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, text);
    });

    // В номере отчёта Enter не нужен
    paper.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.closest('[data-inline]')) { e.preventDefault(); e.target.blur(); }
    });

    paper.addEventListener('focusin', (e) => {
      const field = e.target.closest('[data-field]');
      activeKey = field ? field.dataset.field : null;
      view.querySelector('[data-reset]').disabled = !activeKey;
      const sec = e.target.closest('.rp-section');
      paper.querySelectorAll('.rp-section').forEach(s => s.toggleAttribute('data-selected', s === sec));
      view.querySelectorAll('#rpOutline button').forEach(b => b.toggleAttribute('data-active', sec && b.dataset.goto === sec.id));
    });
  }

  // Ячейки и пустые абзацы, которые оставляет contenteditable
  function cleanHtml(html) {
    return html.replace(/<div>/g, '<p>').replace(/<\/div>/g, '</p>').replace(/\sstyle="[^"]*"/g, '');
  }

  function persist() {
    state.reports[trip.id] = { ...report, updatedAt: new Date().toISOString() };
    saveReports();
  }

  function scheduleSave() {
    saveState = 'saving';
    renderSaveState();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const first = !state.reports[trip.id];
      try {
        persist();
        saveState = 'saved';
      } catch (e) {
        saveState = 'error';
      }
      renderSaveState();
      if (first) { renderBadge(); emitChange(); }
    }, 600);
  }

  view.addEventListener('mousedown', (e) => {
    // Кнопки панели не должны забирать фокус у текста, иначе команда ничего не выделит
    if (e.target.closest('.rp-toolbar button')) e.preventDefault();
  });

  view.addEventListener('click', (e) => {
    const cmd = e.target.closest('[data-cmd]')?.dataset.cmd;
    if (cmd) {
      if (!document.activeElement?.closest?.('.rp-editable')) { showToast('Поставьте курсор в текст раздела'); return; }
      document.execCommand(cmd, false, null);
      return;
    }
    if (e.target.closest('[data-reset]') && activeKey) {
      const el = view.querySelector(`[data-field="${activeKey}"]`);
      el.innerHTML = templateFor(activeKey);
      report.sections[activeKey] = el.innerHTML;
      scheduleSave();
      showToast('Раздел возвращён к исходному тексту');
      return;
    }
    const go = e.target.closest('[data-goto]');
    if (go) { $(go.dataset.goto).scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }

    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'print') printReport();
    if (act === 'docx') exportDocx();
    if (act === 'editTrip') Trips.openDialog(trip);
    if (act === 'profile') Shell.openProfile();
    if (act === 'ready' || act === 'draft') {
      clearTimeout(saveTimer);
      report.status = act === 'ready' ? 'ready' : 'draft';
      persist();
      saveState = 'saved';
      if (act === 'ready') logEvent('report', trip, `Отчёт готов: ${trip.object}`);
      renderBadge(); renderSaveState(); renderInspector();
      emitChange();
      showToast(act === 'ready' ? 'Отчёт отмечен готовым' : 'Отчёт возвращён в черновик');
    }
  });

  // Данные поездки или профиля поменялись - обновить таблицы, не трогая набранный текст
  function refreshGenerated() {
    if (!trip || view.hidden) return;
    trip = findTrip(trip.id);
    if (!trip) return;
    SECTIONS.filter(s => s.generated).forEach(s => {
      const box = view.querySelector(`#sec-${s.key} .rp-generated`);
      if (box) box.innerHTML = s.generated(trip);
    });
    const org = view.querySelector('.rp-org');
    if (org) org.textContent = state.profile.organization;
    renderInspector();
  }

  // ---------------------------------------------------------------
  //  Печать / PDF
  // ---------------------------------------------------------------
  function printReport() {
    document.body.classList.add('printing-report');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-report'), 500);
  }

  // ---------------------------------------------------------------
  //  Экспорт в Word
  // ---------------------------------------------------------------
  function fileName(ext) {
    const safe = trip.object.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, '_').slice(0, 60);
    return `Otchet_${safe}_${trip.start}.${ext}`;
  }

  async function exportDocx() {
    if (!window.docx) {
      // Библиотека не загрузилась (нет сети) - отдаём документ Word в HTML-разметке
      exportWordHtml();
      return;
    }
    try {
      const blob = await window.docx.Packer.toBlob(buildDocx());
      downloadBlob(blob, fileName('docx'));
      showToast('Отчёт скачан в формате Word');
    } catch (err) {
      console.error(err);
      exportWordHtml();
    }
  }

  function buildDocx() {
    const D = window.docx;
    const SIZE = 24; // 12 pt
    const FONT = 'Times New Roman';
    let listInstance = 0;

    const run = (text, fmt = {}) => new D.TextRun({ text, bold: fmt.bold, italics: fmt.italic, underline: fmt.underline ? {} : undefined, break: fmt.break, size: fmt.size || SIZE, font: FONT });

    // Строчные узлы -> TextRun с сохранением жирного, курсива и подчёркивания
    function runsOf(node, fmt = {}) {
      const out = [];
      node.childNodes.forEach(ch => {
        if (ch.nodeType === 3) {
          const text = ch.textContent.replace(/\s+/g, ' ');
          if (text) out.push(run(text, fmt));
        } else if (ch.nodeType === 1) {
          const tag = ch.tagName;
          if (tag === 'BR') { out.push(run('', { ...fmt, break: 1 })); return; }
          if (tag === 'UL' || tag === 'OL') return;
          out.push(...runsOf(ch, {
            bold: fmt.bold || tag === 'B' || tag === 'STRONG',
            italic: fmt.italic || tag === 'I' || tag === 'EM',
            underline: fmt.underline || tag === 'U'
          }));
        }
      });
      return out;
    }

    const para = (children, opts = {}) => new D.Paragraph({
      children, alignment: opts.align || D.AlignmentType.JUSTIFIED,
      indent: opts.noIndent ? undefined : { firstLine: D.convertMillimetersToTwip(12.5) },
      spacing: { after: opts.after ?? 120, line: 276 }, ...opts.extra
    });

    // Блоки раздела -> абзацы и списки
    function blocksOf(container) {
      const out = [];
      container.childNodes.forEach(node => {
        if (node.nodeType === 3) {
          if (node.textContent.trim()) out.push(para([run(node.textContent.trim())]));
          return;
        }
        if (node.nodeType !== 1) return;
        const tag = node.tagName;
        if (tag === 'UL' || tag === 'OL') {
          const instance = ++listInstance;
          node.querySelectorAll(':scope > li').forEach(li => {
            out.push(new D.Paragraph({
              children: runsOf(li),
              numbering: { reference: tag === 'UL' ? 'bullets' : 'numbers', level: 0, instance },
              alignment: D.AlignmentType.JUSTIFIED, spacing: { after: 60, line: 276 }
            }));
          });
        } else {
          const runs = runsOf(node);
          if (runs.length) out.push(para(runs));
        }
      });
      return out;
    }

    const border = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' };
    const borders = { top: border, bottom: border, left: border, right: border };
    const cell = (text, opts = {}) => new D.TableCell({
      children: [new D.Paragraph({ children: [run(text, { bold: opts.bold, size: 22 })], alignment: opts.align || D.AlignmentType.LEFT })],
      columnSpan: opts.span, borders: opts.noBorder ? undefined : borders,
      width: opts.width ? { size: opts.width, type: D.WidthType.PERCENTAGE } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 }, verticalAlign: D.VerticalAlign.CENTER
    });
    const table = (rows, widths) => new D.Table({
      rows: rows.map(cells => new D.TableRow({ children: cells })),
      width: { size: 100, type: D.WidthType.PERCENTAGE }, columnWidths: widths
    });

    const p = state.profile;
    const days = tripDays(trip);
    const { main, extra } = expenseRows(trip);
    const R = D.AlignmentType.RIGHT, C = D.AlignmentType.CENTER;
    const plain = (s) => s.replace(/&times;|×/g, 'x');

    const route = table([
      [cell('Командированный', { bold: true, width: 32 }), cell(`${p.name}${p.position ? ', ' + p.position : ''}`, { width: 68 })],
      [cell('Организация', { bold: true }), cell(p.organization)],
      [cell('Объект', { bold: true }), cell(trip.object)],
      [cell('Место назначения', { bold: true }), cell(`г. ${trip.city}`)],
      [cell('Период', { bold: true }), cell(`с ${longDate(trip.start)} по ${longDate(trip.end)}, ${days} ${daysWord(days)}`)]
    ]);

    let n = 0;
    const exRow = (r) => [cell(String(++n), { align: C }), cell(r.name), cell(plain(r.calc)), cell(money(r.sum), { align: R })];
    const group = (title) => [cell(title, { bold: true, span: 4 })];
    const sub = (title, sum, bold) => [cell(''), cell(title, { bold, span: 2 }), cell(money(sum), { bold, align: R })];
    const expenses = table([
      [cell('№', { bold: true, align: C, width: 8 }), cell('Статья', { bold: true, align: C, width: 37 }), cell('Расчёт', { bold: true, align: C, width: 33 }), cell('Сумма', { bold: true, align: C, width: 22 })],
      group('Основные расходы'), ...main.map(exRow), sub('Итого основные', mainCost(trip)),
      group('Дополнительные расходы'), ...(extra.length ? extra.map(exRow) : [[cell(''), cell('Нет', { span: 3 })]]),
      sub('Итого дополнительные', extrasCost(trip)), sub('Всего', tripCost(trip), true)
    ]);

    const signCell = (text) => new D.TableCell({ children: [new D.Paragraph({ children: [run(text)] })], borders: { top: { style: D.BorderStyle.NONE }, bottom: { style: D.BorderStyle.NONE }, left: { style: D.BorderStyle.NONE }, right: { style: D.BorderStyle.NONE } }, margins: { top: 200 } });
    const lineCell = () => new D.TableCell({ children: [new D.Paragraph('')], borders: { top: { style: D.BorderStyle.NONE }, left: { style: D.BorderStyle.NONE }, right: { style: D.BorderStyle.NONE }, bottom: border } });
    const signs = new D.Table({
      width: { size: 100, type: D.WidthType.PERCENTAGE },
      rows: [
        new D.TableRow({ children: [signCell(`Командированный${p.position ? ', ' + p.position : ''}`), lineCell(), signCell(shortName(p.name))] }),
        new D.TableRow({ children: [signCell('Руководитель'), lineCell(), signCell('____________')] })
      ]
    });

    // Разделы в том же порядке, что на листе; текст берём прямо с листа
    const body = [];
    SECTIONS.forEach((s, i) => {
      body.push(new D.Paragraph({ children: [run(`${i + 1}. ${s.title}`, { bold: true })], spacing: { before: 240, after: 120 }, keepNext: true }));
      if (s.editable) body.push(...blocksOf(htmlBox(report.sections[s.key])));
      if (s.key === 'route') body.push(route);
      if (s.key === 'expenses') { body.push(expenses); body.push(...blocksOf(htmlBox(report.sections[s.note]))); }
      if (s.key === 'sign') { body.push(signs); body.push(para([run('«____» ____________ 20__ г.')], { noIndent: true, extra: { spacing: { before: 240 } } })); }
    });

    const bulletLevel = { level: 0, format: D.LevelFormat.BULLET, text: '-', alignment: D.AlignmentType.LEFT,
      style: { paragraph: { indent: { left: D.convertMillimetersToTwip(12.5), hanging: D.convertMillimetersToTwip(5) } } } };
    const numberLevel = { level: 0, format: D.LevelFormat.DECIMAL, text: '%1.', alignment: D.AlignmentType.LEFT,
      style: { paragraph: { indent: { left: D.convertMillimetersToTwip(12.5), hanging: D.convertMillimetersToTwip(6) } } } };

    return new D.Document({
      creator: p.name,
      title: `Отчёт о командировке: ${trip.object}`,
      styles: { default: { document: { run: { font: FONT, size: SIZE } } } },
      numbering: { config: [{ reference: 'bullets', levels: [bulletLevel] }, { reference: 'numbers', levels: [numberLevel] }] },
      sections: [{
        properties: { page: { margin: {
          top: D.convertMillimetersToTwip(20), bottom: D.convertMillimetersToTwip(20),
          left: D.convertMillimetersToTwip(30), right: D.convertMillimetersToTwip(15) } } },
        footers: { default: new D.Footer({ children: [new D.Paragraph({ alignment: C, children: [new D.TextRun({ children: [D.PageNumber.CURRENT], size: 20, font: FONT })] })] }) },
        children: [
          new D.Paragraph({ alignment: C, children: [run(p.organization)], spacing: { after: 240 } }),
          new D.Paragraph({ alignment: C, children: [run('ОТЧЁТ', { bold: true, size: 28 })] }),
          new D.Paragraph({ alignment: C, children: [run(`о служебной командировке № ${report.number || '___'} от ${longDate(report.date)}`)], spacing: { after: 240 } }),
          ...body
        ]
      }]
    });
  }

  function htmlBox(html) {
    const box = document.createElement('div');
    box.innerHTML = html || '';
    return box;
  }

  // Запасной путь без библиотеки: Word открывает HTML-документ с расширением .doc
  function exportWordHtml() {
    const paper = $('rpPaper').cloneNode(true);
    paper.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8">
      <style>body{font-family:'Times New Roman';font-size:12pt}h2,h3{font-size:12pt}.rp-title-block{text-align:center}
      table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:3pt 5pt;font-size:11pt}.rp-sign td{border:0}.rp-line{border-bottom:1px solid #000!important}</style>
      </head><body>${paper.innerHTML}</body></html>`;
    downloadBlob(new Blob(['\uFEFF' + html], { type: 'application/msword' }), fileName('doc'));
    showToast('Библиотека Word недоступна, скачан упрощённый .doc');
  }

  onChange(refreshGenerated);

  return { render };
})();
