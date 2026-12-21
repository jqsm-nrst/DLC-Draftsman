// =======================================================
//  Ядро: иконки, хранилище, данные, расчёты, общие помощники.
//  Обычные скрипты (не модули), чтобы страница открывалась и с file://.
// =======================================================

const LOCALE = 'ru-KZ';
const DAY_MS = 24 * 60 * 60 * 1000;

// Ключи localStorage. Префикс qd. - как в Draftsman
const KEYS = {
  trips: 'qd.trips',
  reports: 'qd.trips.reports',
  profile: 'qd.profile',
  events: 'qd.trips.events',
  read: 'qd.inbox.read',
  theme: 'qd.theme',
  sidebar: 'qd.sidebarCollapsed',
  assistant: 'qd.assistant.open',
  calc: 'qd.trips.calc',
  current: 'qd.trips.current'
};

// =======================================================
//  Иконки lucide (те же, что в lucide-react), stroke 2
// =======================================================
const ICONS = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  panelClose: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
  panelOpen: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  chevronsUpDown: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
  circleDashed: '<path d="M10.1 2.182a10 10 0 0 1 3.8 0"/><path d="M13.9 21.818a10 10 0 0 1-3.8 0"/><path d="M17.609 3.721a10 10 0 0 1 2.69 2.7"/><path d="M2.182 13.9a10 10 0 0 1 0-3.8"/><path d="M20.279 17.609a10 10 0 0 1-2.7 2.69"/><path d="M21.818 10.1a10 10 0 0 1 0 3.8"/><path d="M3.721 6.391a10 10 0 0 1 2.7-2.69"/><path d="M6.391 20.279a10 10 0 0 1-2.69-2.7"/>',
  circleDot: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="1"/>',
  circleCheck: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  circleAlert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  logOut: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  fileCheck: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
  fileDown: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/>',
  calculator: '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
  arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  arrowUpDown: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
  cornerDownLeft: '<path d="M20 4v7a4 4 0 0 1-4 4H4"/><path d="m9 10-5 5 5 5"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  bold: '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>',
  italic: '<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>',
  underline: '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" x2="20" y1="20" y2="20"/>',
  list: '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
  listOrdered: '<path d="M10 12h11"/><path d="M10 18h11"/><path d="M10 6h11"/><path d="M4 10h2"/><path d="M4 6h1v4"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  redo: '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>',
  mapPin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  navigation: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'
};

const LOGO_PATH = 'M25.3206 14C25.3206 7.74782 20.2522 2.67943 14 2.67943C7.74782 2.67943 2.67943 7.74782 2.67943 14C2.67943 20.2522 7.74782 25.3206 14 25.3206C16.6439 25.3206 19.0745 24.4155 21.0016 22.8963L19.7646 21.6593L19.7525 21.647C19.2415 21.1229 19.2455 20.2837 19.7646 19.7646C20.2837 19.2455 21.1229 19.2415 21.647 19.7525L21.6593 19.7646L22.8963 21.0016C24.4155 19.0745 25.3206 16.6439 25.3206 14ZM28 14C28 17.383 26.7987 20.4874 24.8016 22.907L26.1339 24.2393L26.1461 24.2516C26.6571 24.7757 26.653 25.6148 26.1339 26.1339C25.6148 26.653 24.7757 26.6571 24.2516 26.1461L24.2393 26.1339L22.907 24.8016C20.4874 26.7987 17.383 28 14 28C6.26801 28 0 21.732 0 14C0 6.26801 6.26801 0 14 0C21.732 0 28 6.26801 28 14Z';

function icon(name, cls = '') {
  if (name === 'logo') {
    return `<svg class="${cls}" viewBox="0 0 28 28" aria-hidden="true" focusable="false"><path fill="currentColor" d="${LOGO_PATH}"/></svg>`;
  }
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

// <i data-icon="..."> в разметке заменяется на svg
function hydrateIcons(root = document) {
  root.querySelectorAll('i[data-icon]').forEach(el => {
    el.outerHTML = icon(el.dataset.icon, el.className);
  });
}

// =======================================================
//  Хранилище
// =======================================================
const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* хранилище недоступно */ }
  },
  raw(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
  setRaw(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
};

// =======================================================
//  Данные
// =======================================================
const demoTrips = [
  {
    id: 1, object: 'ТЭЦ, котельный цех', city: 'Павлодар',
    start: '2026-11-03', end: '2026-11-07', purpose: 'Обследование несущих конструкций',
    transport: 18000, hotel: 15000, perDiem: 6000, lat: 52.2873, lng: 76.9674,
    extras: [{ id: 'x1', name: 'Такси до объекта', amount: 6000 }],
    team: ['Айдос Серикбаев', 'Ерлан Касымов']
  },
  {
    id: 2, object: 'Цементный завод, цех помола', city: 'Шымкент',
    start: '2026-12-08', end: '2026-12-12', purpose: 'Экспертиза промышленной безопасности',
    transport: 22000, hotel: 14000, perDiem: 6000, lat: 42.3417, lng: 69.5901,
    extras: [{ id: 'x2', name: 'Дорожные расходы', amount: 3000 }],
    team: ['Айдос Серикбаев', 'Айгерим Нурланова', 'Тимур Оспанов']
  },
  {
    id: 3, object: 'Нефтебаза, резервуарный парк', city: 'Атырау',
    start: '2026-12-18', end: '2026-12-23', purpose: 'Обследование фундаментов резервуаров',
    transport: 35000, hotel: 18000, perDiem: 6000, lat: 47.0945, lng: 51.9238,
    extras: [{ id: 'x3', name: 'Дорожные расходы', amount: 24000 }],
    team: ['Айдос Серикбаев', 'Айгерим Нурланова', 'Ерлан Касымов', 'Дана Ахметова']
  },
  {
    id: 4, object: 'Склад ГСМ', city: 'Актобе',
    start: '2027-01-12', end: '2027-01-15', purpose: 'Повторное обследование кровли',
    transport: 20000, hotel: 13000, perDiem: 6000, lat: 50.2839, lng: 57.1670,
    extras: [{ id: 'x5', name: 'Дорожные расходы', amount: 0 }],
    team: ['Айдос Серикбаев', 'Дана Ахметова']
  }
];

// Дополнительные расходы новой поездки: дорога. Названия можно менять
const DEFAULT_EXTRAS = ['Дорожные расходы'];

// Сотрудники организации для выбора участников. В Draftsman - список пользователей фирмы
const EMPLOYEES = [
  { name: 'Айдос Серикбаев', position: 'Инженер-эксперт' },
  { name: 'Айгерим Нурланова', position: 'Ведущий эксперт' },
  { name: 'Ерлан Касымов', position: 'Инженер-конструктор' },
  { name: 'Дана Ахметова', position: 'Инженер по обследованию' },
  { name: 'Тимур Оспанов', position: 'Геодезист' },
  { name: 'Мадина Жумабаева', position: 'Специалист по неразрушающему контролю' },
  { name: 'Нурлан Бекенов', position: 'Руководитель отдела' }
];

const defaultProfile = {
  name: 'Айдос Серикбаев',
  position: 'Инженер-эксперт',
  role: 'Эксперт',
  organization: 'QDraftsman'
};

function uid(prefix = 'id') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Строка дополнительного расхода из прежних версий: «Пропуск» убран (за него не платят),
// «Бензин» стал «Дорожными расходами»
function migrateExtra(x) {
  const name = String(x.name || '').trim();
  if (/^пропуск/i.test(name)) return null;
  return { ...x, name: /^бензин$/i.test(name) ? 'Дорожные расходы' : name };
}

function normalizeTrip(t) {
  const extras = Array.isArray(t.extras) ? t.extras.map(migrateExtra).filter(Boolean) : [];
  return {
    ...t,
    transport: Number(t.transport) || 0,
    hotel: Number(t.hotel) || 0,
    perDiem: Number(t.perDiem) || 0,
    extras: extras.map(x => ({ id: x.id || uid('x'), name: x.name, amount: Number(x.amount) || 0 })),
    // Участники - имена. В записях без участников ездил только владелец профиля
    team: Array.isArray(t.team)
      ? t.team.map(n => String(n).trim()).filter(Boolean)
      : [store.get(KEYS.profile, {})?.name || defaultProfile.name]
  };
}

// trips-v1 - ключ первой версии сайта: её данные подхватываются, пока нет новых
function loadTrips() {
  return (store.get(KEYS.trips, null) ?? store.get('trips-v1', null) ?? demoTrips).map(normalizeTrip);
}

const state = {
  trips: loadTrips(),
  reports: store.get(KEYS.reports, {}),
  profile: { ...defaultProfile, ...store.get(KEYS.profile, {}) },
  events: store.get(KEYS.events, []),
  read: new Set(store.get(KEYS.read, [])),
  // Командировка, отмеченная текущей вручную (например, выехали раньше срока)
  currentId: store.get(KEYS.current, null)
};
// Оклад из прежних версий профиля больше не считается
delete state.profile.salary;
delete state.profile.workDays;

function saveTrips() { store.set(KEYS.trips, state.trips); }
function saveReports() { store.set(KEYS.reports, state.reports); }
function saveProfile() { store.set(KEYS.profile, state.profile); }
function findTrip(id) { return state.trips.find(t => String(t.id) === String(id)); }
function setCurrent(id) {
  state.currentId = id ?? null;
  store.set(KEYS.current, state.currentId);
}

// Подписчики на изменение данных (реестр, сайдбар, лента, поиск)
const listeners = new Set();
function onChange(fn) { listeners.add(fn); }
function emitChange() { listeners.forEach(fn => fn()); }

// Журнал действий для ленты уведомлений
function logEvent(kind, trip, title) {
  state.events.unshift({ id: uid('e'), kind, tripId: trip?.id ?? null, title, sub: trip ? trip.city : '', at: new Date().toISOString() });
  state.events = state.events.slice(0, 50);
  store.set(KEYS.events, state.events);
}

// =======================================================
//  Даты и расчёты
// =======================================================
function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function today() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}
function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function tripDays(t) { return Math.round((parseDate(t.end) - parseDate(t.start)) / DAY_MS) + 1; }
function tripNights(t) { return Math.max(tripDays(t) - 1, 0); }

// Основные расходы: проезд + жильё за ночи + суточные за дни
function mainCost(t) { return t.transport + t.hotel * tripNights(t) + t.perDiem * tripDays(t); }
// Дополнительные: всё, что добавлено строками (дорожные расходы, такси...)
function extrasCost(t) { return (t.extras || []).reduce((s, x) => s + (Number(x.amount) || 0), 0); }
function tripCost(t) { return mainCost(t) + extrasCost(t); }
// К возмещению сотруднику: всё, кроме суточных
function reimbursable(t) { return t.transport + t.hotel * tripNights(t) + extrasCost(t); }

// Структура расходов к возмещению по статьям. Сумма статей равна reimbursable(t).
// Дорожные - дополнительные строки про дорогу (топливо, платные дороги, парковка),
// остальные дополнительные строки - «Другие расходы»
const ROAD_EXTRA = /дорож|бензин|топлив|дизел|гсм|платн|парковк/i;
function expenseBreakdown(t) {
  const nights = tripNights(t);
  const extras = t.extras || [];
  const sumOf = (list) => list.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const road = extras.filter(x => ROAD_EXTRA.test(x.name));
  const other = extras.filter(x => !ROAD_EXTRA.test(x.name));
  const parts = [
    { key: 'transport', label: 'Проезд', amount: t.transport },
    { key: 'hotel', label: 'Жильё', amount: t.hotel * nights, note: `${nights} ${nightsWord(nights)}` },
    { key: 'road', label: 'Дорожные расходы', amount: sumOf(road) }
  ];
  if (other.length && sumOf(other) > 0) parts.push({ key: 'other', label: 'Другие расходы', amount: sumOf(other), note: other.filter(x => x.amount > 0).map(x => x.name).join(', ') });
  return parts;
}

function isManualCurrent(t) { return state.currentId != null && String(state.currentId) === String(t.id); }

// Статус по датам: завершена, запланирована или идёт сейчас
function dateStatus(t) {
  const now = today();
  if (parseDate(t.end) < now) return 'done';
  if (parseDate(t.start) > now) return 'planned';
  return 'road';
}

// Текущая командировка всегда одна: отмеченная вручную, иначе та из идущих
// по датам, что началась раньше
function currentTrip() {
  const manual = state.trips.find(isManualCurrent);
  if (manual) return manual;
  return state.trips.filter(t => dateStatus(t) === 'road')
    .sort((a, b) => parseDate(a.start) - parseDate(b.start))[0] || null;
}

// Текущая - одна выбранная поездка; остальные идущие по датам - «В пути»
function tripStatus(t) {
  const cur = currentTrip();
  if (cur && String(cur.id) === String(t.id)) return 'active';
  return dateStatus(t);
}

// Этап текущей поездки: в первый день - выезд, в последний - возвращение.
// У отмеченной вручную день ограничен сроками поездки
function tripStage(t) {
  const now = today();
  const days = tripDays(t);
  const day = Math.min(Math.max(Math.round((now - parseDate(t.start)) / DAY_MS) + 1, 1), days);
  let stage = 'На объекте';
  if (day === 1 && days > 1) stage = 'Выезд';
  if (day === days) stage = 'Возвращение';
  return { day, days, left: days - day, stage };
}

function money(n) { return Math.round(n || 0).toLocaleString(LOCALE) + ' ₸'; }
function shortDate(str) { return parseDate(str).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }); }
function longDate(str) { return parseDate(str).toLocaleDateString(LOCALE, { dateStyle: 'medium' }); }
function dateRange(t) { return `${shortDate(t.start)} - ${shortDate(t.end)}`; }
function fullDate(d = new Date()) { return d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }); }

function plural(n, one, few, many) {
  const mod10 = n % 10, mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
const daysWord = (n) => plural(n, 'день', 'дня', 'дней');
const nightsWord = (n) => plural(n, 'ночь', 'ночи', 'ночей');

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function initialsOf(name) {
  return String(name).split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean)
    .slice(0, 2).map(w => w.charAt(0).toUpperCase()).join('');
}

// Участники стопкой, как AvatarStack в Draftsman: до max кругов внахлёст и «+N»,
// полный список - в подсказке
function avatarStack(names, max = 4) {
  if (!names || !names.length) return '';
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  const all = escapeHtml(names.join(', '));
  return `<span class="avatar-stack" role="img" title="${all}" aria-label="Участники: ${all}">${
    shown.map(n => `<span class="avatar" aria-hidden="true">${escapeHtml(initialsOf(n))}</span>`).join('')}${
    rest > 0 ? `<span class="avatar avatar-more" aria-hidden="true">+${rest}</span>` : ''}</span>`;
}

// =======================================================
//  Статусы: один статус - один цвет и одна иконка везде
// =======================================================
const STATUS = {
  active:  { label: 'Текущая',       plural: 'Текущая',       icon: 'circleDot',    viz: '--viz-sent' },
  road:    { label: 'В пути',        plural: 'В пути',        icon: 'navigation',   viz: '--viz-road' },
  planned: { label: 'Запланирована', plural: 'Запланированы', icon: 'circleDashed', viz: '--viz-created' },
  done:    { label: 'Завершена',     plural: 'Завершены',     icon: 'circleCheck',  viz: '--viz-signed' }
};
const STATUS_ORDER = ['active', 'road', 'planned', 'done'];

function statusBadge(status) {
  return `<span class="badge tone-${status}">${icon(STATUS[status].icon)}${STATUS[status].label}</span>`;
}
function statusIcon(status) { return icon(STATUS[status].icon, `icon-${status}`); }

// Отчёт: не начат / черновик / готов
const REPORT_STATUS = {
  none:  { label: 'Отчёт не начат', short: 'нет отчёта' },
  draft: { label: 'Черновик',       short: 'отчёт: черновик' },
  ready: { label: 'Готов',          short: 'отчёт готов' }
};
function reportStatus(tripId) { return state.reports[tripId]?.status || 'none'; }

// =======================================================
//  Тосты, всплывающие панели, диалоги
// =======================================================
function showToast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.getElementById('toasts').append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 400);
  }, 2800);
}

// Поповер: одна открытая панель за раз, закрывается кликом мимо и Escape
let openPopover = null;
function togglePopover(trigger, panel) {
  if (openPopover && openPopover.panel === panel) { closePopover(); return; }
  closePopover();
  panel.hidden = false;
  trigger.setAttribute('aria-expanded', 'true');
  openPopover = { trigger, panel };
}
function closePopover() {
  if (!openPopover) return;
  openPopover.panel.hidden = true;
  openPopover.trigger.setAttribute('aria-expanded', 'false');
  openPopover = null;
}
document.addEventListener('pointerdown', (e) => {
  if (openPopover && !openPopover.panel.contains(e.target) && !openPopover.trigger.contains(e.target)) closePopover();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePopover(); });

// Закрытие диалогов: кнопки [data-close] и клик по затемнению
function wireDialog(d, isBusy = () => false) {
  d.addEventListener('click', (e) => {
    if (isBusy()) return;
    if (e.target.closest('[data-close]') || e.target === d) d.close();
  });
  d.addEventListener('cancel', (e) => { if (isBusy()) e.preventDefault(); });
}

const $ = (id) => document.getElementById(id);
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
