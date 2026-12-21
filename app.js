'use strict';

const TYPES = ['Улун', 'Червоний', 'Зелений', 'Білий', 'Шу пуер', 'Шен пуер', 'Габа'];
// Колір настою і тло для кожного виду
const LOOK = {
  'Улун': ['#d8922f', '#65390f'],
  'Червоний': ['#c1481f', '#62190f'],
  'Зелений': ['#c3cc62', '#3f5220'],
  'Білий': ['#efdfa8', '#6d6046'],
  'Шу пуер': ['#3d1a0d', '#7d4a35'],
  'Шен пуер': ['#e3b445', '#59500f'],
  'Габа': ['#dc7a48', '#733048'],
  '': ['#a9bab2', '#3a4c45'],
};
// Перший пролив і додаток до кожного наступного, у секундах. Орієнтир для гайвані.
const STEEP = {
  'Улун': [15, 5], 'Червоний': [10, 5], 'Зелений': [20, 10], 'Білий': [20, 10],
  'Шу пуер': [10, 5], 'Шен пуер': [10, 5], 'Габа': [20, 10], '': [15, 5],
};
const EFFECTS = ['Розслабляє', 'Бадьорить', 'Без ефекту'];
const DETAILS = [
  ['origin', 'Походження', 'Наприклад: Юньнань, гори Фенікс'],
  ['harvest', 'Рік або збір', 'Наприклад: 2021 або березень 2026'],
  ['price', 'Ціна', 'Наприклад: 260 грн / 10 г'],
  ['shop', 'Де куплено', 'Назва магазину'],
  ['brewing', 'Заварювання', 'Наприклад: 7 г на чайник'],
];
const TEXT_FIELDS = ['name', 'review', ...DETAILS.map(([key]) => key)];
const BACKUP_FORMAT = 'teatoria-backup';

const view = document.getElementById('view');
const tabs = document.getElementById('tabs');
let teas = [];
const chest = { type: '', noReview: false };
const filter = { text: '', type: '', effect: '', again: false, byRating: false };
let objectUrls = [];
const urlByPhoto = new Map();

/* ---------- Сховище на телефоні ---------- */

const db = new Promise((resolve, reject) => {
  const request = indexedDB.open('teatoria', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('teas', { keyPath: 'id' });
    request.result.createObjectStore('meta');
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

async function transact(store, mode, work) {
  const tx = (await db).transaction(store, mode);
  const request = work(tx.objectStore(store));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(request && request.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

const getMeta = (key) => transact('meta', 'readonly', (s) => s.get(key));
const setMeta = (key, value) => transact('meta', 'readwrite', (s) => s.put(value, key));
const dropMeta = (key) => transact('meta', 'readwrite', (s) => s.delete(key));

// Запаси. once: разове чаювання, чаю немає у скрині. out: закінчився.
// left: скільки грам лишилось (null, якщо не вказано). bought: скільки було після купівлі.
const STOCK = { once: false, out: false, left: null, bought: null, dose: null, drunk: null };

async function loadTeas() {
  teas = (await transact('teas', 'readonly', (s) => s.getAll())).map((tea) => ({ ...STOCK, ...tea }));
  teas.sort((a, b) => b.created - a.created);
}

const inChest = (tea) => !tea.once;
const available = (tea) => !tea.once && !tea.out;
const reviewed = (tea) => Boolean(tea.review.trim() || tea.rating != null || tea.effect);

function setLeft(tea, grams) {
  tea.left = grams == null ? null : Math.max(0, Math.round(grams * 10) / 10);
  if (tea.left != null) tea.out = tea.left === 0;
  if (tea.left) tea.bought = Math.max(tea.bought || 0, tea.left);
}

function finishTea(tea) {
  tea.out = true;
  tea.left = 0;
}

const stockOf = (tea) => Object.fromEntries(Object.keys(STOCK).map((key) => [key, tea[key]]));

async function saveTea(tea) {
  try {
    await transact('teas', 'readwrite', (s) => s.put(tea));
    return true;
  } catch {
    toast('Не вдалося зберегти. Перевір вільне місце на iPhone.');
    return false;
  }
}

/* ---------- Допоміжне ---------- */

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && key !== 'list') node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((child) => child != null && child !== false));
  return node;
}

function photoUrl(buffer) {
  if (urlByPhoto.has(buffer)) return urlByPhoto.get(buffer);
  const url = URL.createObjectURL(new Blob([buffer], { type: 'image/jpeg' }));
  objectUrls.push(url);
  urlByPhoto.set(buffer, url);
  return url;
}

const ICONS = {
  chest: 'M4 10V7.500A2.500 2.500 0 0 1 6.500 5h11A2.500 2.500 0 0 1 20 7.500V10M4 10h16v9H4zM10 10v3h4v-3',
  quote: 'M5 5h14v11h-8l-4 3.500V16H5zM8.500 9h7M8.500 12h4.500',
  bag: 'M6 8h12l1 12H5zM9 8V6.500a3 3 0 0 1 6 0V8',
  cup: 'M5 9h12v4a6 6 0 0 1-12 0zM17 10h1.500a2 2 0 0 1 0 4H17M8 3.500v2M12 3.500v2',
  back: 'M15 5l-7 7 7 7',
  plus: 'M12 5v14M5 12h14',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20',
  copy: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14',
  again: 'M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3.5v4h-4',
  sort: 'M7 5v14M3.5 15.5L7 19l3.5-3.5M13 6h7.5M13 11h5.5M13 16h3',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  shuffle: 'M4 7h3l9 10h4M4 17h3l2.500-2.800M13.500 9.800L16 7h4M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500',
  clock: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 7.500V12l3 2',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  leaf: 'M5 19C4 10 9 4 20 4c0 11-6 16-15 15zM5 19l8-8',
};

function svg(markup, viewBox, attributes = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [key, value] of Object.entries({ viewBox, 'aria-hidden': 'true', ...attributes })) node.setAttribute(key, value);
  node.innerHTML = markup; // лише власні малюнки, без тексту із записів
  return node;
}
const icon = (name) => svg(`<path d="${ICONS[name]}"/>`, '0 0 24 24', { class: 'icon' });

// Сталі «випадкові» числа з id, щоб малюнок одного чаю не змінювався
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9 | 0;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
}

// Чашка згори: малюнок для чаю без фото
function cupArt(type, seed) {
  const [brew, field] = LOOK[type] || LOOK[''];
  const next = seeded(seed);
  const x = 100 + (next() - 0.5) * 22;
  const y = 102 + (next() - 0.5) * 18;
  const leaves = Array.from({ length: 2 + Math.floor(next() * 2) }, () => {
    const angle = next() * 6.28;
    const r = 8 + next() * 24;
    return `<path d="M-15 0Q0-10 15 0Q0 9-15 0z" transform="translate(${(x + r * Math.cos(angle)).toFixed(1)} ${(y + r * Math.sin(angle)).toFixed(1)}) rotate(${Math.floor(next() * 360)})" fill="${field}"/>`;
  }).join('');
  return svg(`<path fill="${field}" d="M0 0h200v200H0z"/>
    <path d="M0 0h200L0 150z" fill="#fff" opacity=".07"/>
    <ellipse cx="${x + 11}" cy="${y + 14}" rx="83" ry="82" opacity=".28"/>
    <circle cx="${x}" cy="${y}" r="81" fill="#e6e9e3"/>
    <circle cx="${x + 1}" cy="${y + 2}" r="70" fill="#cdd3cb"/>
    <circle cx="${x}" cy="${y}" r="62" fill="#fdfefb"/>
    <circle cx="${x}" cy="${y}" r="55" fill="#d8ddd5"/>
    <circle cx="${x + 1}" cy="${y + 1}" r="51" fill="${brew}"/>
    <path d="M${x - 50} ${y}a51 51 0 0 1 101 0a54 48 0 0 0-101 0z" opacity=".2"/>
    ${leaves}
    <path d="M${x + 12} ${y + 41}a43 43 0 0 0 30-32" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>`,
  '0 0 200 200', { preserveAspectRatio: 'xMidYMid slice' });
}

// Склянка в шафі: що більше чаїв цього виду, то вищий рівень
function glassArt(type, level) {
  const top = 88 - level * 62;
  const side = (y) => 14 + 6 * (y - 12) / 78;
  const l = side(top);
  const brew = LOOK[type][0];
  return svg(`${level ? `<path d="M${l} ${top}L20 88Q20.500 93 26 93H54Q59.500 93 60 88L${80 - l} ${top}z" fill="${brew}"/>
    <path d="M${72 - l} ${top}L53 93H54Q59.500 93 60 88L${80 - l} ${top}z" opacity=".18"/>
    <ellipse cx="40" cy="${top}" rx="${40 - l}" ry="4.500" fill="${brew}"/><ellipse cx="40" cy="${top}" rx="${40 - l}" ry="4.500" fill="#fff" opacity=".28"/>` : ''}
    <path d="M14 12L20 91Q20.500 98 27 98H53Q59.500 98 60 91L66 12" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".75" stroke-width="2"/>
    <ellipse cx="40" cy="12" rx="26" ry="5" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2"/>
    <path d="M22 24L26 84" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity=".5"/>`, '6 4 68 95');
}

const potArt = () => svg(`<path d="M57 52c18-12 22 24-2 27" fill="none" stroke="#c9704a" stroke-width="6"/>
  <path d="M22 72C10 70 12 54 5 49l7-3c8 5 7 14 15 15z" fill="#b25f3b"/>
  <path d="M17 67c0-16 11-24 23-24s23 8 23 24c0 18-9 31-23 31S17 85 17 67z" fill="#c9704a"/>
  <path d="M48 45c9 3 15 11 15 22 0 18-9 31-23 31 12-8 16-34 8-53z" fill="#9c4f30"/>
  <path d="M25 45c3-8 27-8 30 0-8 4-22 4-30 0z" fill="#dd8a62"/><circle cx="40" cy="35" r="4.500" fill="#dd8a62"/>
  <path d="M25 60c1-5 4-8 8-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>`, '2 4 72 95');

function look(node, type) {
  const [brew, field] = LOOK[type] || LOOK[''];
  node.style.setProperty('--brew', brew);
  node.style.setProperty('--field', field);
  return node;
}

function show(...nodes) {
  objectUrls.forEach((url) => URL.revokeObjectURL(url));
  objectUrls = [];
  urlByPhoto.clear();
  view.replaceChildren(...nodes.map((node) => (typeof node === 'function' ? node() : node)).filter(Boolean));
}

let toastTimer;
function toast(text, action, onAction) {
  const node = document.getElementById('toast');
  node.replaceChildren(text, action ? el('button', { onclick: () => { node.classList.remove('on', 'act'); onAction(); } }, action) : '');
  // Поверх відкритого вікна, якщо воно є
  if (node.showPopover) { if (node.matches(':popover-open')) node.hidePopover(); node.showPopover(); }
  node.classList.add('on');
  node.classList.toggle('act', Boolean(action));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('on', 'act'), action ? 6000 : 3200);
}

function ask(text, action, danger) {
  const dialog = document.getElementById('ask');
  document.getElementById('ask-text').textContent = text;
  return new Promise((resolve) => {
    const answer = (value) => { dialog.onclose = null; dialog.close(); resolve(value); };
    document.getElementById('ask-buttons').replaceChildren(
      el('button', { className: 'secondary' + (danger ? ' danger' : ''), onclick: () => answer(true) }, action),
      el('button', { className: 'link', onclick: () => answer(false) }, 'Ні, повернутися'),
    );
    dialog.onclose = () => resolve(false);
    dialog.showModal();
  });
}

function plural(n, one, few, many) {
  if (n % 10 === 1 && n % 100 !== 11) return `${n} ${one}`;
  return `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many}`;
}
const countTeas = (n) => plural(n, 'чай', 'чаї', 'чаїв');
const countReviews = (n) => plural(n, 'відгук', 'відгуки', 'відгуків');

const grams = (value) => `${value.toLocaleString('uk-UA', { maximumFractionDigits: 1 })} г`;

// Порожнє поле дає null, незрозумілий текст дає NaN
function parseGrams(text) {
  const clean = text.trim().replace(',', '.').replace(/\s*(г|гр|грам|грамів)\.?$/i, '');
  if (!clean) return null;
  const value = Number(clean);
  return value >= 0 && value <= 100000 ? value : NaN;
}

/* ---------- Перехід між екранами ---------- */

// n показує, скільки екранів застосунку лежить позаду поточного
const depth = () => (history.state && history.state.n) || 0;
function go(hash) {
  history.pushState({ n: depth() + 1 }, '', hash);
  render();
}
function switchTo(hash) {
  history.replaceState({ n: depth() }, '', hash);
  render();
}
function back(steps, fallback) {
  if (depth() >= steps) history.go(-steps);
  else switchTo(fallback);
}
function openTeas(change) {
  Object.assign(filter, { text: '', type: '', effect: '', again: false, byRating: false }, change);
  scrolls['#/teas'] = 0;
  switchTo('#/teas');
}

/* ---------- Коли пив востаннє ---------- */

const startOfDay = (time) => new Date(time).setHours(0, 0, 0, 0);
const daysAgo = (time) => Math.round((startOfDay(Date.now()) - startOfDay(time)) / 86400000);
const drunkToday = (tea) => Boolean(tea.drunk) && daysAgo(tea.drunk) <= 0;
const relative = new Intl.RelativeTimeFormat('uk', { numeric: 'auto' });

function lastDrunk(tea) {
  if (!tea.drunk) return 'Ще не позначено, коли ти його пив';
  const days = Math.max(0, daysAgo(tea.drunk));
  const when = days < 60 ? relative.format(-days, 'day') : relative.format(-Math.floor(days / 30.44), 'month');
  return `Востаннє: ${when}`;
}

/* ---------- Поради ---------- */

// Спершу чаї без позначки, від найдавніших записів; далі ті, які пив найдавніше
const longAgo = () => teas.filter((tea) => available(tea) && !drunkToday(tea))
  .sort((a, b) => (a.drunk || 0) - (b.drunk || 0) || a.created - b.created);

// Випадковий порядок; чаї з низькою оцінкою не радимо, якщо є інші
function anyTea() {
  const stocked = teas.filter(available);
  const liked = stocked.filter((tea) => tea.rating == null || tea.rating >= 7);
  const list = liked.length ? liked : stocked;
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const popup = document.getElementById('popup');
const closePopup = () => popup.close();
function openPopup(className, ...content) {
  popup.className = className;
  popup.replaceChildren(...content.filter((node) => node != null && node !== false));
  if (!popup.open) popup.showModal();
}
popup.addEventListener('click', (e) => { if (e.target === popup) closePopup(); });

const picture = (tea) => el('span', { className: 'media' }, tea.photos[0]
  ? el('img', { src: photoUrl(tea.photos[0]), alt: '', loading: 'lazy', decoding: 'async' })
  : cupArt(tea.type, tea.id));

function suggest(title, list) {
  if (!list.length) {
    toast(teas.some(available) ? 'Сьогодні ти вже пив усе зі скрині' : 'У скрині немає чаю. Поповни запаси.');
    return;
  }
  let index = 0;
  let note = '';
  const paint = () => {
    const tea = list[index];
    openPopup('advice-popup', look(el('div', { className: 'pick-card' }, picture(tea),
      el('div', { className: 'pick-text' },
        el('p', {}, title),
        el('h2', {}, tea.name),
        el('p', {}, [tea.type, tea.rating != null && `${tea.rating} з 10`, tea.left != null && `лишилось ${grams(tea.left)}`].filter(Boolean).join(', ')),
        el('p', {}, lastDrunk(tea)))), tea.type),
    note,
    el('div', { className: 'pick-buttons' },
      el('button', { className: 'primary', onclick: () => askDose(tea, true) }, 'Заварити'),
      el('button', { className: 'secondary', onclick: () => runOut(tea) }, 'Закінчився'),
      list.length > 1 && el('button', { className: 'link', onclick: () => { index = (index + 1) % list.length; note = ''; paint(); } }, 'Інший чай'),
      el('button', { className: 'link', onclick: () => { closePopup(); go(`#/tea/${tea.id}`); } }, 'Про чай'),
      el('button', { className: 'link', onclick: closePopup }, 'Закрити')));
  };
  // Позначає чай і одразу показує наступну пропозицію
  const runOut = async (tea) => {
    const before = stockOf(tea);
    finishTea(tea);
    if (!(await saveTea(tea))) { Object.assign(tea, before); return; }
    const at = index;
    list.splice(at, 1);
    const undo = async () => {
      Object.assign(tea, before);
      await saveTea(tea);
      list.splice(at, 0, tea);
      index = at;
      note = '';
      refresh();
      paint();
    };
    refresh();
    if (!list.length) {
      closePopup();
      toast('Це був останній чай у порадах', 'Повернути', undo);
      return;
    }
    index = at % list.length;
    note = el('p', { className: 'pick-note' }, `«${tea.name}» закінчився. `, el('button', { className: 'link', onclick: undo }, 'Повернути'));
    paint();
  };
  paint();
}

/* ---------- Запаси ---------- */

function gramsField(label, value, hint) {
  const input = el('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', value: value == null ? '' : String(value).replace('.', ','), placeholder: hint || '' });
  return { input, node: el('label', { className: 'field' }, el('span', {}, label), input) };
}

function readGrams(input) {
  const value = parseGrams(input.value);
  if (Number.isNaN(value)) { toast('Впиши число, наприклад 7,5'); input.focus(); return undefined; }
  return value;
}

// Скільки заварюємо: віднімає від запасу
function askDose(tea, withTimer) {
  const { input, node } = gramsField('Скільки грам завариш?', tea.dose, 'Наприклад: 7');
  const finish = async (dose) => {
    if (dose === undefined) return;
    const before = stockOf(tea);
    tea.drunk = Date.now();
    if (dose) {
      tea.dose = dose;
      if (tea.left != null) setLeft(tea, tea.left - dose);
    }
    if (!(await saveTea(tea))) { Object.assign(tea, before); return; }
    closePopup();
    if (withTimer) go(`#/timer/${tea.id}`); else refresh();
    const result = tea.out ? 'Це був останній запас, чай закінчився' : dose && tea.left != null ? `Лишилось ${grams(tea.left)}` : 'Записано';
    toast(result, 'Скасувати', async () => {
      Object.assign(tea, before);
      await saveTea(tea);
      refresh();
    });
  };
  openPopup('', el('h2', {}, tea.name),
    el('p', { className: 'muted' }, tea.left != null ? `У скрині ${grams(tea.left)}` : 'Запас не вказано, тому залишок поки не рахується.'),
    node,
    el('div', { className: 'chips doses' }, ...[4, 5, 6, 7, 8].map((n) =>
      el('button', { className: 'chip', onclick: () => { input.value = String(n); } }, `${n} г`))),
    el('div', { className: 'stack' },
      el('button', { className: 'primary', onclick: () => {
        const dose = readGrams(input);
        if (dose === undefined) return;
        if (!dose) { toast('Впиши, скільки грам, або обери «Не зважував»'); return; }
        finish(dose);
      } }, withTimer ? 'Заварити' : 'Записати'),
      el('button', { className: 'link', onclick: () => finish(null) }, 'Не зважував'),
      el('button', { className: 'link', onclick: closePopup }, 'Скасувати')));
}

function askRefill(tea) {
  const { input, node } = gramsField('Скільки грам купив?', null, 'Наприклад: 50');
  openPopup('', el('h2', {}, tea.name),
    el('p', { className: 'muted' }, tea.once ? 'Чай з\'явиться у скрині, а відгук залишиться.'
      : tea.out ? 'Зараз закінчився.'
        : tea.left != null ? `У скрині ще ${grams(tea.left)}, нова покупка додасться.`
          : 'Старий залишок не вказано, тож рахуватиму лише нову покупку.'),
    node,
    el('div', { className: 'stack' },
      el('button', { className: 'primary', onclick: async () => {
        const bought = readGrams(input);
        if (bought === undefined) return;
        const before = stockOf(tea);
        const rest = tea.out || tea.once ? 0 : tea.left;
        tea.once = false;
        tea.out = false;
        tea.left = bought ? Math.round(((rest || 0) + bought) * 10) / 10 : rest || null;
        tea.bought = tea.left;
        if (!(await saveTea(tea))) { Object.assign(tea, before); return; }
        Object.assign(chest, { type: '', noReview: false });
        closePopup();
        refresh();
        toast(tea.left ? `У скрині ${grams(tea.left)}` : 'Чай знову у скрині');
      } }, 'Поповнити'),
      el('button', { className: 'link', onclick: closePopup }, 'Скасувати')));
}

// Швидке уточнення просто зі списку скрині
function askLeft(tea) {
  const { input, node } = gramsField('Скільки грам лишилось?', tea.left || null, 'Наприклад: 35');
  const apply = async (change) => {
    const before = stockOf(tea);
    change();
    if (!(await saveTea(tea))) { Object.assign(tea, before); return; }
    closePopup();
    refresh();
  };
  openPopup('', el('h2', {}, tea.name), node,
    el('div', { className: 'stack' },
      el('button', { className: 'primary', onclick: () => {
        const value = readGrams(input);
        if (value !== undefined) apply(() => setLeft(tea, value));
      } }, 'Зберегти'),
      el('button', { className: 'secondary', onclick: () => apply(() => finishTea(tea)) }, 'Закінчився'),
      reviewed(tea) && el('button', { className: 'link', onclick: () => apply(() => Object.assign(tea, { once: true, out: false, left: null, bought: null })) }, 'Це було разове чаювання'),
      el('button', { className: 'link', onclick: closePopup }, 'Скасувати')));
}

function addMenu() {
  const option = (name, title, text, onclick) => el('button', { className: 'option', onclick }, icon(name), el('span', {}, el('b', {}, title), text));
  openPopup('', el('h2', {}, 'Що додати?'),
    el('div', { className: 'options' },
      option('bag', 'Новий чай', 'Купив уперше, кладу у скриню', () => { closePopup(); go('#/new'); }),
      option('again', 'Поповнив запаси', 'Докупив чай, який уже записаний', chooseRefill),
      option('cup', 'Разове чаювання', 'Лише відгук, у скриню не потрапить', () => { closePopup(); go('#/once'); })),
    el('button', { className: 'link wide', style: 'text-align: center', onclick: closePopup }, 'Закрити'));
}

function chooseRefill() {
  if (!teas.length) { toast('Спершу додай новий чай'); return; }
  const order = (tea) => (tea.out ? 0 : tea.once ? 2 : 1);
  const all = [...teas].sort((a, b) => order(a) - order(b));
  const list = el('div', { className: 'choose' });
  const paint = (text) => {
    const found = all.filter((tea) => plain(tea.name).includes(plain(text.trim())));
    list.replaceChildren(...(found.length ? found.map((tea) => el('button', { onclick: () => askRefill(tea) }, el('b', {}, tea.name), el('span', {}, stockText(tea))))
      : [el('p', { className: 'muted' }, 'Такого чаю немає.')]));
  };
  paint('');
  openPopup('tall', el('h2', {}, 'Що докупив?'),
    el('label', { className: 'search' }, icon('search'), el('input', { type: 'search', placeholder: 'Назва', 'aria-label': 'Пошук', autocomplete: 'off', oninput: (e) => paint(e.target.value) })),
    list, el('button', { className: 'link', onclick: closePopup }, 'Закрити'));
}

const stockText = (tea) => (tea.once ? 'Разове чаювання' : tea.out ? 'Закінчився' : tea.left != null ? `Лишилось ${grams(tea.left)}` : 'Грами не вказано');

/* ---------- Таймер проливів ---------- */

// Іде далі, коли відкрито інший екран застосунку. end: час завершення, якщо запущено
const timer = { tea: null, pour: 1, seconds: 0, step: 0, end: 0, tick: 0, repaint: null };
let sound;
let awake;

async function prepareTimer(tea) {
  if (timer.tea === tea.id) return;
  stopTimer();
  const [first, step] = STEEP[tea.type] || STEEP[''];
  const saved = await getMeta(`steep:${tea.id}`);
  Object.assign(timer, { tea: tea.id, pour: 1, seconds: saved || first, step });
}

function stopTimer() {
  clearInterval(timer.tick);
  timer.end = 0;
  if (awake) awake.then((lock) => lock.release()).catch(() => {});
  awake = null;
}

function startTimer(tea) {
  // Звук на iPhone дозволений лише після дотику, тому готуємо його тут
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (Audio) { sound = sound || new Audio(); sound.resume().catch(() => {}); }
  if (navigator.wakeLock) { awake = navigator.wakeLock.request('screen'); awake.catch(() => {}); }
  timer.end = Date.now() + timer.seconds * 1000;
  timer.tick = setInterval(() => {
    if (Date.now() < timer.end) { timer.repaint(); return; }
    stopTimer();
    timer.pour += 1;
    timer.seconds += timer.step;
    chime();
    toast(`${tea.name}: пролив ${timer.pour - 1} готовий`);
    timer.repaint();
  }, 200);
  timer.repaint();
}

function chime() {
  if (!sound) return;
  [0, 0.35, 0.7].forEach((delay) => {
    const tone = sound.createOscillator();
    const volume = sound.createGain();
    const at = sound.currentTime + delay;
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.35, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
    tone.connect(volume).connect(sound.destination);
    tone.start(at);
    tone.stop(at + 0.3);
  });
}

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

async function timerScreen(tea) {
  await prepareTimer(tea);
  const glass = el('div', { className: 'brew-glass' });
  const time = el('p', { className: 'num brew-time', role: 'timer' });
  const pour = el('p', { className: 'brew-pour' });
  const change = (delta) => {
    timer.seconds = Math.max(5, timer.seconds + delta);
    if (timer.pour === 1) setMeta(`steep:${tea.id}`, timer.seconds).catch(() => {});
    paint();
  };
  const less = el('button', { className: 'round', 'aria-label': 'Менше на 5 секунд', onclick: () => change(-5) }, '−5');
  const more = el('button', { className: 'round', 'aria-label': 'Більше на 5 секунд', onclick: () => change(5) }, '+5');
  const main = el('button', { className: 'primary wide', onclick: () => {
    if (timer.end) { stopTimer(); paint(); } else startTimer(tea);
  } });
  const again = el('button', { className: 'link wide', onclick: async () => {
    timer.tea = null;
    await prepareTimer(tea);
    paint();
  } }, 'Почати з першого проливу');

  const paint = () => {
    const left = timer.end ? Math.max(0, timer.end - Date.now()) : 0;
    const done = timer.end ? 1 - left / (timer.seconds * 1000) : 0;
    glass.replaceChildren(glassArt(tea.type, done));
    time.textContent = clock(timer.end ? Math.ceil(left / 1000) : timer.seconds);
    pour.textContent = `Пролив ${timer.pour}`;
    main.textContent = timer.end ? 'Зупинити' : 'Почати';
    less.style.visibility = more.style.visibility = timer.end ? 'hidden' : 'visible';
    again.style.visibility = !timer.end && timer.pour > 1 ? 'visible' : 'hidden';
  };
  paint();
  timer.repaint = paint; // таймер, запущений раніше, малює вже на цьому екрані

  show(look(el('section', { className: 'brew' },
    el('div', { className: 'brew-head' },
      el('button', { className: 'round', 'aria-label': 'Назад', onclick: () => back(1, `#/tea/${tea.id}`) }, icon('back')),
      el('h2', {}, tea.name)),
    glass, pour,
    el('div', { className: 'brew-row' }, less, time, more),
    main, again,
    tea.brewing && el('p', { className: 'brew-note' }, `Твоя нотатка: ${tea.brewing}`),
    el('p', { className: 'brew-note' }, 'Час орієнтовний. Не закривай екран, інакше сигналу не буде.')), tea.type));
}

/* ---------- Екрани ---------- */

function teaCard(tea) {
  const media = picture(tea);
  return look(el('button', { className: 'card', onclick: () => {
    media.style.viewTransitionName = 'tea';
    go(`#/tea/${tea.id}`);
  } }, media,
  tea.rating != null && el('span', { className: 'badge', 'aria-label': `Оцінка ${tea.rating}` }, String(tea.rating)),
  tea.again && el('span', { className: 'again-mark', role: 'img', 'aria-label': 'Спробувати ще' }, icon('again')),
  el('span', { className: 'card-text' },
    el('span', { className: 'card-name' }, tea.name),
    el('span', { className: 'card-kind' }, [tea.type, tea.once && 'разове чаювання'].filter(Boolean).join(', ')))), tea.type);
}

function chestRow(tea) {
  const share = tea.left != null && tea.bought ? tea.left / tea.bought : 0;
  const bar = el('i', { className: 'level' });
  bar.style.setProperty('--w', `${share * 100}%`);
  const media = picture(tea);
  return look(el('li', { className: tea.out ? 'row gone' : 'row' },
    el('button', { className: 'row-tea', onclick: () => {
      media.style.viewTransitionName = 'tea';
      go(`#/tea/${tea.id}`);
    } }, media,
    el('span', { className: 'row-main' },
      el('b', {}, tea.name),
      el('span', {}, tea.type || 'Вид не вказано'),
      !tea.out && tea.left != null && bar)),
    el('span', { className: 'row-side' },
      tea.out ? el('button', { className: 'link', onclick: () => askRefill(tea) }, 'Поповнити')
        : tea.left != null ? el('button', { className: 'amount', 'aria-label': `Лишилось ${grams(tea.left)}, змінити`, onclick: () => askLeft(tea) }, grams(tea.left))
          : el('button', { className: 'link', onclick: () => askLeft(tea) }, 'Вказати грами'),
      !reviewed(tea) && el('button', { className: 'remind', onclick: () => go(`#/edit/${tea.id}/review`) }, 'Додай відгук'))), tea.type);
}

function chestScreen() {
  const mine = teas.filter(inChest);
  const stocked = mine.filter(available);
  const count = (type) => stocked.filter((tea) => tea.type === type).length;
  const most = Math.max(1, ...TYPES.map(count));
  const weighed = stocked.filter((tea) => tea.left != null);
  const total = weighed.reduce((sum, tea) => sum + tea.left, 0);
  const list = el('section', { className: 'block' });
  const glasses = [];

  const choose = (type) => {
    chest.type = chest.type === type ? '' : type;
    chest.noReview = false;
    paint();
    list.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
  };
  const paint = () => {
    glasses.forEach(({ node, type }) => node.setAttribute('aria-pressed', chest.type === type));
    const found = mine.filter((tea) => (!chest.type || tea.type === chest.type) && (!chest.noReview || !reviewed(tea)));
    const now = found.filter((tea) => !tea.out);
    const gone = found.filter((tea) => tea.out);
    const narrowed = chest.type || chest.noReview;
    list.replaceChildren(
      el('div', { className: 'block-head' }, el('h2', {}, chest.noReview ? 'Без відгуку' : chest.type || 'Асортимент'),
        narrowed ? el('button', { className: 'link', onclick: () => { chest.type = ''; chest.noReview = false; paint(); } }, 'Показати всі') : ''),
      now.length ? el('ul', { className: 'rows' }, ...now.map(chestRow)) : el('p', { className: 'muted' }, 'Зараз у скрині такого чаю немає.'),
      ...(gone.length ? [el('h2', { className: 'gone-head' }, 'Закінчилися'), el('ul', { className: 'rows' }, ...gone.map(chestRow))] : []));
  };
  const shelf = (types, last) => [
    el('div', { className: 'shelf' },
      ...types.map((type) => {
        const node = el('button', { 'aria-label': `${type}: ${countTeas(count(type))}`, onclick: () => choose(type) }, glassArt(type, count(type) / most));
        glasses.push({ node, type });
        return node;
      }),
      last && el('button', { 'aria-label': 'Усі чаї', onclick: () => choose('') }, potArt())),
    el('div', { className: 'plank', 'aria-hidden': 'true' },
      ...types.map((type) => el('span', {}, el('b', {}, String(count(type))), type)),
      last && el('span', {}, el('b', {}, String(stocked.length)), 'Усі')),
  ];
  const cabinet = el('section', { className: 'cabinet' },
    el('div', { className: 'cabinet-head' },
      el('div', {}, el('h1', {}, mine.length ? countTeas(stocked.length) : 'Teatoria'),
        el('p', {}, !mine.length ? 'Чайна скриня поки порожня'
          : weighed.length ? `у чайній скрині, ${weighed.length < stocked.length ? 'щонайменше' : 'разом'} ${grams(total)}` : 'у твоїй чайній скрині')),
      el('button', { className: 'round', 'aria-label': 'Копія записів', onclick: () => go('#/backup') }, icon('copy'))),
    ...shelf(TYPES.slice(0, 4)), ...shelf(TYPES.slice(4), true));

  if (!mine.length) {
    return show(cabinet, el('div', { className: 'nothing' },
      el('h2', {}, 'Перший чай'),
      el('p', { className: 'muted', style: 'margin: 8px 0 22px' }, 'Додай чай, який купив, або віднови записи з файлу.'),
      el('button', { className: 'primary wide', onclick: addMenu }, 'Додати чай'),
      el('button', { className: 'link wide', style: 'text-align: center; margin-top: 8px', onclick: () => go('#/backup') }, 'Відновити з файлу')));
  }

  const waiting = mine.filter((tea) => !reviewed(tea));
  show(cabinet,
    el('div', { className: 'advice' },
      el('button', { onclick: () => suggest('Що заварити', anyTea()) }, icon('shuffle'), el('b', {}, 'Що заварити'), el('span', {}, 'Випадковий чай')),
      el('button', { onclick: () => suggest('Давно не пив', longAgo()) }, icon('clock'), el('b', {}, 'Давно не пив'), el('span', {}, 'Забутий чай'))),
    waiting.length ? el('button', { className: 'reminder', onclick: () => {
      if (waiting.length === 1) { go(`#/edit/${waiting[0].id}/review`); return; }
      chest.noReview = true;
      chest.type = '';
      paint();
      list.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
    } }, icon('quote'), el('span', {}, el('b', {}, waiting.length === 1 ? 'Додай відгук' : `Чекають на відгук: ${waiting.length}`),
      waiting.length === 1 ? waiting[0].name : 'Запиши враження, поки пам\'ятаєш')) : '',
    list);
  paint();
}

function listScreen() {
  const own = teas.filter(reviewed);
  const rated = own.filter((tea) => tea.rating != null);
  const average = rated.reduce((sum, tea) => sum + tea.rating, 0) / rated.length;
  const count = el('span', { className: 'muted', role: 'status' });
  const results = el('div');
  const sortLabel = el('span');
  const chips = [];
  const update = () => {
    const found = findTeas();
    count.textContent = found.length === own.length ? (rated.length ? `середня ${average.toLocaleString('uk-UA', { maximumFractionDigits: 1 })}` : '') : `${found.length} з ${own.length}`;
    sortLabel.textContent = filter.byRating ? 'За оцінкою' : 'Спочатку нові';
    chips.forEach(({ node, on }) => node.setAttribute('aria-pressed', on()));
    results.replaceChildren(found.length
      ? el('div', { className: 'grid' }, ...found.map(teaCard))
      : el('div', { className: 'nothing' },
        el('p', { className: 'muted' }, own.length ? 'Таких чаїв не знайшлося.' : 'Тут з\'являться твої відгуки.'),
        own.length ? el('button', { className: 'link', onclick: () => openTeas({}) }, 'Показати всі') : ''));
  };
  const chip = (on, toggle, ...content) => {
    const node = el('button', { className: 'chip', onclick: () => { toggle(); update(); } }, ...content);
    chips.push({ node, on });
    return node;
  };
  const pick = (key, value, ...content) =>
    chip(() => filter[key] === value, () => { filter[key] = filter[key] === value ? '' : value; }, ...content);
  const used = (key, value) => filter[key] === value || own.some((tea) => tea[key] === value);

  show(
    el('div', { className: 'page-head' }, el('h1', {}, own.length ? countReviews(own.length) : 'Відгуки'), count),
    el('label', { className: 'search' }, icon('search'),
      el('input', { type: 'search', value: filter.text, placeholder: 'Назва або слово з відгуку',
        'aria-label': 'Пошук', autocomplete: 'off', enterKeyHint: 'search',
        oninput: (e) => { filter.text = e.target.value; update(); },
        onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } })),
    el('div', { className: 'filters' },
      chip(() => filter.again, () => { filter.again = !filter.again; }, 'Спробувати ще'),
      ...TYPES.filter((type) => used('type', type)).map((type) =>
        look(pick('type', type, el('span', { className: 'drop' }), type), type)),
      ...EFFECTS.filter((name) => used('effect', name)).map((name) => pick('effect', name, name))),
    el('div', { className: 'order' },
      el('button', { className: 'sort', onclick: () => { filter.byRating = !filter.byRating; update(); } }, icon('sort'), sortLabel)),
    results);
  update();
  const active = view.querySelector('.filters [aria-pressed=true]');
  if (active) active.parentNode.scrollLeft = active.offsetLeft - 60;
}

// Різні апострофи й великі літери не заважають пошуку
const plain = (text) => text.toLowerCase().replace(/[ʼ’`]/g, "'");

function findTeas() {
  const words = plain(filter.text).split(/\s+/).filter(Boolean);
  const found = teas.filter(reviewed).filter((tea) => {
    const text = plain(`${tea.name} ${tea.review}`);
    return (!filter.type || tea.type === filter.type) && (!filter.effect || tea.effect === filter.effect)
      && (!filter.again || tea.again) && words.every((word) => text.includes(word));
  });
  // Чаї без оцінки йдуть у кінець; за однакової оцінки новіші вище
  return filter.byRating ? found.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1)) : found;
}

async function teaScreen(tea) {
  const details = DETAILS.filter(([key]) => tea[key]);
  const again = el('button', { className: 'chip', onclick: async () => {
    tea.again = !tea.again;
    again.setAttribute('aria-pressed', tea.again);
    try { await transact('teas', 'readwrite', (s) => s.put(tea)); } catch { toast('Не вдалося зберегти'); }
  } }, icon('again'), 'Спробувати ще');
  again.setAttribute('aria-pressed', tea.again);
  const gone = el('button', { className: 'chip', onclick: async () => {
    const before = stockOf(tea);
    if (tea.out) Object.assign(tea, { out: false, left: null }); else finishTea(tea);
    if (!(await saveTea(tea))) Object.assign(tea, before);
    refresh();
  } }, 'Закінчився');
  gone.setAttribute('aria-pressed', tea.out);
  const share = tea.left && tea.bought ? tea.left / tea.bought : 0;
  const bar = el('i', { className: 'level' });
  bar.style.setProperty('--w', `${share * 100}%`);
  const stock = tea.once
    ? el('div', { className: 'stock' }, el('p', {}, 'Разове чаювання, у скрині немає'),
      el('div', { className: 'pair' }, el('button', { className: 'secondary', onclick: () => askRefill(tea) }, 'Купив цей чай'),
        el('button', { className: 'secondary', onclick: () => go(`#/timer/${tea.id}`) }, 'Таймер')))
    : el('div', { className: 'stock' },
      el('button', { className: 'stock-line', onclick: () => askLeft(tea) },
        el('span', {}, tea.out ? 'Закінчився' : tea.left != null ? 'Лишилось у скрині' : 'Запас у скрині'),
        el('b', {}, tea.out ? '0 г' : tea.left != null ? grams(tea.left) : 'Вказати грами')),
      tea.left != null && !tea.out && bar,
      el('p', { className: 'muted' }, lastDrunk(tea)),
      tea.out ? el('button', { className: 'primary wide', onclick: () => askRefill(tea) }, 'Поповнити запаси')
        : el('div', { className: 'pair' },
          el('button', { className: 'primary', onclick: () => askDose(tea, true) }, 'Заварити'),
          el('button', { className: 'secondary', onclick: () => askDose(tea, false) }, 'Без таймера')));

  show(
    el('div', { className: 'over' },
      el('button', { className: 'round', 'aria-label': 'Назад', onclick: () => back(1, '#/teas') }, icon('back')),
      el('button', { className: 'text', onclick: () => go(`#/edit/${tea.id}`) }, 'Змінити')),
    () => {
      const hero = look(el('div', { className: 'hero' },
        el('div', { className: 'slides' }, ...(tea.photos.length
          ? tea.photos.map((photo, i) => el('img', { src: photoUrl(photo), alt: `${tea.name}, фото ${i + 1}` }))
          : [cupArt(tea.type, tea.id)])),
        tea.photos.length > 1 && el('span', { className: 'slide-count' }, `${tea.photos.length} фото`)), tea.type);
      hero.style.viewTransitionName = 'tea';
      return hero;
    },
    look(el('div', { className: 'sheet' },
      tea.type && el('span', { className: 'kind' }, tea.type),
      el('h1', {}, tea.name),
      tea.rating != null && el('div', { className: 'verdict' },
        el('span', { className: 'num' }, String(tea.rating)),
        el('div', {},
          el('div', { className: 'dots', 'aria-hidden': 'true' }, ...Array.from({ length: Math.max(10, tea.rating) }, (_, i) =>
            el('i', { className: i < tea.rating ? 'full' : '' }))),
          el('p', {}, tea.rating > 10 ? 'з 10, понад шкалу' : 'з 10'))),
      !reviewed(tea) && el('button', { className: 'reminder', onclick: () => go(`#/edit/${tea.id}/review`) }, icon('quote'),
        el('span', {}, el('b', {}, 'Додай відгук'), 'Він з\'явиться у вкладці «Відгуки»')),
      stock,
      el('div', { className: 'quick' }, again, !tea.once && gone,
        tea.effect && el('button', { className: 'chip', onclick: () => {
          Object.assign(filter, { text: '', type: '', again: false, effect: tea.effect });
          scrolls['#/teas'] = 0;
          go('#/teas');
        } }, icon('leaf'), tea.effect)),
      tea.review && el('p', { className: 'review' }, tea.review),
      details.length > 0 && el('dl', { className: 'facts' }, ...details.map(([key, label]) =>
        el('div', {}, el('dt', {}, label), el('dd', {}, tea[key]))))), tea.type));

  const photo = view.querySelector('.slides img');
  if (photo) await Promise.race([photo.decode().catch(() => {}), new Promise((done) => setTimeout(done, 250))]);
}

async function editScreen(existing, once, toReview) {
  const draftKey = `draft:${existing ? existing.id : once ? 'once' : 'new'}`;
  const saved = await getMeta(draftKey);
  // Запаси в чернетці могли застаріти, якщо чай за цей час заварювали
  const tea = saved ? { ...STOCK, ...saved, ...(existing ? stockOf(existing) : { once }) } : (existing ? { ...existing, photos: [...existing.photos] } : {
    id: crypto.randomUUID(), created: Date.now(), ...STOCK, once, type: '', rating: null, effect: '', again: false, photos: [],
    ...Object.fromEntries(TEXT_FIELDS.map((key) => [key, ''])),
  });
  let dirty = Boolean(saved);
  let closed = false;
  let timer;

  // Чернетка переживає випадкове закриття застосунку
  const storeDraft = () => {
    clearTimeout(timer);
    if (!closed && dirty) return setMeta(draftKey, tea).catch(() => {});
  };
  const changed = () => { dirty = true; clearTimeout(timer); timer = setTimeout(storeDraft, 300); };
  const finish = async (leave) => {
    closed = true;
    clearTimeout(timer);
    await dropMeta(draftKey);
    leave();
  };

  const cancel = async () => {
    if (dirty && !(await ask('Закрити без збереження? Зміни зникнуть.', 'Закрити', true))) return;
    finish(() => back(1, existing ? `#/tea/${existing.id}` : '#/'));
  };
  const save = async () => {
    tea.name = tea.name.trim();
    if (!tea.name) { toast('Напиши назву чаю'); nameInput.focus(); return; }
    if (tea.once && !reviewed(tea)) { toast('Для разового чаювання додай оцінку або відгук'); return; }
    if (!tea.once) {
      const amount = readGrams(stockField.input);
      if (amount === undefined) return;
      if (amount !== tea.left) setLeft(tea, amount);
    }
    if (!existing) Object.assign(chest, { type: '', noReview: false });
    if (!existing && reviewed(tea)) tea.drunk = Date.now();
    if (!(await saveTea(tea))) return;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    await loadTeas();
    await finish(() => (existing ? back(1, `#/tea/${tea.id}`) : switchTo(`#/tea/${tea.id}`)));
    toast('Збережено');
  };
  const remove = async () => {
    if (!(await ask(`Видалити «${existing.name}»? Повернути запис можна буде лише з копії.`, 'Видалити', true))) return;
    await transact('teas', 'readwrite', (s) => s.delete(existing.id));
    await loadTeas();
    await finish(() => back(2, '#/'));
    toast('Видалено');
  };

  const textField = (key, label, placeholder, tag = 'input') => el('label', { className: 'field' },
    el('span', {}, label),
    el(tag, { ...(tag === 'input' && { type: 'text' }), value: tea[key], placeholder, name: key,
      autocomplete: 'off', oninput: (e) => { tea[key] = e.target.value; changed(); } }));

  // Кнопки, з яких обирають одну; повторний дотик знімає вибір
  const choice = (key, empty, options, className, wrap, dress = (node) => node) => {
    const buttons = options.map(({ value, content }) => dress(el('button', { type: 'button', className, onclick: () => {
      tea[key] = tea[key] === value ? empty : value;
      paint();
      changed();
    } }, ...content), value));
    const paint = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', tea[key] === options[i].value));
    paint();
    return el('div', { className: wrap }, ...buttons);
  };

  const nameField = textField('name', 'Назва', 'Наприклад: Мі Лан Сян Дан Цун');
  const nameInput = nameField.querySelector('input');

  const stockField = gramsField(existing ? 'Скільки грам лишилось' : 'Скільки грам купив', tea.left, 'Наприклад: 50');
  stockField.input.name = 'grams';
  stockField.input.addEventListener('input', () => { dirty = true; });

  const thumbs = el('div', { className: 'thumbs' });
  const drawThumbs = () => thumbs.replaceChildren(
    ...tea.photos.map((photo, i) => el('div', { className: 'thumb' },
      el('img', { src: photoUrl(photo), alt: `Фото ${i + 1}` }),
      el('button', { type: 'button', 'aria-label': `Прибрати фото ${i + 1}`, onclick: () => {
        tea.photos.splice(i, 1); drawThumbs(); changed();
      } }, el('span', {}, '×')))),
    el('label', { className: 'pick' }, icon('camera'), 'Додати фото',
      el('input', { type: 'file', accept: 'image/*', multiple: true, className: 'hidden-input', onchange: async (e) => {
        for (const file of [...e.target.files]) {
          try { tea.photos.push(await shrink(file)); } catch { toast('Це фото не вдалося відкрити'); }
        }
        drawThumbs(); changed();
      } })));

  show(
    el('div', { className: 'form-bar' },
      el('button', { className: 'link', onclick: cancel }, 'Скасувати'),
      el('button', { className: 'save', onclick: save }, 'Зберегти')),
    el('h1', { style: 'margin-top: 10px' }, existing ? 'Змінити запис' : once ? 'Разове чаювання' : 'Новий чай'),
    once && el('p', { className: 'muted' }, 'Відгук збережеться, а у скриню чай не потрапить.'),
    nameField,
    el('fieldset', { className: 'field' }, el('legend', {}, 'Вид'),
      choice('type', '', TYPES.map((t) => ({ value: t, content: [cupArt(t, t), t] })), '', 'kinds', look)),
    !tea.once && stockField.node,
    !tea.once && !existing && el('p', { className: 'muted form-note' }, 'Відгук можна додати пізніше, застосунок нагадає.'),
    el('h2', { className: 'form-part', id: 'review-part' }, 'Відгук'),
    el('fieldset', { className: 'field' }, el('legend', {}, 'Оцінка з 10'),
      choice('rating', null, Array.from({ length: 12 }, (_, i) => ({ value: i + 1, content: [String(i + 1)] })), '', 'scale')),
    textField('review', 'Враження', 'Аромат, смак, післясмак, стан', 'textarea'),
    el('fieldset', { className: 'field' }, el('legend', {}, 'Стан після чаю'),
      choice('effect', '', EFFECTS.map((value) => ({ value, content: [value] })), 'chip', 'chips')),
    el('label', { className: 'field switch' }, 'Спробувати ще',
      el('input', { type: 'checkbox', checked: tea.again, onchange: (e) => { tea.again = e.target.checked; changed(); } })),
    el('fieldset', { className: 'field' }, el('legend', {}, 'Фото'), thumbs),
    ...DETAILS.map((field) => textField(...field)),
    existing ? el('button', { className: 'link danger field wide', onclick: remove }, 'Видалити запис') : '',
  );
  drawThumbs();
  if (toReview) return () => document.getElementById('review-part').scrollIntoView();
}

async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = el('canvas', {
      width: Math.round(image.naturalWidth * ratio), height: Math.round(image.naturalHeight * ratio),
    });
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    return await blob.arrayBuffer();
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- Копія ---------- */

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(binary);
}
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

function buildBackup() {
  const date = new Date();
  const stamp = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const data = { format: BACKUP_FORMAT, version: 1, teas: teas.map((t) => ({ ...t, photos: t.photos.map(toBase64) })) };
  return new File([JSON.stringify(data)], `teatoria-${stamp}.json`, { type: 'application/json' });
}

function readBackup(text) {
  const data = JSON.parse(text);
  if (data.format !== BACKUP_FORMAT || !Array.isArray(data.teas)) throw new Error('not a backup');
  return data.teas.map((t) => {
    if (typeof t.id !== 'string' || typeof t.name !== 'string' || !t.name) throw new Error('bad record');
    return {
      ...Object.fromEntries(TEXT_FIELDS.map((key) => [key, String(t[key] || '')])),
      id: t.id,
      created: Number(t.created) || Date.now(),
      drunk: Number(t.drunk) || null,
      once: Boolean(t.once),
      out: Boolean(t.out),
      left: Number.isFinite(t.left) ? t.left : null,
      bought: Number.isFinite(t.bought) ? t.bought : null,
      dose: Number.isFinite(t.dose) ? t.dose : null,
      type: TYPES.includes(t.type) ? t.type : '',
      rating: Number.isFinite(t.rating) ? t.rating : null,
      effect: EFFECTS.includes(t.effect) ? t.effect : '',
      again: Boolean(t.again),
      photos: (t.photos || []).map(fromBase64),
    };
  });
}

async function backupScreen() {
  const last = await getMeta('lastBackup');
  // Файл готується заздалегідь: iPhone відкриває меню «Поділитися» лише одразу після дотику
  const file = teas.length ? buildBackup() : null;

  const save = async () => {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (error) {
        if (error.name !== 'AbortError') toast('Не вдалося зберегти копію. Спробуй ще раз.');
        return;
      }
    } else {
      const url = URL.createObjectURL(file);
      el('a', { href: url, download: file.name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    await setMeta('lastBackup', Date.now());
    backupScreen();
  };

  const restore = async (e) => {
    const picked = e.target.files[0];
    e.target.value = '';
    if (!picked) return;
    let records;
    try { records = readBackup(await picked.text()); } catch { toast('Це не файл копії Teatoria'); return; }
    const known = new Set(teas.map((t) => t.id));
    const same = records.filter((t) => known.has(t.id)).length;
    const question = `У файлі ${countTeas(records.length)}.` +
      (same ? ` Із них ${same} уже є в застосунку: вони стануть такими, як у файлі.` : '') + ' Відновити?';
    if (!(await ask(question, 'Відновити'))) return;
    try {
      await transact('teas', 'readwrite', (s) => { records.forEach((t) => s.put(t)); });
    } catch { toast('Не вдалося відновити. Перевір вільне місце на iPhone.'); return; }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    await loadTeas();
    back(1, '#/');
    toast(`Відновлено: ${countTeas(records.length)}`);
  };

  show(
    el('button', { className: 'link top-link', onclick: () => back(1, '#/') }, icon('back'), 'Назад'),
    el('h1', {}, 'Копія'),
    el('section', { className: 'panel' },
      el('h2', {}, 'Зберегти копію'),
      el('p', { className: 'muted' }, 'Записи є лише на цьому iPhone. Збережи файл у «Файли» → iCloud Drive, щоб не втратити їх.'),
      el('p', {}, last ? `Остання копія: ${new Date(last).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Копії ще не було.'),
      file ? el('button', { className: 'primary wide', onclick: save }, 'Зберегти копію') : el('p', { className: 'muted' }, 'Спершу додай хоча б один чай.')),
    el('section', { className: 'panel' },
      el('h2', {}, 'Відновити з файлу'),
      el('p', { className: 'muted' }, 'Обери раніше збережений файл. Інші записи залишаться на місці.'),
      el('label', { className: 'secondary wide' }, 'Обрати файл',
        el('input', { type: 'file', accept: '.json,application/json', className: 'hidden-input', onchange: restore }))),
  );
}

/* ---------- Запуск ---------- */

const scrolls = {}; // де залишили «Скриню» і «Відгуки»
let current = null;
history.scrollRestoration = 'manual';
addEventListener('scroll', () => { if (current in scrolls) scrolls[current] = scrollY; }, { passive: true });

async function draw() {
  const [, screen, id, part] = location.hash.split('/');
  const tea = id && teas.find((t) => t.id === id);
  const tab = { '': '#/', teas: '#/teas' }[screen || ''];
  current = null; // прокручування під час заміни екрана не запам'ятовуємо
  closePopup();
  tabs.hidden = ['new', 'once', 'edit', 'timer'].includes(screen);
  for (const button of tabs.querySelectorAll('[data-tab]')) {
    if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  let settle;
  if (screen === 'new' || screen === 'once') await editScreen(null, screen === 'once');
  else if (screen === 'edit' && tea) settle = await editScreen(tea, false, part === 'review');
  else if (screen === 'tea' && tea) await teaScreen(tea);
  else if (screen === 'timer' && tea) await timerScreen(tea);
  else if (screen === 'backup') await backupScreen();
  else if (screen === 'teas') listScreen();
  else chestScreen();
  if (tab) {
    scrolls[tab] = scrolls[tab] || 0;
    scrollTo(0, scrolls[tab]);
    current = tab;
  } else scrollTo(0, 0);
  if (settle) settle();
}

// Перемальовує поточний екран після зміни запасів, не зсуваючи його
async function refresh() {
  const y = scrollY;
  const [, screen, id] = location.hash.split('/');
  if (screen === 'tea') await teaScreen(teas.find((t) => t.id === id));
  else if (screen === 'teas') listScreen();
  else if (!screen) chestScreen();
  scrollTo(0, y);
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
function render(event) {
  // Жест «назад» на iPhone має власну анімацію
  if (!document.startViewTransition || calm.matches || (event && event.hasUAVisualTransition)) return draw();
  document.startViewTransition(draw).ready.catch(() => {});
}
addEventListener('popstate', render);

tabs.append(
  el('button', { 'data-tab': '#/', onclick: () => switchTo('#/') }, icon('chest'), 'Скриня'),
  el('button', { className: 'plus', 'aria-label': 'Додати чай', onclick: addMenu }, icon('plus')),
  el('button', { 'data-tab': '#/teas', onclick: () => switchTo('#/teas') }, icon('quote'), 'Відгуки'));

loadTeas().then(draw, () => {
  tabs.hidden = true;
  show(el('div', { className: 'nothing' }, el('h1', {}, 'Записи не відкрилися'),
    el('p', { className: 'muted' }, 'Закрий застосунок і відкрий його ще раз. У приватному режимі Safari він не працює.')));
});

if ('serviceWorker' in navigator) {
  // Нова версія вмикається одразу, але не посеред заповнення форми
  const updating = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating && !tabs.hidden && !timer.end) location.reload(); });
  navigator.serviceWorker.register('sw.js').then((registration) => registration.update()).catch(() => {});
}
