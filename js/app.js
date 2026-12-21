// =======================================================
//  Маршруты и запуск. Адреса в hash, чтобы работало и с file://:
//    #/                  реестр (#/?trip=ID - показать поездку на карте)
//    #/report/ID         отчёт о командировке
//    #/calculator[/ID]   командировочные (суточные и аванс)
//  При переносе в Draftsman это станут маршруты TanStack Router
//  (/app/trips, /app/trips/$id/report, /app/trips/allowance).
// =======================================================

function parseRoute() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  const params = Object.fromEntries(new URLSearchParams(query));
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'report' && parts[1]) return { view: 'report', params: { ...params, id: parts[1] } };
  if (parts[0] === 'calculator') return { view: 'calculator', params: { ...params, id: parts[1] } };
  return { view: 'trips', params };
}

let currentView = null;

function crumbsFor(view, params) {
  const home = { label: 'Командировки', href: '#/' };
  if (view === 'report') {
    const trip = findTrip(params.id);
    return [home, ...(trip ? [{ label: trip.object, href: `#/?trip=${trip.id}` }] : []), { label: 'Отчёт' }];
  }
  if (view === 'calculator') return [home, { label: 'Командировочные' }];
  return [{ label: 'Командировки' }];
}

function route() {
  const { view, params } = parseRoute();
  closePopover();
  document.querySelectorAll('[data-view]').forEach(el => { el.hidden = el.dataset.view !== view; });
  // Отчёт и командировочные - части раздела «Командировки»
  Shell.setActiveNav('trips');
  Shell.setCrumbs(crumbsFor(view, params));

  if (view === 'trips') Trips.show(params);
  else if (view === 'report') Report.render(params);
  else Calc.render(params);

  // Новый раздел открывается с начала
  if (currentView !== view || view !== 'trips') $('main').scrollTop = 0;
  currentView = view;
}

// Любая правка данных обновляет все места, где они видны
onChange(() => {
  const { view, params } = parseRoute();
  Trips.renderAll();
  Shell.renderStatusLinks(Trips.getFilter());
  Shell.renderBell();
  Shell.renderUserChip();
  Shell.setCrumbs(crumbsFor(view, params));
  // Отчёт обновляет свои таблицы сам, расчёт пересобирается из новых данных поездки
  if (view === 'calculator') Calc.render(params);
});

Shell.init();
Trips.renderAll();
Shell.renderStatusLinks('all');
window.addEventListener('hashchange', route);
route();

// Напоминания зависят от даты: раз в час пересчитать ленту
setInterval(() => Shell.renderBell(), 60 * 60 * 1000);
