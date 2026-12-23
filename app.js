'use strict';

const TYPES = ['Зелений', 'Жовтий', 'Білий', 'Улун світлий', 'Улун середній', 'Улун темний', 'Червоний',
  'Шен пуер', 'Шу пуер', 'Хей ча', 'Габа', 'Ароматизований'];
// Колір настою і тло для кожного виду. Свої типи людини додаються сюди під час запуску.
const LOOK = {
  'Зелений': ['#c3cc62', '#3f5220'],
  'Жовтий': ['#ecd05a', '#6e5a12'],
  'Білий': ['#efdfa8', '#6d6046'],
  'Улун світлий': ['#dfc65a', '#4c5a24'],
  'Улун середній': ['#d8922f', '#65390f'],
  'Улун темний': ['#b0601f', '#4a2712'],
  'Червоний': ['#c1481f', '#62190f'],
  'Шен пуер': ['#e3b445', '#59500f'],
  'Шу пуер': ['#3d1a0d', '#7d4a35'],
  'Хей ча': ['#6e2c14', '#3d3029'],
  'Габа': ['#dc7a48', '#733048'],
  'Ароматизований': ['#dcc877', '#3c5a5c'],
  '': ['#a9bab2', '#3a4c45'],
};
// Кольори на вибір для свого типу
const PALETTE = [
  ['#c3cc62', '#46602a'], ['#efdfa8', '#756a52'], ['#e3b445', '#6b5310'], ['#d8922f', '#7a4310'],
  ['#c1481f', '#74251a'], ['#5a2412', '#523a30'], ['#d9808f', '#7a3350'], ['#8fb7c9', '#2c5066'],
];
// Перший пролив і додаток до кожного наступного, у секундах. Орієнтир для гайвані.
const STEEP = {
  'Зелений': [20, 10], 'Жовтий': [20, 10], 'Білий': [20, 10],
  'Улун світлий': [15, 5], 'Улун середній': [15, 5], 'Улун темний': [15, 5], 'Червоний': [10, 5],
  'Шен пуер': [10, 5], 'Шу пуер': [10, 5], 'Хей ча': [10, 5], 'Габа': [20, 10], 'Ароматизований': [20, 10], '': [15, 5],
};
// Тип за словами в назві. Діє перше правило, що збіглося.
const HINTS = [
  ['Габа', 'габа|gaba'],
  ['Ароматизований', 'жасмин|моу лі|молі хуа|ароматизован|османтус|гуй хуа|троянд'],
  ['Хей ча', 'хей ча|лю бао|любао|фу ча|фу чжуань|ань хуа|аньхуа|цянь лян'],
  ['Улун темний', 'хун пао|хунпао|жоу гуй|шуй сян|шуй сянь|фо шоу|бейдоу|бей доу|лоухань|ло хань|уішань|уі шань|те луо хань|дун фан мей|дунфан|дун дін|дундін|бай цзі гуань|шуй цзінь'],
  ['Улун середній', 'дань цун|даньцун|дан цун|є ши|мі лан|мілан|фен хуан дань|я ши|яши'],
  ['Улун світлий', 'гуань їнь|гуаньїнь|гуань інь|гуаньінь|те гуань|алішань|алі шань|лі шань|лішань|шань лінь|шаньлінь|женшень|жень шень|да юй лін|най сян|молочний|цзінь сюань'],
  ['Жовтий', 'хуан я|хуанья|цзюнь шань|цзюньшань|мо гань|хуан ча|жовтий'],
  ['Червоний', 'хун ча|хунча|дянь хун|дяньхун|хун мей|сяо чжун|лапсанг|кімун|ці мень|ці хун|цзінь цзюнь|цзінь чжень|цзинь чжень|червоний'],
  ['Білий', 'бай му дань|бай мудань|бай хао|шоу мей|гун мей|я бао|білий'],
  ['Шу пуер', 'шу|шу пуер|ча тоу|чатоу'],
  ['Шен пуер', 'шен|шен пуер'],
  ['Зелений', 'люй ча|люйча|лун цзін|лунцзін|бі ло|білочунь|мао фен|маофен|мао цзянь|гуапянь|гуа пянь|тай пін|цуй мін|зелений'],
];
const EFFECTS = ['Розслабляє', 'Бадьорить', 'Без ефекту'];
const DETAILS = [
  ['origin', 'Походження', 'Наприклад: Юньнань, гори Фенікс'],
  ['harvest', 'Рік або збір', 'Наприклад: 2021 або березень 2026'],
  ['price', 'Ціна'], // «260 грн за 10 г», у формі власне поле
  ['shop', 'Де куплено', 'Назва магазину'],
  ['brewing', 'Як заварював'], // короткі примітки, кожна з нового рядка; у формі власне поле
];
const TEXT_FIELDS = ['name', 'review', ...DETAILS.map(([key]) => key)];
const BACKUP_FORMAT = 'teatoria-backup';

const android = /Android/i.test(navigator.userAgent);
const view = document.getElementById('view');
const tabs = document.getElementById('tabs');
let teas = [];
let ownTypes = []; // [{ name, brew, field }]
const allTypes = () => [...TYPES, ...ownTypes.map((type) => type.name)];
const chest = { type: '', noReview: false };
// Головний екран: hide приховані кнопки, pins винесені метрики. main: головна метрика «Чайної манії».
const home = { hide: [], pins: [], main: '' };
const NO_FILTER = { text: '', type: '', effect: '', again: false, byRating: false };
const filter = { ...NO_FILTER };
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
// old: чай, випитий колись раніше, перенесений з давніх нотаток; у скрині його теж немає.
// earlier: скільки разів пили до початку записів. Дат немає, тому в календар ці чаювання не йдуть.
// left: скільки грам лишилось (null, якщо не вказано). bought: скільки було після купівлі.
// dose: остання порція. brewed: коли її списано.
// sips: чаювання [{ at, grams, day }], новіші вище; day: відома лише дата, без години.
// buys: покупки [{ at, grams, sum, shop }], новіші вище. Для чаювання в закладі grams дорівнює null.
const STOCK = { once: false, old: false, earlier: 0, out: false, left: null, bought: null, dose: null, drunk: null, brewed: null, sips: null, buys: [] };

function guessType(name) {
  const words = ` ${name.toLowerCase().replace(/[^a-zа-яіїєґ]+/g, ' ')} `;
  const hit = HINTS.find(([, hints]) => hints.split('|').some((hint) => words.includes(` ${hint} `)));
  return hit ? hit[0] : '';
}

// Ціну зберігаємо завжди за 10 г
const priceText = (sum, weight) => `${(Math.round(sum / weight * 1000) / 100).toLocaleString('uk-UA', { maximumFractionDigits: 2 })} грн за 10 г`;
// «650 грн / 25 г» → 260. Без ваги перерахувати не можна, тоді null.
function pricePer10(text) {
  const found = text.trim().match(/^(\d[\d\s]*(?:[.,]\d+)?)\s*(?:грн|₴)\.?\s*(?:\/|за|на)\s*(\d+(?:[.,]\d+)?)\s*(?:г|гр|грам|грамів)\.?$/i);
  if (!found) return null;
  const [sum, weight] = found.slice(1).map((part) => Number(part.replace(/\s/g, '').replace(',', '.')));
  return weight ? Math.round(sum / weight * 1000) / 100 : null;
}

// Записи з попередніх версій: один «Улун» замість трьох і оцінки понад 10
function upgrade(tea) {
  tea.tasted = tea.tasted || null; // дата теперішнього спогаду; у старих записів її немає
  tea.past = tea.past || []; // попередні спогади
  tea.family = tea.family || ''; // записи того самого чаю мають спільну позначку
  tea.solo = Boolean(tea.solo); // людина сказала, що це інший чай, тож об'єднання не пропонуємо
  tea.kept = tea.kept || null; // чаювання, після якого враження залишили як є
  tea.buys = tea.buys || [];
  // До версії 11 зберігалося лише останнє заварювання
  tea.sips = tea.sips || (tea.brewed ? [{ at: tea.brewed, grams: null }] : []);
  if (tea.type === 'Улун') {
    const guess = guessType(tea.name);
    tea.type = guess.startsWith('Улун') ? guess : 'Улун середній';
  }
  if (tea.rating > 10) tea.rating = 10;
  const price = pricePer10(tea.price || '');
  if (price != null) tea.price = priceText(price, 10);
  else if (tea.price) {
    // Стара ціна без ваги: на 10 г не перерахувати, тому вона йде в текст спогаду. Для пуеру це ціна млинця.
    const whole = /пуер/.test(tea.type) && /^\d[\d\s]*грн$/.test(tea.price.trim()) ? ' за повний млинець' : '';
    tea.review = `${tea.review.trim()}\n\nЦіна: ${tea.price.trim()}${whole}`.trim();
    tea.price = '';
  }
  return tea;
}

function useTypes(types) {
  ownTypes.forEach((type) => { delete LOOK[type.name]; });
  ownTypes = types;
  ownTypes.forEach((type) => { LOOK[type.name] = [type.brew, type.field]; });
}
async function saveTypes(types) {
  try { await setMeta('types', types); } catch { toast('Не вдалося зберегти. Перевір вільне місце на телефоні.'); return false; }
  useTypes(types);
  return true;
}

async function loadTeas() {
  useTypes((await getMeta('types')) || []);
  Object.assign(home, await getMeta('home'));
  teas = (await transact('teas', 'readonly', (s) => s.getAll())).map((tea) => upgrade({ ...STOCK, ...tea }));
  teas.sort((a, b) => b.created - a.created);
}

const inChest = (tea) => !tea.once;
// Чаювання в чайній чи в гостях: є місце й рахунок, а не покупка
const visited = (tea) => tea.once && !tea.old;
const timesOf = (tea) => tea.earlier + tea.sips.length;
const available = (tea) => !tea.once && !tea.out;
const reviewed = (tea) => Boolean(tea.review.trim() || tea.rating != null || tea.effect);
// Нагадуємо про спогад лише тоді, коли чай уже пили
const awaitsReview = (tea) => !reviewed(tea) && Boolean(tea.drunk);

/* ---------- Дати, спогади й покупки ---------- */

const pad = (n) => String(n).padStart(2, '0');
const dayValue = (time) => { const d = new Date(time); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dateText = (time, month = 'long') => new Date(time).toLocaleDateString('uk-UA', { day: 'numeric', month, year: 'numeric' }).replace(/\s*р\.$/, '');
const money = (sum) => `${sum.toLocaleString('uk-UA', { maximumFractionDigits: sum < 100 ? 2 : 0 })}\u00a0грн`;
const cents = (sum) => Math.round(sum * 100) / 100;
const byDate = (a, b) => (b.at || 0) - (a.at || 0);

// Поле дати. value() дає час або null, якщо дати немає. Той самий день не змінює збережений час.
function dateField(label, time, onchange) {
  const input = el('input', { type: 'date', value: time ? dayValue(time) : '', max: dayValue(Date.now()), name: 'day', onchange: () => onchange && onchange(value()) });
  const value = () => {
    if (!input.value) return null;
    if (time && input.value === dayValue(time)) return time;
    if (input.value >= dayValue(Date.now())) return Date.now();
    return new Date(`${input.value}T12:00`).getTime();
  };
  return { input, value, node: el('label', { className: 'field' }, el('span', {}, label), input) };
}

// Усі спогади про чай, новіші вище. Найновіший лежить у самому записі, решта в past.
const reviewsOf = (tea) => [...(reviewed(tea) ? [{ at: tea.tasted, rating: tea.rating, effect: tea.effect, review: tea.review }] : []), ...tea.past];
function setReviews(tea, list) {
  const [last, ...past] = [...list].sort(byDate);
  const { at, rating, effect, review } = last || { at: null, rating: null, effect: '', review: '' };
  Object.assign(tea, { tasted: at, rating, effect, review, past });
}

// Ціна й магазин у записі завжди з найновішої покупки, де вони відомі
function setBuys(tea, list) {
  tea.buys = [...list].sort(byDate);
  const priced = tea.buys.find((buy) => buy.grams && buy.sum);
  const placed = tea.buys.find((buy) => buy.shop);
  if (priced) tea.price = priceText(priced.sum, priced.grams);
  if (placed) tea.shop = placed.shop;
}

// Спогад теж означає чаювання, якщо поруч у часі немає записаного заварювання
function sipFromReview(tea, at) {
  if (tea.sips.some((sip) => Math.abs(sip.at - at) < 36 * 3600000)) return;
  tea.sips = [{ at, grams: null, ...(dayValue(at) !== dayValue(Date.now()) && { day: true }) }, ...tea.sips].sort(byDate);
}

// Чай пили знову вже після останнього спогаду, і людина ще не вирішила, чи змінилося враження
const newImpression = (tea) => reviewed(tea) && tea.sips.length > 0 && Date.now() - tea.sips[0].at < 36 * 3600000
  && tea.sips[0].at > Math.max(tea.tasted || 0, tea.kept || 0);

// Відомі магазини, останні вище
function knownShops() {
  const names = [...teas.flatMap((tea) => tea.buys).sort(byDate).map((buy) => buy.shop), ...teas.map((tea) => tea.shop)];
  const seen = new Map();
  names.filter(Boolean).forEach((name) => { if (!seen.has(plain(name.trim()))) seen.set(plain(name.trim()), name.trim()); });
  return [...seen.values()];
}
// Та сама назва, написана іншими літерами, лишається одним магазином
const shopName = (text) => {
  const name = text.trim().replace(/\s+/g, ' ');
  return knownShops().find((other) => plain(other) === plain(name)) || name;
};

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
    toast('Не вдалося зберегти. Перевір вільне місце на телефоні.');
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
  shelf: 'M4 11h16M4 20h16M6 11V6h4v5M14 11V5h4v6M6 20v-5h4v5M14 20v-4h4v4',
  list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01',
  chest: 'M5 4.500h14v14H5zM5 9.200h14M5 13.800h14M11 6.900h2M11 11.500h2M11 16.200h2M7 18.500V20M17 18.500V20',
  quote: 'M5 5h14v11h-8l-4 3.500V16H5zM8.500 9h7M8.500 12h4.500',
  bag: 'M6 8h12l1 12H5zM9 8V6.500a3 3 0 0 1 6 0V8',
  cup: 'M4.500 10h15c-.2 4.300-2.300 7.300-5.200 8.200H9.700C6.800 17.300 4.700 14.300 4.500 10zM9.700 18.200v1.800h4.600v-1.800M10 3.500c-1 1.200 1 2.200 0 3.500M14 3.500c-1 1.200 1 2.200 0 3.500',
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
  close: 'M6 6l12 12M18 6L6 18',
  tune: 'M4 7.500h9M17 7.500h3M4 16.500h3M11 16.500h9M15 9.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 18.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  bowl: 'M4 9.500h16c-.4 4.800-3 7.800-6 8.700h-4c-3-.9-5.600-3.900-6-8.700zM10 18.200v1.300h4v-1.300',
  expand: 'M9 4.500H4.500V9M15 4.500h4.500V9M9 19.500H4.500V15M15 19.500h4.500V15',
  chart: 'M4 20h16M7 16.500V12M12 16.500V5M17 16.500V9',
  prev: 'M14.500 6l-6 6 6 6',
  next: 'M9.500 6l6 6-6 6',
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

// Краєвид і посуд для кожного типу. Свій тип людини бере 'svii' і фарбується в обраний колір.
const SCENES = {
  'Зелений': 'zelenyi', 'Жовтий': 'zhovtyi', 'Білий': 'bilyi', 'Улун світлий': 'ulun-svitlyi', 'Улун середній': 'ulun-serednii',
  'Улун темний': 'ulun-temnyi', 'Червоний': 'chervonyi', 'Шен пуер': 'shen', 'Шу пуер': 'shu', 'Хей ча': 'heicha', 'Габа': 'haba', 'Ароматизований': 'aromat',
};
// Колір неба, щоб смуга зі статусом iPhone продовжувала краєвид
const SKY = {
  skrynia: '#abc2bc', zelenyi: '#b6d4df', zhovtyi: '#ddd6be', bilyi: '#ccd5da', 'ulun-svitlyi': '#97cbd4', 'ulun-serednii': '#ccdcd9', 'ulun-temnyi': '#b3b4b7',
  chervonyi: '#d7af90', shen: '#b5bdb0', shu: '#73706d', heicha: '#849995', haba: '#9c8aa7', aromat: '#d5cfdb', svii: '#cbcbcb',
};

const sceneImage = (slug) => el('img', { src: `g-${slug}.webp`, alt: '', decoding: 'async', draggable: false });

// Краєвид типу. seed: у різних чаїв одного типу різний фрагмент. living: повільний туман.
function sceneArt(type, seed, living) {
  const image = sceneImage(SCENES[type] || 'svii');
  if (seed) {
    const next = seeded(seed);
    const zoom = 1.05 + next() * 0.75;
    image.style.objectPosition = `50% ${Math.round(14 + next() * 30)}%`;
    const flip = next() > 0.5;
    // Дзеркальний знімок має закривати всю рамку, тому точка збільшення ближча до середини
    const side = flip ? (1 + next() * (zoom - 1)) / (1 + zoom) : next();
    image.style.transformOrigin = `${(side * 100).toFixed(1)}% ${Math.round(25 + next() * 30)}%`;
    image.style.transform = `scale(${(flip ? -zoom : zoom).toFixed(2)}, ${zoom.toFixed(2)})`;
  }
  return el('span', { className: `scene${SCENES[type] ? '' : ' own'}${living ? ' living' : ''}` }, image,
    living && el('i', { className: 'mist' }), living && el('i', { className: 'mist far' }));
}

const vesselArt = (type) => el('img', { className: 'vessel', src: `p-${SCENES[type] || 'svii'}.webp`, alt: '', draggable: false });

// Головний краєвид плавно змінюється на краєвид обраного типу
function changeScene(box, type) {
  if (box.dataset.type === type) return;
  const first = box.dataset.type === undefined;
  box.dataset.type = type;
  const next = type ? sceneArt(type, '', true) : el('span', { className: 'scene living' }, sceneImage('skrynia'), el('i', { className: 'mist' }), el('i', { className: 'mist far' }));
  next.style.setProperty('--brew', (LOOK[type] || LOOK[''])[0]);
  const old = [...box.children];
  box.append(next);
  paintSky(type ? SCENES[type] || 'svii' : 'skrynia');
  if (first || calm.matches) { old.forEach((node) => node.remove()); return; }
  next.classList.add('arrive');
  setTimeout(() => old.forEach((node) => node.remove()), 1300);
}

function paintSky(slug) {
  document.querySelector('meta[name=theme-color]').content = SKY[slug] || (matchMedia('(prefers-color-scheme: dark)').matches ? '#111615' : '#f3f4f1');
}

// Екран чаю і таймер живуть у кольорах свого краєвиду
function setMood(tea) {
  const slug = tea ? SCENES[tea.type] || 'svii' : '';
  if (slug) {
    look(document.body, tea.type);
  } else delete document.body.dataset.mood;
  paintSky(slug);
}

function look(node, type) {
  const [brew, field] = LOOK[type] || LOOK[''];
  node.style.setProperty('--brew', brew);
  node.style.setProperty('--field', field);
  node.dataset.mood = SCENES[type] || 'svii';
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

const hideToast = () => { clearTimeout(toastTimer); document.getElementById('toast').classList.remove('on', 'act'); };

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
const countReviews = (n) => plural(n, 'спогад', 'спогади', 'спогадів');

const grams = (value) => `${value.toLocaleString('uk-UA', { maximumFractionDigits: 1 })}\u00a0г`;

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
  Object.assign(filter, NO_FILTER, change);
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
  popup.scrollTop = 0;
  popup.focus(); // щоб жодна кнопка не виглядала обраною, а клавіатура не відкривалася сама
}
// Хрестик угорі, бо низ вікна може закрити клавіатура
const popupHead = (title) => el('div', { className: 'popup-head' }, el('h2', {}, title),
  el('button', { className: 'close', 'aria-label': 'Закрити', onclick: closePopup }, icon('close')));
popup.addEventListener('click', (e) => { if (e.target === popup) closePopup(); });

// Фото повністю, без обрізання. Дотик, хрестик або «назад» закриває.
const viewer = document.getElementById('photo');
function openPhotos(tea, index) {
  const strip = el('div', { className: 'photo-strip' }, ...tea.photos.map((photo, i) =>
    el('div', {}, el('img', { src: photoUrl(photo), alt: `${tea.name}, фото ${i + 1}` }))));
  viewer.replaceChildren(strip, el('button', { className: 'round', 'aria-label': 'Закрити фото' }, icon('close')));
  viewer.showModal();
  strip.scrollLeft = strip.clientWidth * index;
}
viewer.addEventListener('click', () => viewer.close());

const picture = (tea) => el('span', { className: 'media' }, tea.photos[0]
  ? el('img', { src: photoUrl(tea.photos[0]), alt: '', loading: 'lazy', decoding: 'async' })
  : sceneArt(tea.type, tea.id));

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
      el('button', { className: 'primary', onclick: () => brew(tea) }, brewLabel(tea)),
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

// Кількість чаювань: null, якщо порожньо, NaN, якщо це не ціле число
const readTimes = (text) => { const value = text.trim(); return !value ? null : /^\d{1,4}$/.test(value) ? Number(value) : NaN; };
function timesField(label, value, oninput = () => {}) {
  const input = el('input', { type: 'text', inputMode: 'numeric', autocomplete: 'off', name: 'times', value: value == null ? '' : String(value), placeholder: 'Наприклад: 40', oninput });
  return { input, node: el('label', { className: 'field' }, el('span', {}, label), input) };
}

// Порція, яку пропонуємо: остання для цього чаю, інакше остання взагалі, але не більша за залишок
function portion(tea) {
  let dose = tea.dose;
  if (!dose) {
    const last = teas.filter((other) => other.dose && other.brewed).sort((a, b) => b.brewed - a.brewed)[0];
    dose = last ? last.dose : null;
  }
  return dose && tea.left ? Math.min(dose, tea.left) : dose;
}
const brewLabel = (tea) => (portion(tea) ? `Заварити ${grams(portion(tea))}` : 'Заварити');

// Один дотик, якщо порція відома
function brew(tea, withTimer = true) {
  const dose = portion(tea);
  if (dose) pour(tea, dose, withTimer); else askDose(tea);
}

// Списує порцію і відкриває таймер. Повтор протягом двох годин спершу перепитує.
async function pour(tea, dose, withTimer, sure) {
  if (!sure && tea.brewed && Date.now() - tea.brewed < 7200000) {
    const at = new Date(tea.brewed).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
    openPopup('', popupHead(tea.name),
      el('p', {}, `Ти вже записав це чаювання о ${at}. Списати чай ще раз?`),
      el('div', { className: 'stack' },
        withTimer && el('button', { className: 'primary', onclick: () => { closePopup(); go(`#/timer/${tea.id}`); } }, 'Ні, лише таймер'),
        el('button', { className: withTimer ? 'secondary' : 'primary', onclick: () => pour(tea, dose, withTimer, true) }, dose ? `Списати ще ${grams(dose)}` : 'Записати ще раз'),
        !withTimer && el('button', { className: 'link', onclick: closePopup }, 'Ні')));
    return;
  }
  const before = stockOf(tea);
  tea.drunk = tea.brewed = Date.now();
  tea.sips = [{ at: tea.brewed, grams: dose || null }, ...tea.sips];
  if (dose) {
    // Останній неповний залишок не стає звичною порцією
    if (!tea.dose || dose !== before.left) tea.dose = dose;
    if (tea.left != null) setLeft(tea, tea.left - dose);
  }
  if (!(await saveTea(tea))) { Object.assign(tea, before); return; }
  closePopup();
  if (withTimer) go(`#/timer/${tea.id}`);
  else {
    await refresh();
    if (newImpression(tea)) openPopup('', popupHead('Як цього разу?'), el('p', { className: 'muted' }, impressionText(tea)), el('div', { className: 'stack' }, impressionButtons(tea, () => { closePopup(); refresh(); })));
  }
  const result = tea.out ? 'Це був останній запас, чай закінчився'
    : dose && tea.left != null ? `Списано ${grams(dose)}, лишилось ${grams(tea.left)}` : 'Записано';
  toast(result, 'Скасувати', async () => {
    Object.assign(tea, before);
    await saveTea(tea);
    refresh();
  });
}

// «Оновити враження» відкриває новий спогад, а попередній лишається в історії
function impressionButtons(tea, done) {
  return el('div', { className: 'pair' },
    el('button', { className: 'secondary', onclick: () => { closePopup(); go(`#/again/${tea.id}`); } }, 'Оновити враження'),
    el('button', { className: 'secondary', onclick: async () => {
      tea.kept = Date.now();
      await saveTea(tea);
      done();
    } }, 'Залишити як є'));
}
const impressionText = (tea) => `Ти вже пив цей чай${tea.rating != null ? ` і поставив ${tea.rating} з 10` : ''}. Враження змінилося?`;

function askDose(tea) {
  const { input, node } = gramsField('Інша кількість', null, 'Наприклад: 7,5');
  const typed = (withTimer) => {
    const dose = readGrams(input);
    if (dose === undefined) return;
    if (!dose) { toast('Впиши, скільки грам, або обери «Не зважував»'); return; }
    pour(tea, dose, withTimer);
  };
  const usual = [...new Set([4, 5, 6, 7, 8, ...(tea.dose ? [tea.dose] : [])])].sort((a, b) => a - b);
  openPopup('', popupHead(tea.name),
    el('p', { className: 'muted' }, tea.left != null ? `У скрині ${grams(tea.left)}. Торкнись порції, і відкриється таймер.` : 'Торкнись порції, і відкриється таймер.'),
    el('div', { className: 'chips doses' }, ...usual.map((n) => el('button', { className: 'chip', onclick: () => pour(tea, n, true) }, grams(n)))),
    node,
    el('div', { className: 'stack' },
      el('button', { className: 'primary', onclick: () => typed(true) }, 'Заварити'),
      el('button', { className: 'link', onclick: () => typed(false) }, 'Записати без таймера'),
      el('button', { className: 'link', onclick: () => pour(tea, null, true) }, 'Не зважував')));
}

function askRefill(tea) {
  const { input, node } = gramsField('Інша кількість', null, 'Наприклад: 30');
  const price = priceInput(tea.price, () => {});
  const shop = shopInput('Де купив', 'Назва магазину', tea.shop);
  const refill = async (bought) => {
    if (price.bad()) { toast('У ціні впиши лише суму цифрами'); price.input.focus(); return; }
    const before = { ...stockOf(tea), price: tea.price, shop: tea.shop };
    const paid = price.paidFor(bought);
    const rest = tea.out || tea.once ? 0 : tea.left;
    tea.once = tea.old = false;
    tea.out = false;
    tea.left = bought ? Math.round(((rest || 0) + bought) * 10) / 10 : rest || null;
    tea.bought = tea.left;
    setBuys(tea, [{ at: Date.now(), grams: bought || null, sum: paid, shop: shop.value() }, ...tea.buys]);
    if (!(await saveTea(tea))) { Object.assign(tea, before); return; }
    Object.assign(chest, { type: '', noReview: false });
    closePopup();
    refresh();
    toast((tea.left ? `У скрині ${grams(tea.left)}` : 'Чай знову у скрині') + (paid ? `, записано ${money(paid)}` : ''), 'Скасувати', async () => {
      Object.assign(tea, before);
      await saveTea(tea);
      refresh();
    });
  };
  openPopup('', popupHead(tea.name),
    el('p', { className: 'muted' }, tea.once ? 'Чай з\'явиться у скрині, а спогад залишиться.'
      : tea.out ? 'Зараз закінчився. Скільки купив?'
        : tea.left != null ? `У скрині ще ${grams(tea.left)}, нова покупка додасться.`
          : 'Старий залишок не вказано, тож рахуватиму лише нову покупку.'),
    price.node, shop.node,
    el('p', { className: 'field label' }, 'Скільки купив'),
    el('div', { className: 'chips doses' }, ...[25, 50, 100].map((n) => el('button', { className: 'chip', onclick: () => refill(n) }, grams(n)))),
    node,
    el('div', { className: 'stack' },
      el('button', { className: 'primary', onclick: () => {
        const bought = readGrams(input);
        if (bought !== undefined) refill(bought);
      } }, 'Поповнити')));
}

// Одна покупка: дописати минулу (index null) або виправити записану. Залишок у скрині не змінюється.
function askBuy(tea, index = null) {
  const buy = index == null ? { at: Date.now(), grams: null, sum: null, shop: tea.shop } : tea.buys[index];
  const visit = visited(tea) && (index == null || !buy.grams);
  const day = dateField(visit ? 'Коли пив' : 'Коли купив', buy.at);
  const amount = gramsField('Скільки грам', buy.grams, 'Наприклад: 50');
  const paid = sumField('Скільки заплатив разом', buy.sum);
  const shop = shopInput(visit ? 'Де пив' : 'Де купив', visit ? 'Назва чайної' : 'Назва магазину', buy.shop);
  const apply = async (list) => {
    const before = { buys: tea.buys, price: tea.price, shop: tea.shop };
    setBuys(tea, list);
    if (!(await saveTea(tea))) { Object.assign(tea, before); return; }
    closePopup();
    refresh();
  };
  const others = tea.buys.filter((_, i) => i !== index);
  const save = () => {
    const weight = visit ? null : readGrams(amount.input);
    if (weight === undefined) return;
    if (Number.isNaN(paid.value())) { toast('Впиши лише суму цифрами'); paid.input.focus(); return; }
    if (!day.value()) { toast('Обери дату'); return; }
    if (!weight && !paid.value() && !shop.value()) { toast('Впиши суму, грами або місце'); return; }
    apply([{ at: day.value(), grams: weight || null, sum: paid.value(), shop: shop.value() }, ...others]);
  };
  openPopup('', popupHead(index == null ? (visit ? 'Дописати чаювання' : 'Дописати покупку') : (visit ? 'Чаювання' : 'Покупка')),
    !visit && el('p', { className: 'muted' }, 'Лише для статистики. Грами у скрині не зміняться.'),
    day.node, !visit && amount.node, paid.node, shop.node,
    el('div', { className: 'stack' }, el('button', { className: 'primary', onclick: save }, 'Зберегти'),
      index != null && el('button', { className: 'link danger', onclick: async () => {
        if (await ask('Видалити цей запис зі статистики?', 'Видалити', true)) apply(others);
      } }, 'Видалити')));
}

function askLeft(tea) {
  const { input, node } = gramsField('Скільки грам лишилось?', tea.left || null, 'Наприклад: 35');
  const apply = async (change) => {
    const before = stockOf(tea);
    change();
    if (!(await saveTea(tea))) { Object.assign(tea, before); return; }
    closePopup();
    refresh();
  };
  openPopup('', popupHead(tea.name), node,
    el('div', { className: 'stack' },
      el('button', { className: 'primary', onclick: () => {
        const value = readGrams(input);
        if (value !== undefined) apply(() => setLeft(tea, value));
      } }, 'Зберегти'),
      el('button', { className: 'secondary', onclick: () => apply(() => finishTea(tea)) }, 'Закінчився'),
      reviewed(tea) && el('button', { className: 'link', onclick: () => apply(() => Object.assign(tea, { once: true, out: false, left: null, bought: null })) }, 'Це було разове чаювання')));
  input.focus();
}

// Скільки разів чай пили за життя. Записані тут чаювання входять у це число, наступне додасть ще одне.
function askTimes(tea) {
  const recorded = tea.sips.length;
  const { input, node } = timesField('Скільки разів пив за життя', timesOf(tea) || null);
  const save = async () => {
    const value = readTimes(input.value);
    if (Number.isNaN(value)) { toast('Впиши ціле число, наприклад 40'); input.focus(); return; }
    if (value != null && value < recorded) { toast(`Тут уже записано ${countSips(recorded)}, менше вписати не можна`); input.focus(); return; }
    const before = tea.earlier;
    tea.earlier = value == null ? 0 : value - recorded;
    if (!(await saveTea(tea))) { tea.earlier = before; return; }
    closePopup();
    refresh();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  openPopup('', popupHead(tea.name), node,
    el('p', { className: 'muted form-note' }, `Можна приблизно. Наступне заварювання додасть ще одне.${recorded ? ` З них уже записано тут: ${recorded}.` : ''}`),
    el('div', { className: 'stack' }, el('button', { className: 'primary', onclick: save }, 'Зберегти')));
  input.focus();
}

function addMenu() {
  const option = (name, title, text, onclick) => el('button', { className: 'option', onclick }, icon(name), el('span', {}, el('b', {}, title), text));
  openPopup('', popupHead('Що додати?'),
    el('div', { className: 'options' },
      option('bag', 'Новий чай', 'Купив уперше, кладу у скриню', () => { closePopup(); go('#/new'); }),
      option('again', 'Поповнив запаси', 'Докупив чай, який уже записаний', chooseRefill),
      option('cup', 'Разове чаювання', 'Лише спогад, у скриню не потрапить', () => { closePopup(); go('#/once'); }),
      option('leaf', 'Старий спогад', 'Чай, який пив колись раніше', () => { closePopup(); go('#/old'); })));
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
  openPopup('tall', popupHead('Що докупив?'),
    el('label', { className: 'search' }, icon('search'), el('input', { type: 'search', placeholder: 'Назва', 'aria-label': 'Пошук', autocomplete: 'off', oninput: (e) => paint(e.target.value) })),
    list);
}

const stockText = (tea) => (tea.once && tea.old ? 'Старий спогад' : tea.once ? 'Разове чаювання' : tea.out ? 'Закінчився' : tea.left != null ? `Лишилось ${grams(tea.left)}` : 'Грами не вказано');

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
  const ring = svg('<circle cx="60" cy="60" r="58"/><circle class="done" cx="60" cy="60" r="58" pathLength="1"/>', '0 0 120 120');
  const glass = el('div', { className: 'brew-glass' }, el('div', { className: 'moon' }, ring, el('i', { className: 'steam' }), el('i', { className: 'steam' }), el('i', { className: 'steam' }), vesselArt(tea.type)));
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

  // Чай ще без оцінки: після першого проливу пропонуємо поставити її тут
  const verdict = tea.rating == null && el('div', { className: 'brew-rate' }, el('p', {}, 'Як тобі чай?'),
    rateRow(tea, () => toast(tea.rating == null ? 'Оцінку прибрано' : `Оцінка ${tea.rating} збережена`)));

  // Чай п'ють не вперше: після першого проливу питаємо, чи змінилося враження
  const impression = newImpression(tea) && el('div', { className: 'brew-again' }, el('p', {}, impressionText(tea)),
    impressionButtons(tea, () => { impression.remove(); toast('Спогад лишився як був'); }));

  const paint = () => {
    const left = timer.end ? Math.max(0, timer.end - Date.now()) : 0;
    const done = timer.end ? 1 - left / (timer.seconds * 1000) : 0;
    ring.style.setProperty('--done', done);
    glass.classList.toggle('on', Boolean(timer.end));
    time.textContent = clock(timer.end ? Math.ceil(left / 1000) : timer.seconds);
    pour.textContent = `Пролив ${timer.pour}`;
    main.textContent = timer.end ? 'Зупинити' : 'Почати';
    less.style.visibility = more.style.visibility = timer.end ? 'hidden' : 'visible';
    if (verdict) verdict.hidden = timer.pour < 2;
    if (impression) impression.hidden = timer.pour < 2;
    again.style.visibility = !timer.end && timer.pour > 1 ? 'visible' : 'hidden';
  };
  // Попередні примітки про заварювання під рукою, поки чай настоюється
  const notes = el('p', { className: 'brew-note brew-tips' });
  const paintNotes = () => { notes.textContent = tipsOf(tea).join('\n'); notes.hidden = !notes.textContent; };
  paintNotes();
  paint();
  timer.repaint = paint; // таймер, запущений раніше, малює вже на цьому екрані

  show(look(el('section', { className: 'brew' }, sceneArt(tea.type, '', true),
    el('div', { className: 'brew-head' },
      el('button', { className: 'round', 'aria-label': 'Назад', onclick: () => back(1, `#/tea/${tea.id}`) }, icon('back')),
      el('h2', {}, tea.name)),
    glass, pour,
    el('div', { className: 'brew-row' }, less, time, more),
    main, again, verdict, impression,
    notes,
    el('button', { className: 'link wide', onclick: () => askTip(tea, null, paintNotes) }, 'Додати примітку'),
    el('p', { className: 'brew-note' }, 'Час орієнтовний. Не закривай екран, інакше сигналу не буде.')), tea.type));
}

/* ---------- Оцінка одним дотиком ---------- */

// Ряд 1–10. Повторний дотик до тієї самої оцінки прибирає її.
function rateRow(tea, onchange) {
  const rate = async (value) => {
    const before = { rating: tea.rating, effect: tea.effect, review: tea.review, tasted: tea.tasted, past: tea.past };
    const first = !reviewed(tea);
    tea.rating = before.rating === value ? null : value;
    if (first) tea.tasted = Date.now();
    if (!reviewed(tea)) setReviews(tea, tea.past);
    if (!(await saveTea(tea))) Object.assign(tea, before);
    paint();
    onchange();
  };
  const buttons = Array.from({ length: 10 }, (_, i) =>
    el('button', { type: 'button', 'aria-label': `Оцінка ${i + 1} з 10`, onclick: () => rate(i + 1) }, el('i', {}, String(i + 1))));
  const paint = () => buttons.forEach((button, i) => {
    button.className = i < tea.rating ? 'full' : '';
    button.setAttribute('aria-pressed', tea.rating === i + 1);
  });
  paint();
  return el('div', { className: 'rate', role: 'group', 'aria-label': 'Оцінка' }, ...buttons);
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
    el('span', { className: 'card-kind' }, [tea.type, tea.once && (tea.old ? 'старий спогад' : 'разове чаювання')].filter(Boolean).join(', ')),
    tea.tasted && el('span', { className: 'card-kind' }, dateText(tea.tasted, 'short')))), tea.type);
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
      ...(tea.out ? [el('button', { className: 'link', onclick: () => askRefill(tea) }, 'Поповнити')]
        : [tea.left != null && el('button', { className: 'amount', 'aria-label': `Лишилось ${grams(tea.left)}, змінити`, onclick: () => askLeft(tea) }, grams(tea.left)),
          el('button', { className: 'brew-now', 'aria-label': brewLabel(tea), onclick: () => brew(tea) }, icon('cup'), portion(tea) ? grams(portion(tea)) : 'Заварити')]),
      awaitsReview(tea) && el('button', { className: 'remind', onclick: () => go(`#/edit/${tea.id}/review`) }, 'Додай спогад'))), tea.type);
}

/* ---------- Що видно на головному екрані ---------- */

const HOME_PARTS = [['random', 'Що заварити'], ['forgotten', 'Давно не пив'], ['mania', 'Чайна манія'], ['reminder', 'Нагадування про спогад']];
const shown = (part) => !home.hide.includes(part);
async function saveHome(change) {
  const before = { ...home };
  Object.assign(home, change);
  try { await setMeta('home', { ...home }); return true; } catch { Object.assign(home, before); toast('Не вдалося зберегти'); return false; }
}
const toggled = (list, item) => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item]);

// Метрики, винесені на головний екран
function pinned() {
  const keys = METRICS.filter(([key]) => home.pins.includes(key));
  return keys.length > 0 && el('div', { className: 'tiles pinned' }, ...keys.map(([key]) => metricTile(key)));
}

function setupHome() {
  const row = (label, on, change) => el('label', { className: 'switch' }, label, el('input', { type: 'checkbox', checked: on, onchange: async (e) => {
    const input = e.target;
    if (await saveHome(change())) refresh(); else input.checked = !input.checked;
  } }));
  openPopup('', popupHead('Головний екран'),
    el('p', { className: 'muted' }, 'Приховане не видаляється, його можна повернути тут.'),
    el('div', { className: 'switches' }, ...HOME_PARTS.map(([key, label]) => row(label, shown(key), () => ({ hide: toggled(home.hide, key) })))),
    el('h2', { className: 'switches-head' }, 'Винести метрику'),
    el('div', { className: 'switches' }, ...METRICS.map(([key, label]) => row(label, home.pins.includes(key), () => ({ pins: toggled(home.pins, key) })))),
    el('div', { className: 'stack' }, el('button', { className: 'primary', onclick: closePopup }, 'Готово'),
      el('button', { className: 'link', onclick: () => { closePopup(); go('#/mania'); } }, 'Відкрити «Чайну манію»')));
}

/* ---------- Чайна поличка ---------- */

// Вигляд скрині: полички чи список. Пам'ятається на цьому телефоні.
const shelfView = {
  get on() { try { return localStorage.getItem('teatoria-vyhliad') !== 'spysok'; } catch { return true; } },
  set on(value) { try { localStorage.setItem('teatoria-vyhliad', value ? 'polytsi' : 'spysok'); } catch { /* без пам'яті */ } },
};

function jar(tea, shape) {
  const art = el('i', { className: 'jar-art' });
  art.style.backgroundImage = `url(b-${SCENES[tea.type] || 'svii'}.webp)`;
  art.style.backgroundPosition = `${shape * 50}% 0`;
  return el('li', {}, look(el('button', { className: 'jar', onclick: () => dive(tea, art, shape) }, art,
    el('b', {}, tea.name), el('span', {}, tea.left != null ? grams(tea.left) : 'без ваги')), tea.type));
}

// Дотик до баночки: кришка піднімається, камера заходить згори й пірнає в чай, далі екран чаю.
// Отвір кожної форми на зображенні: висота центру й ширина, частки від розмірів баночки
const MOUTHS = [[0.303, 0.45], [0.358, 0.6], [0.406, 0.5]];
const LEAVES = {
  zelenyi: '#8a9a5c', zhovtyi: '#b7a25a', bilyi: '#b9bba4', 'ulun-svitlyi': '#74895a', 'ulun-serednii': '#86693f', 'ulun-temnyi': '#6b4a35',
  chervonyi: '#7c4a2c', shen: '#8a8652', shu: '#6e4632', heicha: '#5c5144', haba: '#74594a', aromat: '#8b8d64',
};
// Колір поливи для вінця
const GLAZE = {
  aromat: '#bf9a8c', bilyi: '#cccdc7', chervonyi: '#914339', haba: '#665064', heicha: '#3e4744', shen: '#9b9361', shu: '#4d3e39',
  svii: '#919492', 'ulun-serednii': '#8c7751', 'ulun-svitlyi': '#81a198', 'ulun-temnyi': '#745140', zelenyi: '#7b966f', zhovtyi: '#bc9f52',
};
let diving = false;
async function dive(tea, art, shape) {
  if (diving) return;
  const open = () => go(`#/tea/${tea.id}`);
  if (calm.matches || !art.animate) { open(); return; }
  diving = true;
  const box = art.getBoundingClientRect();
  const [mouthY, mouthW] = MOUTHS[shape];
  const [x, y] = [box.left + box.width / 2, box.top + box.height * mouthY];
  const [cx, cy] = [innerWidth / 2, innerHeight / 2];
  const wide = Math.hypot(innerWidth, innerHeight) * 1.12;
  const first = box.width * mouthW;
  const BIG = 4; // баночка намальована більшою, щоб під час наближення не розпливалась

  const slug = SCENES[tea.type] || 'svii';
  const layer = (name, row) => {
    const node = el('i', { className: name });
    Object.assign(node.style, { left: `${cx - box.width * BIG / 2}px`, top: `${cy - box.height * BIG * mouthY}px`, width: `${box.width * BIG}px`, height: `${box.height * BIG}px`,
      transformOrigin: `50% ${mouthY * 100}%`, backgroundImage: art.style.backgroundImage, backgroundPosition: `${shape * 50}% ${row * 50}%` });
    return node;
  };
  const veil = el('i', { className: 'dive-veil' });
  const body = layer('dive-jar', 1);
  const lid = layer('dive-jar', 2);
  const tealeaf = el('i', { className: 'dive-tea' });
  Object.assign(tealeaf.style, { left: `${cx - wide / 2}px`, top: `${cy - wide / 2}px`, width: `${wide}px`, height: `${wide}px`, backgroundColor: LEAVES[slug] || 'var(--brew)', boxShadow: `0 0 0 ${wide * 0.028}px ${GLAZE[slug]}, inset 0 0 0 ${wide * 0.006}px rgb(0 0 0 / .5)` });
  const box3d = look(el('div', { className: 'dive', 'aria-hidden': true }, veil, body, tealeaf, lid), tea.type);

  // Наближення рівне для ока: розмір росте в однакову кількість разів за однаковий час
  const steps = Array.from({ length: 25 }, (_, i) => i / 24);
  const path = steps.map((t) => {
    const p = t * t * (3 - 2 * t);
    const grow = (wide / first) ** p;
    const tilt = 0.13 + 0.87 * Math.min(1, p * 1.5) ** 1.4; // від погляду збоку до погляду згори
    const move = (1 - p) ** 1.6;
    return { grow, tilt, at: `translate(${(x - cx) * move}px, ${(y - cy) * move}px)` };
  });
  const zoom = { duration: 620, delay: 200, fill: 'both', easing: 'linear' };
  try {
    document.body.append(box3d);
    art.style.visibility = 'hidden';
    const from = `translate(${x - cx}px, ${y - cy}px) scale(${1 / BIG})`;
    lid.animate([{ transform: from }, { transform: `translate(${x - cx + box.width * 0.1}px, ${y - cy - box.height * 0.42}px) rotate(7deg) scale(${1.08 / BIG})`, opacity: 1, offset: 0.62 },
      { transform: `translate(${x - cx + box.width * 0.3}px, ${y - cy - box.height * 1.1}px) rotate(16deg) scale(${1.5 / BIG})`, opacity: 0 }], { duration: 520, fill: 'both', easing: 'cubic-bezier(.3, .1, .3, 1)' });
    body.animate(path.map(({ grow, tilt, at }) => ({ transform: `${at} scale(${grow / BIG}, ${grow / BIG * Math.sqrt(Math.max(0.05, 1 - tilt * tilt))})` })), zoom);
    tealeaf.animate(path.map(({ grow, tilt, at }) => ({ transform: `${at} scale(${grow * first / wide}, ${grow * first / wide * tilt})` })), zoom);
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, delay: 180, fill: 'both' });
    await new Promise((done) => setTimeout(done, 740));
    open();
    // Екран чаю малюється не одразу: чекаємо на нього, але не довше секунди
    for (let i = 0; i < 60 && !view.querySelector('.sheet'); i++) await new Promise(requestAnimationFrame);
    await new Promise((done) => setTimeout(done, 60));
    await box3d.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.18)' }], { duration: 380, fill: 'both', easing: 'ease-out' }).finished;
  } catch { if (location.hash !== `#/tea/${tea.id}`) open(); } finally {
    box3d.remove();
    art.style.visibility = '';
    diving = false;
  }
}

// Форма баночки в кожного чаю своя, дві однакові поруч не стоять
function jars(list) {
  let last = -1;
  return list.map((tea) => {
    let shape = Math.floor(seeded(tea.id)() * 3);
    if (shape === last) shape = (shape + 1) % 3;
    last = shape;
    return jar(tea, shape);
  });
}

// Один тип: великі баночки по три на полиці. Усі: своя полиця на тип, довга гортається вбік.
function teaShelves(list, type) {
  new Image().src = 'lystia.webp'; // листя для анімації має бути готове до дотику
  if (type) return el('ul', { className: 'shelves one' }, ...jars(list));
  const kinds = new Set([...allTypes(), ...list.map((tea) => tea.type).filter(Boolean)]);
  const groups = [...kinds].map((kind) => [kind, list.filter((tea) => tea.type === kind)]);
  groups.push(['Вид не вказано', list.filter((tea) => !tea.type)]);
  return el('div', { className: 'shelves' }, ...groups.filter(([, some]) => some.length).map(([kind, some]) => {
    const row = el('section', { className: some.length > 4 ? 'tier long' : 'tier', 'aria-label': kind }, el('h3', {}, kind), el('ul', {}, ...jars(some)));
    row.style.setProperty('--n', some.length);
    return row;
  }));
}

function viewSwitch(paint) {
  const button = (on, name, label) => {
    const node = el('button', { 'aria-label': label, onclick: () => { if (shelfView.on !== on) { shelfView.on = on; paint(); } } }, icon(name));
    node.setAttribute('aria-pressed', shelfView.on === on);
    return node;
  };
  return el('div', { className: 'view-switch', role: 'group', 'aria-label': 'Вигляд скрині' }, button(true, 'shelf', 'Полички'), button(false, 'list', 'Список'));
}

function chestScreen() {
  const mine = teas.filter(inChest);
  const stocked = mine.filter(available);
  const count = (type) => stocked.filter((tea) => tea.type === type).length;
  // У шафі лише ті види, які є у скрині
  const kinds = mine.length ? allTypes().filter((type) => mine.some((tea) => tea.type === type)) : TYPES.slice(0, 7);
  const unweighed = stocked.filter((tea) => tea.left == null).length;
  const weighed = stocked.filter((tea) => tea.left != null);
  const total = weighed.reduce((sum, tea) => sum + tea.left, 0);
  const list = el('section', { className: 'block' });
  const glasses = [];

  const choose = (type) => {
    chest.type = chest.type === type ? '' : type;
    chest.noReview = false;
    paint();
    list.classList.remove('enter');
    void list.offsetWidth; // запускає появу списку знову
    list.classList.add('enter');
  };
  const paint = () => {
    glasses.forEach(({ node, type }) => node.setAttribute('aria-pressed', chest.type === type));
    changeScene(scene, chest.type);
    cabinet.dataset.mood = chest.type ? SCENES[chest.type] || 'svii' : 'skrynia';
    const found = mine.filter((tea) => (!chest.type || tea.type === chest.type) && (!chest.noReview || awaitsReview(tea)));
    const now = found.filter((tea) => !tea.out);
    const gone = found.filter((tea) => tea.out);
    const narrowed = chest.type || chest.noReview;
    list.replaceChildren(
      el('div', { className: 'block-head' }, el('h2', {}, chest.noReview ? 'Без спогаду' : chest.type || 'Асортимент'),
        narrowed ? el('button', { className: 'link', onclick: () => { chest.type = ''; chest.noReview = false; paint(); } }, 'Показати всі')
          : unweighed ? el('button', { className: 'link', onclick: () => go('#/grams') }, `Вписати грами: ${unweighed}`) : '', now.length && !chest.noReview ? viewSwitch(paint) : ''),
      now.length ? (shelfView.on && !chest.noReview ? teaShelves(now, chest.type) : el('ul', { className: 'rows' }, ...now.map(chestRow))) : el('p', { className: 'muted' }, 'Зараз у скрині такого чаю немає.'),
      ...(gone.length ? [el('h2', { className: 'gone-head' }, 'Закінчилися'), el('ul', { className: 'rows' }, ...gone.map(chestRow))] : []));
  };
  const vessel = (type, name, n) => {
    const node = el('button', { 'aria-label': type ? `${type}: ${countTeas(n)}` : 'Усі чаї', onclick: () => choose(type) },
      vesselArt(type), el('b', {}, String(n)), el('span', {}, name));
    glasses.push({ node, type });
    return node;
  };
  const scene = el('div', { className: 'cabinet-scene' });
  const cabinet = el('section', { className: 'cabinet' }, scene,
    el('div', { className: 'cabinet-head' },
      el('div', {}, el('h1', {}, mine.length ? countTeas(stocked.length) : 'Teatoria'),
        el('p', {}, !mine.length ? 'Чайна скриня поки порожня'
          : weighed.length ? `у чайній скрині, ${weighed.length < stocked.length ? 'щонайменше' : 'разом'} ${grams(total)}` : 'у твоїй чайній скрині')),
      el('div', { className: 'head-buttons' },
        teas.length > 0 && el('button', { className: 'round', 'aria-label': 'Що показувати на цьому екрані', onclick: setupHome }, icon('tune')),
        el('button', { className: 'round', 'aria-label': 'Копія записів', onclick: () => go('#/backup') }, icon('copy')))),
    el('div', { className: 'shelf' }, vessel('', 'Усі', stocked.length), ...kinds.map((type) => vessel(type, type.replace('Ароматизований', 'Аромати\u00adзований'), count(type)))));

  const toMania = el('button', { className: 'to-stats', onclick: () => go('#/mania') }, icon('chart'), el('b', {}, 'Чайна манія'),
    el('span', {}, 'Уся статистика: чаювання, смаки, витрати'));

  if (!mine.length) {
    changeScene(scene, '');
    cabinet.dataset.mood = 'skrynia';
    return show(cabinet, teas.length > 0 && el('div', { className: 'advice' }, shown('mania') && toMania), pinned(), el('div', { className: 'nothing' },
      el('h2', {}, 'Перший чай'),
      el('p', { className: 'muted', style: 'margin: 8px 0 22px' }, 'Додай чай, який купив, або віднови записи з файлу.'),
      el('button', { className: 'primary wide', onclick: addMenu }, 'Додати чай'),
      el('button', { className: 'link wide', style: 'text-align: center; margin-top: 8px', onclick: () => go('#/backup') }, 'Відновити з файлу')));
  }

  const waiting = mine.filter(awaitsReview);
  show(cabinet,
    el('div', { className: 'advice' },
      shown('random') && el('button', { onclick: () => suggest('Що заварити', anyTea()) }, icon('shuffle'), el('b', {}, 'Що заварити'), el('span', {}, 'Випадковий чай')),
      shown('forgotten') && el('button', { onclick: () => suggest('Давно не пив', longAgo()) }, icon('clock'), el('b', {}, 'Давно не пив'), el('span', {}, 'Забутий чай')),
      shown('mania') && toMania),
    pinned(),
    waiting.length && shown('reminder') ? el('button', { className: 'reminder', onclick: () => {
      if (waiting.length === 1) { go(`#/edit/${waiting[0].id}/review`); return; }
      chest.noReview = true;
      chest.type = '';
      paint();
      list.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
    } }, icon('quote'), el('span', {}, el('b', {}, waiting.length === 1 ? 'Додай спогад' : `Чекають на спогад: ${waiting.length}`),
      waiting.length === 1 ? waiting[0].name : 'Запиши враження, поки пам\'ятаєш')) : '',
    list);
  paint();
}

// Усі чаї без грамів одним списком. Кожне число зберігається одразу.
function gramsScreen() {
  const list = teas.filter((tea) => available(tea) && tea.left == null);
  const inputs = [];
  const status = el('p', { className: 'muted', role: 'status' });
  const paint = () => {
    const rest = list.filter((tea) => tea.left == null && !tea.out).length;
    status.textContent = rest ? `Ще без грамів: ${rest}. Зважувати все одразу не обов'язково.` : 'Усе вписано.';
  };
  const store = async (tea, change) => {
    const before = stockOf(tea);
    change();
    const saved = await saveTea(tea);
    if (!saved) Object.assign(tea, before);
    paint();
    return saved;
  };
  // Рядки створює show: адреси фото дійсні лише після нього
  const rows = () => el('ul', { className: 'rows' }, ...list.map((tea, i) => {
    const { input } = gramsField('', null, 'грам');
    inputs.push(input);
    input.setAttribute('aria-label', `${tea.name}: скільки грам`);
    const gone = el('button', { className: 'chip gone-chip', onclick: async () => {
      await store(tea, () => { if (tea.out) Object.assign(tea, { out: false, left: null }); else finishTea(tea); });
      input.value = '';
      gone.setAttribute('aria-pressed', tea.out);
    } }, 'Закінчився');
    gone.setAttribute('aria-pressed', false);
    input.addEventListener('change', async () => {
      const value = readGrams(input);
      if (value === undefined) return;
      await store(tea, () => { setLeft(tea, value); if (value == null) tea.out = false; });
      gone.setAttribute('aria-pressed', tea.out);
    });
    const next = el('button', { className: 'chip next',
      onpointerdown: (e) => e.preventDefault(), // клавіатура лишається відкритою
      onclick: () => { if (inputs[i + 1]) inputs[i + 1].focus(); else input.blur(); } }, i < list.length - 1 ? 'Далі' : 'Готово');
    return look(el('li', { className: 'row weigh' }, picture(tea),
      el('div', { className: 'row-main' }, el('b', {}, tea.name), el('div', { className: 'weigh-line' }, input, gone, next))), tea.type);
  }));
  paint();
  show(el('div', { className: 'form-bar' }, el('span'),
    el('button', { className: 'save', onclick: () => {
      if (inputs.includes(document.activeElement)) document.activeElement.blur();
      back(1, '#/');
    } }, 'Готово')),
  el('h1', { style: 'margin-top: 10px' }, 'Скільки лишилось'), status, rows);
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
    // Не показуємо фільтри, які дали б порожній список
    chips.forEach(({ node, on, change }) => {
      node.setAttribute('aria-pressed', on());
      node.hidden = !on() && !findTeas({ ...filter, ...change }).length;
    });
    results.replaceChildren(found.length
      ? el('div', { className: 'grid' }, ...found.map(teaCard))
      : el('div', { className: 'nothing' },
        el('p', { className: 'muted' }, own.length ? 'Таких чаїв не знайшлося.' : 'Тут з\'являться твої спогади.'),
        own.length ? el('button', { className: 'link', onclick: () => openTeas({}) }, 'Показати всі') : ''));
  };
  const pick = (key, value, ...content) => {
    const on = () => filter[key] === value;
    const node = el('button', { className: 'chip', onclick: () => { filter[key] = on() ? NO_FILTER[key] : value; update(); } }, ...content);
    chips.push({ node, on, change: { [key]: value } });
    return node;
  };
  // Пошук іде серед усіх чаїв: фільтри скидаються, коли починаєш шукати або коли вони все сховали
  const search = (text) => {
    const clear = () => Object.assign(filter, { type: '', effect: '', again: false });
    if (!filter.text.trim() && text.trim()) clear();
    filter.text = text;
    if (text.trim() && !findTeas().length) clear();
    update();
  };

  show(
    el('div', { className: 'page-head' }, el('h1', {}, own.length ? countReviews(own.length) : 'Чайні спогади'), count),
    el('label', { className: 'search' }, icon('search'),
      el('input', { type: 'search', value: filter.text, placeholder: 'Назва або слово зі спогаду',
        'aria-label': 'Пошук', autocomplete: 'off', enterKeyHint: 'search',
        oninput: (e) => search(e.target.value),
        onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } })),
    el('div', { className: 'filters' },
      pick('again', true, 'Спробувати ще'),
      ...allTypes().map((type) =>
        look(pick('type', type, el('span', { className: 'drop' }), type), type)),
      ...EFFECTS.map((name) => pick('effect', name, name))),
    el('div', { className: 'order' },
      el('button', { className: 'sort', onclick: () => { filter.byRating = !filter.byRating; update(); } }, icon('sort'), sortLabel)),
    results);
  update();
  const active = view.querySelector('.filters [aria-pressed=true]');
  if (active) active.parentNode.scrollLeft = active.offsetLeft - 60;
}

// Різні апострофи й великі літери не заважають пошуку
const plain = (text) => text.toLowerCase().replace(/[ʼ’`]/g, "'");

function findTeas(by = filter) {
  const words = plain(by.text).split(/\s+/).filter(Boolean);
  const found = teas.filter(reviewed).filter((tea) => {
    const text = plain([tea.name, tea.type, tea.review, ...tea.past.map((old) => old.review)].join(' '));
    return (!by.type || tea.type === by.type) && (!by.effect || tea.effect === by.effect)
      && (!by.again || tea.again) && words.every((word) => text.includes(word));
  });
  // Чаї без оцінки йдуть у кінець; за однакової оцінки новіші вище
  return by.byRating ? found.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))
    : found.sort((a, b) => (b.tasted || b.created) - (a.tasted || a.created));
}

async function teaScreen(tea) {
  const details = DETAILS.filter(([key]) => tea[key] && key !== 'brewing');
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
  const times = el('button', { className: 'stock-line times', onclick: () => askTimes(tea) },
    el('span', {}, 'Скільки разів пив'), el('b', {}, timesOf(tea) ? String(timesOf(tea)) : 'Вказати'));
  const stock = tea.once
    ? el('div', { className: 'stock' }, el('p', {}, tea.old ? 'Старий спогад, у скрині немає' : 'Разове чаювання, у скрині немає'), times,
      el('div', { className: 'pair' }, el('button', { className: 'secondary', onclick: () => askRefill(tea) }, 'Купив цей чай'),
        el('button', { className: 'secondary', onclick: () => go(`#/timer/${tea.id}`) }, 'Таймер')))
    : el('div', { className: 'stock' },
      el('button', { className: 'stock-line', onclick: () => askLeft(tea) },
        el('span', {}, tea.out ? 'Закінчився' : tea.left != null ? 'Лишилось у скрині' : 'Запас у скрині'),
        el('b', {}, tea.out ? '0 г' : tea.left != null ? grams(tea.left) : 'Вказати грами')),
      tea.left != null && !tea.out && bar,
      times,
      el('p', { className: 'muted' }, lastDrunk(tea)),
      ...(tea.out ? [el('button', { className: 'primary wide', onclick: () => askRefill(tea) }, 'Поповнити запаси')]
        : [el('button', { className: 'primary wide', onclick: () => brew(tea) }, brewLabel(tea)),
          portion(tea) && el('div', { className: 'pair' },
            el('button', { className: 'secondary', onclick: () => askDose(tea) }, 'Інша порція'),
            el('button', { className: 'secondary', onclick: () => brew(tea, false) }, 'Без таймера'))]));

  const score = el('span', { className: 'num' });
  const scoreNote = el('p', { className: 'muted' });
  const paintScore = () => {
    score.textContent = tea.rating == null ? '' : String(tea.rating);
    scoreNote.textContent = tea.rating == null ? 'Торкнись, щоб оцінити' : 'з 10';
  };
  paintScore();
  const state = () => `${reviewed(tea)} ${tea.past.length}`;
  const before = state();
  const verdict = el('div', { className: 'verdict' }, el('div', { className: 'score' }, score, scoreNote),
    rateRow(tea, () => { if (state() !== before) refresh(); else paintScore(); }));

  show(
    el('div', { className: 'over' },
      el('button', { className: 'round', 'aria-label': 'Назад', onclick: () => back(1, '#/teas') }, icon('back')),
      el('span', { className: 'over-name', 'aria-hidden': 'true' }, tea.name),
      el('button', { className: 'text', onclick: () => go(`#/edit/${tea.id}`) }, 'Змінити')),
    () => {
      const hero = look(el('div', { className: 'hero' },
        el('div', { className: 'slides' }, ...(tea.photos.length
          ? tea.photos.map((photo, i) => el('img', { src: photoUrl(photo), alt: `${tea.name}, фото ${i + 1}, відкрити повністю`, role: 'button', tabIndex: 0,
            onclick: () => openPhotos(tea, i), onkeydown: (e) => { if (e.key === 'Enter') openPhotos(tea, i); } }))
          : [sceneArt(tea.type, '', true)])),
        tea.photos.length > 0 && el('span', { className: 'slide-count' }, icon('expand'), tea.photos.length > 1 && `${tea.photos.length} фото`)), tea.type);
      hero.style.viewTransitionName = 'tea';
      return hero;
    },
    look(el('div', { className: 'sheet' }, tea.photos.length > 0 && sceneArt(tea.type, ''),
      tea.type && el('span', { className: 'kind' }, tea.type),
      el('h1', {}, tea.name),
      verdict,
      awaitsReview(tea) && el('button', { className: 'reminder', onclick: () => go(`#/edit/${tea.id}/review`) }, icon('quote'),
        el('span', {}, el('b', {}, 'Додай спогад'), 'Він з\'явиться у вкладці «Чайні спогади»')),
      newImpression(tea) && el('section', { className: 'panel impression' }, el('p', {}, impressionText(tea)), impressionButtons(tea, refresh)),
      stock,
      el('div', { className: 'quick' }, again, !tea.once && gone,
        tea.effect && el('button', { className: 'chip', onclick: () => {
          Object.assign(filter, { text: '', type: '', again: false, effect: tea.effect });
          scrolls['#/teas'] = 0;
          go('#/teas');
        } }, icon('leaf'), tea.effect)),
      reviewed(tea) && el('p', { className: 'review-date' }, tea.tasted ? `Спогад від ${dateText(tea.tasted)}` : 'Спогад без дати'),
      tea.review && el('p', { className: 'review' }, tea.review),
      reviewed(tea) && el('button', { className: 'secondary wide try-again', onclick: () => go(`#/again/${tea.id}`) }, 'Додати новий спогад'),
      !reviewed(tea) && !tea.drunk && el('button', { className: 'secondary wide try-again', onclick: () => go(`#/edit/${tea.id}/review`) }, 'Додати спогад'),
      tea.past.length > 0 && el('section', { className: 'log' }, el('h2', {}, 'Попередні спогади'),
        el('ul', { className: 'rows' }, ...tea.past.map((old, i) => el('li', { className: 'row' },
          el('button', { className: 'log-item', onclick: () => go(`#/again/${tea.id}/${i}`) },
            el('span', { className: 'log-head' }, el('b', {}, old.at ? dateText(old.at) : 'Без дати'),
              old.rating != null && el('b', { className: 'log-value' }, `${old.rating} з 10`)),
            (old.effect || old.review) && el('span', { className: 'log-text' }, [old.effect, old.review].filter(Boolean).join('\n'))))))),
      el('section', { className: 'log' }, el('h2', {}, 'Як заварював'),
        tea.brewing.trim() && el('ul', { className: 'rows' }, ...tipsOf(tea).map((tip, i) => el('li', { className: 'row' },
          el('button', { className: 'log-item tip', onclick: () => askTip(tea, i) }, tip)))),
        el('button', { className: 'link', onclick: () => askTip(tea) }, 'Додати примітку')),
      relatives(tea).length > 0 && el('button', { className: 'secondary wide try-again', onclick: () => go(`#/battle/${tea.family}`) }, `Порівняти з такими ж: ${relatives(tea).length}`),
      details.length > 0 && el('dl', { className: 'facts' }, ...details.map(([key, label]) =>
        el('div', {}, el('dt', {}, key === 'shop' && visited(tea) ? 'Де пив' : label), el('dd', {}, tea[key])))),
      el('section', { className: 'log' }, el('h2', {}, visited(tea) ? 'Витрати' : 'Покупки'),
        tea.buys.length > 0 && el('ul', { className: 'rows' }, ...tea.buys.map((buy, i) => el('li', { className: 'row' },
          el('button', { className: 'log-item', onclick: () => askBuy(tea, i) },
            el('span', { className: 'log-head' }, el('b', {}, dateText(buy.at)), el('b', { className: 'log-value' }, buy.sum ? money(buy.sum) : 'Без ціни')),
            el('span', {}, [buy.grams && grams(buy.grams), buy.shop].filter(Boolean).join(', ')))))),
        el('button', { className: 'link', onclick: () => askBuy(tea) }, visited(tea) ? 'Дописати чаювання' : 'Дописати покупку'))), tea.type));

  const photo = view.querySelector('.slides img');
  if (photo) await Promise.race([photo.decode().catch(() => {}), new Promise((done) => setTimeout(done, 250))]);
}

// old: старий спогад. Дата в ньому необов'язкова, тому сьогоднішню не підставляємо.
async function editScreen(existing, once, toReview, old = false) {
  const visit = once && !old;
  const draftKey = `draft:${existing ? existing.id : old ? 'old' : once ? 'once' : 'new'}`;
  const saved = await getMeta(draftKey);
  // Запаси в чернетці могли застаріти, якщо чай за цей час заварювали
  const tea = saved ? { ...STOCK, ...saved, ...(existing ? stockOf(existing) : { once, old }) } : (existing ? { ...existing, photos: [...existing.photos] } : {
    id: crypto.randomUUID(), created: Date.now(), ...STOCK, once, old, type: '', rating: null, effect: '', again: false, photos: [],
    ...Object.fromEntries(TEXT_FIELDS.map((key) => [key, ''])),
  });
  upgrade(tea);
  if (!saved && !old && !reviewed(tea)) tea.tasted = Date.now(); // дата майбутнього спогаду
  // Перша покупка нового чаю або чаювання в закладі: сума і дата живуть у чернетці, у запис ідуть як buys
  const visitAt = existing && visit ? tea.buys.findIndex((buy) => !buy.grams) : -1;
  const deal = { sum: visitAt >= 0 ? tea.buys[visitAt].sum : null, at: Date.now(), times: 1, ...tea.deal };
  let dirty = Boolean(saved);
  let typeChosen = Boolean(tea.type); // обраний тип назва вже не змінює
  let closed = false;
  let timer;

  // Чернетка переживає випадкове закриття застосунку
  const storeDraft = () => {
    clearTimeout(timer);
    if (!closed && dirty) return setMeta(draftKey, { ...tea, deal }).catch(() => {});
  };
  const changed = () => { dirty = true; clearTimeout(timer); timer = setTimeout(storeDraft, 300); };
  const finish = async (leave) => {
    closed = true;
    hideToast();
    clearTimeout(timer);
    await dropMeta(draftKey);
    leave();
  };

  const cancel = async () => {
    if (dirty && !(await ask('Закрити без збереження? Зміни зникнуть.', 'Закрити', true))) return;
    finish(() => back(1, existing ? `#/tea/${existing.id}` : '#/'));
  };
  // next: 'later' повертає у скриню, 'now' відкриває заварювання, інакше показуємо чай
  const save = async (next) => {
    tea.name = tea.name.trim();
    if (!tea.name) { toast('Напиши назву чаю'); nameInput.focus(); return; }
    if (tea.once && !reviewed(tea)) { toast(old ? 'Додай оцінку або враження' : 'Для разового чаювання додай оцінку або спогад'); return; }
    if (priceField.bad()) { toast('У ціні впиши лише суму цифрами'); priceField.input.focus(); return; }
    if (!tea.once) {
      const amount = readGrams(stockField.input);
      if (amount === undefined) return;
      if (amount !== tea.left) setLeft(tea, amount);
    }
    if (timesInput && !(readTimes(timesInput.input.value) > 0)) { toast('Впиши, скільки разів пив, хоча б 1'); timesInput.input.focus(); return; }
    if (!existing) Object.assign(chest, { type: '', noReview: false });
    if (spentField && Number.isNaN(spentField.value())) { toast('Впиши лише суму цифрами'); spentField.input.focus(); return; }
    if (!reviewed(tea)) tea.tasted = null;
    else tea.tasted = reviewDay.value() || (old || (existing && reviewed(existing)) ? null : Date.now());
    setReviews(tea, reviewsOf(tea));
    if (reviewed(tea) && !(existing && reviewed(existing)) && !(old && !tea.tasted)) {
      const at = tea.tasted || Date.now();
      tea.drunk = Math.max(tea.drunk || 0, at);
      sipFromReview(tea, at);
    }
    // Чаювання з відомою датою вже записане, решта лишається без дат
    if (timesInput) tea.earlier = Math.max(0, readTimes(timesInput.input.value) - tea.sips.length);
    storeDeal();
    delete tea.deal;
    if (!(await saveTea(tea))) return;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    await loadTeas();
    if (next === 'later') {
      await finish(() => back(1, '#/'));
      toast('Чай у скрині');
      return;
    }
    if (next === 'now') {
      await finish(async () => {
        history.replaceState({ n: depth() }, '', `#/tea/${tea.id}`);
        await draw();
        brew(teas.find((other) => other.id === tea.id));
      });
      return;
    }
    await finish(() => (existing ? back(1, `#/tea/${tea.id}`) : switchTo(`#/tea/${tea.id}`)));
    if (old && !existing) toast('Спогад збережено', 'Додати ще', () => go('#/old'));
    else toast('Збережено');
  };
  // Переносить ціну, суму й магазин у покупки
  const storeDeal = () => {
    tea.shop = shopName(tea.shop);
    if (old && !existing) return; // дати покупки ніхто не знає, тож лишаються тільки ціна й магазин у записі
    if (visit) {
      const sum = spentField.value();
      if (visitAt >= 0) setBuys(tea, tea.buys.map((buy, i) => (i === visitAt ? { ...buy, sum, shop: tea.shop } : buy)));
      else if (sum || (!existing && tea.shop)) setBuys(tea, [{ at: tea.tasted || Date.now(), grams: null, sum, shop: tea.shop }, ...tea.buys]);
    } else if (!existing) {
      const paid = priceField.paidFor(tea.left);
      if (tea.left || tea.price || tea.shop) tea.buys = [{ at: buyDay.value() || Date.now(), grams: tea.left || null, sum: paid, shop: tea.shop }];
    } else {
      // Виправлена ціна або магазин стосуються найновішої покупки
      const last = tea.buys.findIndex((buy) => buy.grams);
      if (last < 0) return;
      const { grams: weight, sum, shop } = tea.buys[last];
      tea.buys = tea.buys.map((buy, i) => (i !== last ? buy : { ...buy,
        sum: tea.price === existing.price ? sum : priceField.paidFor(weight),
        shop: tea.shop === existing.shop ? shop : tea.shop }));
    }
  };
  const remove = async () => {
    if (!(await ask(`Видалити «${existing.name}»?${existing.buys.length ? ' Його покупки зникнуть і зі статистики.' : ''} Повернути запис можна буде лише з копії.`, 'Видалити', true))) return;
    await transact('teas', 'readwrite', (s) => s.delete(existing.id));
    await loadTeas();
    await finish(() => back(2, '#/'));
    toast('Видалено');
  };

  const textField = (key, label, placeholder, tag = 'input') => el('label', { className: 'field' },
    el('span', {}, label),
    el(tag, { ...(tag === 'input' && { type: 'text' }), value: tea[key], placeholder, name: `tea-${key}`,
      autocomplete: 'off', oninput: (e) => { tea[key] = e.target.value; changed(); } }));

  const choice = (...options) => choiceRow(tea, changed, ...options);
  const priceField = priceInput(tea.price, (price) => { tea.price = price; changed(); });

  const nameField = textField('name', 'Назва', 'Наприклад: Мі Лан Сян Дан Цун');
  const nameInput = nameField.querySelector('input');

  // Тип: обраний згортається в один рядок, перелік відкривається за дотиком
  const typeBox = el('div');
  const paintType = (open = !tea.type) => {
    if (!open) {
      typeBox.replaceChildren(look(el('button', { type: 'button', className: 'type-now', onclick: () => paintType(true) },
        el('span', { className: 'media' }, vesselArt(tea.type)), el('b', {}, tea.type), el('span', { className: 'link' }, 'Змінити')), tea.type));
      return;
    }
    const mine = ownTypes.find((type) => type.name === tea.type);
    typeBox.replaceChildren(el('div', { className: 'kinds' },
      ...allTypes().map((type) => {
        const node = look(el('button', { type: 'button', onclick: () => {
          tea.type = type;
          typeChosen = true;
          changed();
          paintType(false);
        } }, vesselArt(type), type.replace('Ароматизований', 'Аромати\u00adзований')), type);
        node.setAttribute('aria-pressed', tea.type === type);
        return node;
      }),
      el('button', { type: 'button', className: 'own', onclick: () => editType(null, useType) }, icon('plus'), 'Свій тип')),
    mine ? el('button', { type: 'button', className: 'link', onclick: () => editType(mine, useType) }, `Змінити «${mine.name}»`) : '');
  };
  const useType = (name) => { tea.type = name; typeChosen = Boolean(name); changed(); paintType(); };
  nameInput.addEventListener('input', () => {
    if (typeChosen) return;
    const guess = guessType(nameInput.value);
    if (guess === tea.type) return;
    tea.type = guess;
    paintType();
  });
  paintType();

  const timesInput = old && !existing ? timesField('Скільки разів пив, можна приблизно', deal.times, (e) => { deal.times = e.target.value; changed(); }) : null;
  const reviewDay = dateField(old ? 'Коли пив, якщо пам\'ятаєш' : 'Дата спогаду', tea.tasted, (time) => { tea.tasted = time; changed(); });
  const buyDay = dateField('Дата покупки', deal.at, (time) => { deal.at = time; changed(); });
  const spentField = visit ? sumField('Скільки заплатив, грн', deal.sum, (sum) => { deal.sum = sum; changed(); }) : null;
  const shopField = shopInput(visit ? 'Де пив' : 'Де куплено', visit ? 'Назва чайної' : 'Назва магазину', tea.shop, (name) => { tea.shop = name; changed(); });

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

  const review = [
    el('fieldset', { className: 'field', id: 'review-part' }, el('legend', {}, 'Оцінка з 10'),
      choice('rating', null, RATINGS, '', 'scale')),
    textField('review', 'Враження', 'Аромат, смак, післясмак, стан', 'textarea'), reviewDay.node, ...(timesInput ? [timesInput.node] : [])];
  const photos = el('fieldset', { className: 'field' }, el('legend', {}, 'Фото'), thumbs);
  const mood = [
    el('fieldset', { className: 'field' }, el('legend', {}, 'Стан після чаю'),
      choice('effect', '', EFFECT_OPTIONS, 'chip', 'chips')),
    el('label', { className: 'field switch' }, 'Спробувати ще',
      el('input', { type: 'checkbox', checked: tea.again, onchange: (e) => { tea.again = e.target.checked; changed(); } }))];
  // Нова покупка: спогад не потрібен, доки людина сама його не відкриє
  const purchase = !existing && !once;
  const reviewPart = el('div', {}, ...(purchase ? [...review, ...mood] : []));
  reviewPart.hidden = !reviewed(tea) && !tea.again;
  const plan = !purchase || !reviewPart.hidden ? '' : el('section', { className: 'panel plan' },
    el('h2', {}, 'Коли питимеш?'),
    el('div', { className: 'stack' },
      el('button', { type: 'button', className: 'primary', onclick: () => save('later') }, 'Поп\'ю пізніше'),
      el('button', { type: 'button', className: 'secondary', onclick: () => save('now') }, 'Питиму зараз'),
      el('button', { type: 'button', className: 'link', onclick: () => { reviewPart.hidden = false; plan.remove(); reviewPart.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' }); } }, 'Уже пив, додати спогад')));
  // Для нового чаю видно лише головне, решта відкривається одним дотиком
  const rest = el('div', {},
    ...(purchase || tea.once ? [] : review),
    ...(purchase ? [] : mood),
    ...DETAILS.filter(([key]) => !purchase || !['price', 'shop'].includes(key)).flatMap((field) => (field[0] === 'price' ? (visit && !tea.price ? [] : [priceField.node])
      : field[0] === 'shop' ? [shopField.node, visit && spentField.node] : field[0] === 'brewing' ? [tipsField(tea.brewing, (text) => { tea.brewing = text; changed(); })] : [textField(...field)])));
  const filled = DETAILS.some(([key]) => tea[key] && (once || !['price', 'shop'].includes(key))) || (once && (tea.effect || tea.again));
  rest.hidden = !existing && !filled;
  const more = !rest.hidden ? '' : el('button', { type: 'button', className: 'secondary wide more', onclick: () => { rest.hidden = false; more.remove(); } },
    old ? 'Ще: стан, походження, ціна' : tea.once ? 'Ще: стан, чайна, витрати' : 'Ще: походження, рік, заварювання');

  show(
    el('div', { className: 'form-bar' },
      el('button', { className: 'link', onclick: cancel }, 'Скасувати'),
      el('button', { className: 'save', onclick: () => save() }, 'Зберегти')),
    el('h1', { style: 'margin-top: 10px' }, existing ? 'Змінити запис' : old ? 'Старий спогад' : once ? 'Разове чаювання' : 'Новий чай'),
    once && !existing && el('p', { className: 'muted' }, old ? 'Для чаїв, які пив раніше. У скриню чай не потрапить, а без дати не буде і в календарі.' : 'Спогад збережеться, а у скриню чай не потрапить.'),
    nameField,
    el('fieldset', { className: 'field' }, el('legend', {}, 'Тип'), typeBox),
    !tea.once && stockField.node,
    ...(purchase ? [priceField.node, shopField.node, buyDay.node] : []),
    ...(tea.once ? [...review, photos] : [photos]),
    more,
    rest,
    purchase && reviewPart,
    plan,
    existing ? el('button', { className: 'link danger field wide', onclick: remove }, 'Видалити запис') : '',
  );
  drawThumbs();
  if (toReview) return () => document.getElementById('review-part').scrollIntoView();
}

/* ---------- Примітки «Як заварював» ---------- */

const tipsOf = (tea) => tea.brewing.split('\n').map((tip) => tip.trim()).filter(Boolean);
const TIP_HINT = '6 г на 100 мл, добре';

// Список приміток у формі. Недописаний рядок теж зберігається, навіть без кнопки «Додати».
function tipsField(value, onchange) {
  const tips = tipsOf({ brewing: value });
  const list = el('ul', { className: 'tips' });
  const input = el('input', { type: 'text', name: 'tip', placeholder: TIP_HINT, autocomplete: 'off', enterKeyHint: 'done', 'aria-label': 'Нова примітка',
    oninput: () => store(), onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } } });
  const store = () => onchange([...tips, input.value.trim()].filter(Boolean).join('\n'));
  const paint = () => list.replaceChildren(...tips.map((tip, i) => el('li', {}, el('span', {}, tip),
    el('button', { type: 'button', className: 'close', 'aria-label': `Прибрати примітку: ${tip}`, onclick: () => { tips.splice(i, 1); paint(); store(); } }, icon('close')))));
  const add = () => {
    if (!input.value.trim()) { input.focus(); return; }
    tips.push(input.value.trim());
    input.value = '';
    paint();
    store();
    input.focus();
  };
  paint();
  return el('fieldset', { className: 'field' }, el('legend', {}, 'Як заварював'), list,
    el('div', { className: 'tip-add' }, input, el('button', { type: 'button', className: 'chip', onclick: add }, 'Додати')));
}

// Одна примітка: нова (index null) або виправлення наявної
function askTip(tea, index = null, done = refresh) {
  const tips = tipsOf(tea);
  const input = el('input', { type: 'text', name: 'tip', value: index == null ? '' : tips[index], placeholder: TIP_HINT, autocomplete: 'off', enterKeyHint: 'done',
    'aria-label': 'Примітка', onkeydown: (e) => { if (e.key === 'Enter') save(); } });
  const store = async (list) => {
    const before = tea.brewing;
    tea.brewing = list.join('\n');
    if (!(await saveTea(tea))) { tea.brewing = before; return; }
    closePopup();
    done();
  };
  const others = tips.filter((_, i) => i !== index);
  const save = () => {
    const text = input.value.trim();
    if (!text) { toast('Напиши примітку'); input.focus(); return; }
    store(index == null ? [...tips, text] : tips.map((tip, i) => (i === index ? text : tip)));
  };
  openPopup('', popupHead('Як заварював'),
    el('p', { className: 'muted' }, 'Скільки грам і води, скільки тримав пролив, що вийшло.'),
    el('div', { className: 'field' }, input),
    el('div', { className: 'stack' }, el('button', { className: 'primary', onclick: save }, 'Зберегти'),
      index != null && el('button', { className: 'link danger', onclick: () => store(others) }, 'Видалити')));
  input.focus();
}

/* ---------- Повторний спогад ---------- */

// old: попередній спогад, який виправляємо; null, якщо чай спробували ще раз
async function againScreen(tea, old) {
  const draftKey = `draft:again:${tea.id}${old ? `:${tea.past.indexOf(old)}` : ''}`;
  const saved = await getMeta(draftKey);
  const entry = saved || (old ? { ...old } : { at: Date.now(), rating: null, effect: '', review: '', again: false, brewing: tea.brewing });
  let dirty = Boolean(saved);
  const changed = () => { dirty = true; setMeta(draftKey, entry).catch(() => {}); };
  const day = dateField('Дата спогаду', entry.at, (time) => { entry.at = time; changed(); });
  const leave = async () => { hideToast(); await dropMeta(draftKey); back(1, `#/tea/${tea.id}`); };
  const store = async (list, more = {}) => {
    const before = { ...tea };
    setReviews(tea, list);
    Object.assign(tea, more);
    if (more.drunk) sipFromReview(tea, list[0].at);
    if (!(await saveTea(tea))) { Object.assign(tea, before); return; }
    await dropMeta(`draft:${tea.id}`); // чернетка форми має ще старий спогад
    await leave();
    toast(old || !list.length ? 'Збережено' : 'Новий спогад збережено, попередній в історії');
  };
  const others = reviewsOf(tea).filter((item) => !old || item !== old);
  const last = reviewsOf(tea).find((item) => item.rating != null);
  const save = () => {
    const { rating, effect, review } = entry;
    if (rating == null && !review.trim() && !effect) { toast('Додай оцінку або враження'); return; }
    if (!old && rating == null && last) { toast('Обери оцінку'); return; }
    const at = day.value();
    if (!old && !at) { toast('Обери дату'); return; }
    store([{ at, rating, effect, review: review.trim() }, ...others],
      old ? {} : { again: entry.again, brewing: entry.brewing ?? tea.brewing, drunk: Math.max(tea.drunk || 0, at) });
  };
  show(
    el('div', { className: 'form-bar' },
      el('button', { className: 'link', onclick: async () => {
        if (!dirty || await ask('Закрити без збереження? Зміни зникнуть.', 'Закрити', true)) leave();
      } }, 'Скасувати'),
      el('button', { className: 'save', onclick: save }, 'Зберегти')),
    el('h1', { style: 'margin-top: 10px' }, old ? 'Попередній спогад' : 'Новий спогад'),
    el('p', { className: 'muted' }, tea.name),
    el('fieldset', { className: 'field' }, el('legend', {}, 'Оцінка з 10'), choiceRow(entry, changed, 'rating', null, RATINGS, '', 'scale'),
      !old && last && el('p', { className: 'muted form-note' }, `Минулого разу: ${last.rating}`)),
    el('label', { className: 'field' }, el('span', {}, 'Враження'),
      el('textarea', { value: entry.review, name: 'again-review', placeholder: old ? 'Аромат, смак, післясмак, стан' : 'Що змінилося цього разу', oninput: (e) => { entry.review = e.target.value; changed(); } })),
    el('fieldset', { className: 'field' }, el('legend', {}, 'Стан після чаю'), choiceRow(entry, changed, 'effect', '', EFFECT_OPTIONS, 'chip', 'chips')),
    !old && tipsField(entry.brewing ?? tea.brewing, (text) => { entry.brewing = text; changed(); }),
    !old && el('label', { className: 'field switch' }, 'Спробувати ще',
      el('input', { type: 'checkbox', checked: entry.again, onchange: (e) => { entry.again = e.target.checked; changed(); } })),
    day.node,
    old && el('button', { className: 'link danger field wide', onclick: async () => {
      if (await ask('Видалити цей спогад?', 'Видалити', true)) store(others);
    } }, 'Видалити спогад'));
}

/* ---------- Витрати й магазини ---------- */

const PERIODS = [['month', 'Місяць', 1], ['half', 'Півроку', 6], ['year', 'Рік', 12], ['all', 'Весь час', 0]];
const SHOP_SORTS = [
  ['rating', 'Оцінка', (shop) => (shop.rating == null ? null : shop.rating.toLocaleString('uk-UA', { maximumFractionDigits: 1 }))],
  ['visits', 'Як часто', (shop) => (shop.visits ? plural(shop.visits, 'раз', 'рази', 'разів') : null)],
  ['spent', 'Витрати', (shop) => (shop.spent ? money(shop.spent) : null)],
  ['price', 'Ціна', (shop) => (shop.price ? money(shop.price) : null)],
];
const stats = { period: 'month', offset: 0, sort: 'rating' }; // offset: на скільки місяців назад

const monthStart = (ago) => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth() - ago, 1).getTime(); };
const monthsAgo = (time) => { const now = new Date(); const d = new Date(time); return (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth(); };
const monthName = (ago) => new Date(monthStart(ago)).toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' }).replace(/\s*р\.$/, '').replace(/^./, (c) => c.toUpperCase());
const allBuys = () => teas.flatMap((tea) => tea.buys.map((buy) => ({ ...buy, tea }))).sort(byDate);
const spent = (buys) => cents(buys.reduce((sum, buy) => sum + (buy.sum || 0), 0));
function per10(buys) {
  const known = buys.filter((buy) => buy.sum && buy.grams);
  return known.length ? spent(known) / known.reduce((sum, buy) => sum + buy.grams, 0) * 10 : null;
}

// Магазини за покупками. За весь час рахуємо й чаї, де магазин записаний без покупки.
function shopStats(buys, everything) {
  const shops = new Map();
  const add = (name, tea, buy) => {
    if (!name) return;
    const key = plain(name.trim());
    if (!shops.has(key)) shops.set(key, { name: name.trim(), teas: new Set(), buys: [] });
    shops.get(key).teas.add(tea);
    if (buy) shops.get(key).buys.push(buy);
  };
  buys.forEach((buy) => add(buy.shop, buy.tea, buy));
  if (everything) teas.forEach((tea) => add(tea.shop, tea));
  return [...shops.values()].map((shop) => {
    const rated = [...shop.teas].filter((tea) => tea.rating != null);
    return { ...shop, rated: rated.length, rating: rated.length ? rated.reduce((sum, tea) => sum + tea.rating, 0) / rated.length : null,
      visits: new Set(shop.buys.map((buy) => dayValue(buy.at))).size, spent: spent(shop.buys), price: per10(shop.buys) };
  });
}

function shopTeas(shop) {
  openPopup('tall', popupHead(shop.name),
    el('div', { className: 'choose' }, ...[...shop.teas].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1)).map((tea) =>
      el('button', { onclick: () => { closePopup(); go(`#/tea/${tea.id}`); } }, el('b', {}, tea.name),
        el('span', {}, tea.rating != null ? `Оцінка ${tea.rating} з 10` : 'Без оцінки')))));
}

function pillRow(options, current, pick) {
  return el('div', { className: 'chips pills' }, ...options.map(([value, label]) => {
    const node = el('button', { className: 'chip', onclick: () => pick(value) }, label);
    node.setAttribute('aria-pressed', current === value);
    return node;
  }));
}

/* ---------- Чайна манія ---------- */

const allSips = () => teas.flatMap((tea) => tea.sips.map((sip) => ({ ...sip, tea }))).sort(byDate);
const mania = { offset: 0, period: 'all', year: 0 }; // місяць календаря, період для типів, скільки років назад
const short = (value) => value.toLocaleString('uk-UA', { maximumFractionDigits: 1 });
const countDays = (n) => plural(n, 'день', 'дні', 'днів');
const nextDay = (key, step) => { const [y, m, d] = key.split('-').map(Number); return dayValue(new Date(y, m - 1, d + step, 12)); };

function sipDays() {
  const days = new Map();
  allSips().forEach((sip) => { const key = dayValue(sip.at); days.set(key, (days.get(key) || 0) + 1); });
  return days;
}
// Дні поспіль. Сьогодні ще може бути попереду, тому поточна серія рахується і від учора.
function streaks(days) {
  const length = (key) => { let n = 0; for (let day = key; days.has(day); day = nextDay(day, -1)) n++; return n; };
  const today = dayValue(Date.now());
  return { now: length(days.has(today) ? today : nextDay(today, -1)),
    best: Math.max(0, ...[...days.keys()].filter((day) => !days.has(nextDay(day, 1))).map(length)) };
}

// Рік клітинками: стовпчик це тиждень, насиченіша клітинка означає більше чаювань
function yearArt(days) {
  const today = dayValue(Date.now());
  const sunday = nextDay(today, (7 - new Date().getDay()) % 7);
  let cells = '';
  for (let i = 0; i < 371; i++) {
    const key = nextDay(sunday, i - 370);
    if (key <= today) cells += `<rect class="l${Math.min(3, days.get(key) || 0)}" x="${Math.floor(i / 7) * 7}" y="${i % 7 * 7}" width="6" height="6" rx="1.500"/>`;
  }
  return svg(cells, '0 0 370 48', { class: 'year' });
}

// Частка кожного типу. Кольори сталі: це колір настою.
// undated: разом із чаюваннями без дати, для «Весь час»
function typeShares(sips, undated) {
  const count = new Map();
  const add = (type, times) => { if (times) count.set(type, (count.get(type) || 0) + times); };
  sips.forEach(({ tea }) => add(tea.type, 1));
  if (undated) teas.forEach((tea) => add(tea.type, tea.earlier));
  const total = [...count.values()].reduce((sum, times) => sum + times, 0);
  return [...count].sort((a, b) => b[1] - a[1]).map(([type, times]) => ({ type, times, share: times / total * 100 }));
}
const undatedSips = () => teas.reduce((sum, tea) => sum + tea.earlier, 0);
const lastSip = (tea) => (tea.sips.length ? tea.sips[0].at : 0);
const mostDrunk = () => teas.filter(timesOf).sort((a, b) => timesOf(b) - timesOf(a) || lastSip(b) - lastSip(a))[0];
function wheel(shares) {
  let from = 0;
  const arcs = shares.map(({ type, share }) => {
    const gap = shares.length > 1 ? Math.min(1.2, share / 3) : 0;
    const arc = `<circle cx="50" cy="50" r="38" pathLength="100" stroke="${(LOOK[type] || LOOK[''])[0]}" stroke-dasharray="${share - gap} ${100 - share + gap}" stroke-dashoffset="${-from}"/>`;
    from += share;
    return arc;
  }).join('');
  return svg(`<circle class="rim" cx="50" cy="50" r="38" pathLength="100"/><g transform="rotate(-90 50 50)">${arcs}</g>`, '0 0 100 100', { class: 'wheel' });
}

// Порція: середня з записаних заварювань, інакше звична
function usualDose(tea) {
  const weighed = tea.sips.filter((sip) => sip.grams);
  return weighed.length ? weighed.reduce((sum, sip) => sum + sip.grams, 0) / weighed.length : tea.dose;
}
const cupPrices = () => teas.map((tea) => ({ tea, dose: usualDose(tea), price: pricePer10(tea.price) }))
  .filter(({ dose, price }) => dose && price).map((cup) => ({ ...cup, sum: cents(cup.price * cup.dose / 10) })).sort((a, b) => b.sum - a.sum);

// На скільки днів вистачить скрині. Темп рахуємо за останні 30 днів і лише коли є хоча б тиждень записів.
function supply() {
  const stock = teas.filter((tea) => available(tea) && tea.left);
  const total = stock.reduce((sum, tea) => sum + tea.left, 0);
  const weighed = allSips().filter((sip) => sip.grams);
  const history = weighed.length ? daysAgo(weighed[weighed.length - 1].at) + 1 : 0;
  const window = Math.min(30, history);
  const used = weighed.filter((sip) => daysAgo(sip.at) < window).reduce((sum, sip) => sum + sip.grams, 0);
  return { stock: stock.sort((a, b) => b.left - a.left), total, days: history >= 7 && used ? Math.round(total / (used / window)) : null };
}
const forgotten = () => longAgo().filter((tea) => tea.drunk && daysAgo(tea.drunk) > 30);
const pricedRatings = () => teas.map((tea) => ({ tea, price: pricePer10(tea.price), rating: tea.rating }))
  .filter(({ price, rating }) => price && rating != null).sort((a, b) => a.price - b.price);
const meanRating = (list) => list.reduce((sum, item) => sum + item.rating, 0) / list.length;
// Дешевша й дорожча половини; з меншою кількістю чаїв порівняння нічого не каже
function priceVerdict(list) {
  if (list.length < 6) return null;
  const half = Math.floor(list.length / 2);
  const [cheap, dear] = [meanRating(list.slice(0, half)), meanRating(list.slice(-half))];
  return { cheap, dear, text: Math.abs(dear - cheap) < 0.5 ? 'Ціна майже не впливає' : dear > cheap ? 'Дорожчі смакують більше' : 'Дешевші смакують більше' };
}
const tasteChanges = () => teas.map((tea) => ({ tea, ratings: reviewsOf(tea).filter((item) => item.rating != null).reverse() }))
  .filter(({ ratings }) => ratings.length > 1);

const teaRows = (list) => el('ul', { className: 'rows' }, ...list.map(({ tea, value, note, art }) => el('li', { className: 'row' },
  el('button', { className: 'log-item', onclick: () => go(`#/tea/${tea.id}`) },
    el('span', { className: 'log-head' }, el('b', {}, tea.name), el('b', { className: 'log-value' }, value)), note && el('span', {}, note), art))));

const MANIA = {
  calendar: { draw() {
    const days = sipDays();
    const { now, best } = streaks(days);
    const first = new Date(monthStart(mania.offset));
    const size = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const oldest = days.size ? monthsAgo(Math.min(...allSips().map((sip) => sip.at))) : 0;
    const change = (step) => { mania.offset += step; refresh(); };
    const cells = Array.from({ length: size }, (_, i) => {
      const key = dayValue(new Date(first.getFullYear(), first.getMonth(), i + 1, 12));
      const times = days.get(key) || 0;
      return el('button', { className: `day l${Math.min(3, times)}`, disabled: !times, 'aria-label': `${i + 1}: ${countSips(times)}`, onclick: () => {
        openPopup('', popupHead(dateText(new Date(`${key}T12:00`))), el('div', { className: 'choose short' }, ...allSips().filter((sip) => dayValue(sip.at) === key).reverse().map((sip) =>
          el('button', { onclick: () => { closePopup(); go(`#/tea/${sip.tea.id}`); } }, el('b', {}, sip.tea.name),
            el('span', {}, [!sip.day && new Date(sip.at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }), sip.grams && grams(sip.grams)].filter(Boolean).join(', ') || 'Спогад')))));
      } }, String(i + 1));
    });
    cells[0].style.gridColumnStart = (first.getDay() + 6) % 7 + 1;
    return [
      el('section', { className: 'panel' }, yearArt(days), el('p', { className: 'muted form-note' }, 'Останні 12 місяців. Що насиченіша клітинка, то більше чаювань за день.')),
      el('dl', { className: 'facts' }, el('div', {}, el('dt', {}, 'Серія зараз'), el('dd', {}, countDays(now))), el('div', {}, el('dt', {}, 'Найдовша серія'), el('dd', {}, countDays(best)))),
      el('div', { className: 'month-nav' },
        el('button', { className: 'round', 'aria-label': 'Попередній місяць', disabled: mania.offset >= oldest, onclick: () => change(1) }, icon('prev')),
        el('b', {}, monthName(mania.offset)),
        el('button', { className: 'round', 'aria-label': 'Наступний місяць', disabled: !mania.offset, onclick: () => change(-1) }, icon('next'))),
      el('div', { className: 'month' }, ...['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map((name) => el('span', {}, name)), ...cells)];
  } },
  types: { draw() {
    const months = PERIODS.find(([key]) => key === mania.period)[2];
    const sips = allSips().filter((sip) => !months || sip.at >= monthStart(months - 1));
    const shares = typeShares(sips, !months);
    const total = shares.reduce((sum, { times }) => sum + times, 0);
    return [pillRow(PERIODS, mania.period, (period) => { mania.period = period; refresh(); }),
      ...(total ? [el('div', { className: 'wheel-box' }, wheel(shares), el('p', {}, el('b', { className: 'num' }, String(total)), plural(total, 'чаювання', 'чаювання', 'чаювань').replace(/^\d+ /, ''))),
        el('ul', { className: 'rows' }, ...shares.map(({ type, times, share }) => el('li', { className: 'row' }, look(el('span', { className: 'drop' }), type),
          el('span', { className: 'grow' }, type || 'Без типу'), el('b', {}, `${share < 1 ? 'менше 1' : Math.round(share)}%`), el('span', { className: 'muted' }, String(times)))))]
        : [el('p', { className: 'muted lead' }, 'За цей час чаювань немає. Натискай «Заварити», коли п\'єш чай, і тут складеться колесо.')])];
  } },
  cup: { draw: () => { const cups = cupPrices(); return [
    el('p', { className: 'muted lead' }, cups.length ? 'Скільки коштує чай на одне заварювання: ціна помножена на твою порцію.' : 'Потрібні ціна чаю і хоча б одне зважене заварювання. Тоді тут буде видно, скільки коштує одна чашка.'),
    cups.length > 0 && teaRows(cups.map(({ tea, dose, sum }) => ({ tea, value: money(sum), note: `${grams(dose)}, ${tea.price}` })))]; } },
  stock: { draw: () => { const { stock, total, days } = supply(); return [
    el('section', { className: 'panel total' }, el('p', { className: 'num' }, grams(total)),
      el('p', { className: 'muted' }, !stock.length ? 'Впиши, скільки грам кожного чаю маєш, і тут буде видно весь запас.'
        : days ? `Приблизно на ${countDays(days)}, якщо питимеш, як останнім часом.` : 'На скільки цього вистачить, скажу після тижня зважених заварювань.')),
    stock.length > 0 && teaRows(stock.map((tea) => { const dose = usualDose(tea); return { tea, value: grams(tea.left), note: dose ? `приблизно ${plural(Math.max(1, Math.floor(tea.left / dose)), 'заварювання', 'заварювання', 'заварювань')}` : '' }; }))]; } },
  forgotten: { draw: () => { const list = forgotten(); const unknown = longAgo().filter((tea) => !tea.drunk).length; return [
    el('p', { className: 'muted lead' }, `${list.length ? 'Є у скрині, але ти не пив їх понад місяць.' : 'Немає чаїв, яких ти не пив понад місяць.'}${unknown ? ` Ще ${countTeas(unknown)} без позначки, коли ти пив востаннє.` : ''}`),
    list.length > 0 && teaRows(list.map((tea) => ({ tea, value: countDays(daysAgo(tea.drunk)), note: tea.left != null ? `лишилось ${grams(tea.left)}` : '' })))]; } },
  price: { draw: () => {
    const list = pricedRatings();
    const verdict = priceVerdict(list);
    const top = Math.max(1, ...list.map((item) => item.price));
    const dots = list.map(({ price, rating }) => `<circle cx="${26 + price / top * 280}" cy="${166 - rating * 15}" r="5"/>`).join('');
    const chart = () => svg(`<path d="M20 166H312M20 91H312M20 16H312"/><text x="0" y="170">0</text><text x="0" y="95">5</text><text x="0" y="20">10</text>
      <text x="20" y="184">0</text><text x="312" y="184" text-anchor="end">${Math.round(top)} грн за 10 г</text>${dots}`, '0 0 320 190', { class: 'dots', role: 'img', 'aria-label': 'Оцінка кожного чаю залежно від ціни. Ті самі дані у списку нижче.' });
    return [verdict ? el('section', { className: 'panel' }, el('h2', {}, verdict.text), el('p', { className: 'muted' }, `Дешевша половина: у середньому ${short(verdict.cheap)}, дорожча: ${short(verdict.dear)}.`))
      : el('p', { className: 'muted lead' }, `Для порівняння треба щонайменше 6 чаїв з оцінкою і ціною. Зараз таких ${list.length}.`),
    list.length > 1 && chart(),
    list.length > 0 && teaRows([...list].reverse().map(({ tea, price, rating }) => ({ tea, value: `${rating} з 10`, note: `${money(price)} за 10\u00a0г` })))];
  } },
  taste: { draw: () => { const list = tasteChanges(); return [
    el('p', { className: 'muted lead' }, list.length ? 'Як змінювалася оцінка від спогаду до спогаду.' : 'Коли оціниш той самий чай удруге, тут буде видно, чи змінився смак. Натисни «Додати новий спогад» на екрані чаю.'),
    list.length > 0 && teaRows(list.map(({ tea, ratings }) => {
      const step = ratings[ratings.length - 1].rating - ratings[0].rating;
      const points = ratings.map((item, i) => `${6 + i * 288 / (ratings.length - 1)},${46 - item.rating * 4}`);
      return { tea, value: ratings.length <= 5 ? ratings.map((item) => item.rating).join(', ') : `${ratings[0].rating} … ${tea.rating ?? ratings[ratings.length - 1].rating}`,
        note: step ? `${step > 0 ? 'вище' : 'нижче'} на ${Math.abs(step)}, спогадів: ${ratings.length}` : `без змін, спогадів: ${ratings.length}`,
        art: svg(`<polyline points="${points.join(' ')}"/>${points.map((point) => `<circle cx="${point.split(',')[0]}" cy="${point.split(',')[1]}" r="4"/>`).join('')}`, '0 0 300 52', { class: 'line' }) };
    }))]; } },
  year: { draw: () => yearBlocks() },
};

const METRICS = [['calendar', 'Чайний календар'], ['habits', 'Чаювання'], ['types', 'Колесо типів'], ['cup', 'Ціна чашки'], ['stock', 'Скриня на вагу'],
  ['forgotten', 'Забуті чаї'], ['price', 'Оцінка й ціна'], ['taste', 'Зміна смаку'], ['stats', 'Витрати'], ['battle', 'Битва магазинів'], ['year', 'Підсумок року']];
const metricTitle = (key) => METRICS.find(([other]) => other === key)[1];
const metricHash = (key) => (['habits', 'stats', 'battle'].includes(key) ? `#/${key}` : `#/mania/${key}`);
const metricBlocks = (key) => ({ habits: habitsBlocks, stats: statsBlocks, battle: battleBlocks }[key] || MANIA[key].draw)();

// Плитка: одне головне число. Без даних каже, чого бракує.
function metricTile(key, onclick = () => go(metricHash(key)), draw) {
  const tile = (value, note, wide) => draw ? draw(value, note) : el('button', { className: `tile${value ? '' : ' bare'}${wide ? ' full' : ''}`, onclick },
    el('span', {}, metricTitle(key)), value ? el('b', {}, value) : null, el('small', {}, note));
  const sips = allSips();
  if (key === 'calendar') {
    const days = sipDays();
    const { now, best } = streaks(days);
    if (draw) return draw(sips.length ? countSips(sips.length) : '', `найдовша серія: ${countDays(best)}`);
    return el('button', { className: 'panel year-card full', onclick }, el('span', { className: 'log-head' }, el('b', {}, metricTitle(key)), el('b', { className: 'log-value' }, countSips(sips.length))),
      yearArt(days), el('span', { className: 'muted' }, sips.length ? `Серія зараз: ${countDays(now)}, найдовша: ${countDays(best)}` : 'Натискай «Заварити», і дні почнуть зафарбовуватися'));
  }
  if (key === 'habits') {
    const tea = mostDrunk();
    return tile(tea && tea.name, tea ? `найчастіше, ${plural(timesOf(tea), 'раз', 'рази', 'разів')}` : 'Рейтинг чаїв, ранок і вечір');
  }
  if (key === 'types') {
    const [top] = typeShares(sips, true);
    return tile(top && (top.type || 'Без типу'), top ? `${Math.round(top.share)}% чаювань` : 'Які типи п\'єш найбільше');
  }
  if (key === 'cup') {
    const cups = cupPrices();
    return tile(cups.length && money(Math.round(cups.reduce((sum, cup) => sum + cup.sum, 0) / cups.length)), cups.length ? 'у середньому за заварювання' : 'Потрібні ціна і порція');
  }
  if (key === 'stock') {
    const { total, days } = supply();
    return tile(total && grams(total), !total ? 'Впиши, скільки грам маєш' : days ? `приблизно на ${countDays(days)}` : 'увесь запас');
  }
  if (key === 'forgotten') { const lost = forgotten().length; return tile(lost && countTeas(lost), lost ? 'не пив понад місяць' : 'Поки таких немає'); }
  if (key === 'price') {
    const verdict = priceVerdict(pricedRatings());
    return tile(verdict && `${short(verdict.dear)} проти ${short(verdict.cheap)}`, verdict ? 'дорожчі проти дешевших' : 'Потрібно 6 чаїв з оцінкою і ціною');
  }
  if (key === 'taste') { const changes = tasteChanges().length; return tile(changes && countTeas(changes), changes ? 'з кількома оцінками' : 'Оціни той самий чай удруге'); }
  if (key === 'stats') {
    const month = spent(allBuys().filter((buy) => buy.at >= monthStart(0)));
    return tile(month && money(month), month ? 'цього місяця' : 'Покупки й магазини');
  }
  if (key === 'battle') {
    const groups = families().length;
    const waiting = twins().length;
    return tile(groups && `Порівнянь: ${groups}`, waiting ? `Однакові назви: ${waiting}` : groups ? 'магазини й роки' : 'Той самий чай з різних магазинів');
  }
  const { count, tea } = yearSummary(new Date().getFullYear());
  return tile(tea && tea.name, tea ? `чай року, усього ${countSips(count)}` : 'Картка, яку можна показати друзям');
}

// Окрема метрика на весь екран
function metricScreen(key) {
  const pin = el('button', { className: 'chip pin', onclick: async () => {
    if (!(await saveHome({ pins: toggled(home.pins, key) }))) return;
    paintPin();
    toast(home.pins.includes(key) ? 'Метрика тепер на головному екрані' : 'Прибрано з головного екрана');
  } });
  const paintPin = () => {
    const on = home.pins.includes(key);
    pin.setAttribute('aria-pressed', on);
    pin.textContent = on ? 'На головному екрані' : 'На головний екран';
  };
  paintPin();
  show(...metricTop(key, el('div', { className: 'metric-bar' }, el('button', { className: 'link top-link', onclick: () => back(1, '#/mania') }, icon('back'), 'Назад'), pin)), ...metricBlocks(key));
}

// «Чайна манія»: живі графіки на краєвиді або список. Вигляд пам'ятається на цьому телефоні.
const maniaView = {
  get charts() { try { return localStorage.getItem('teatoria-maniia') !== 'spysok'; } catch { return true; } },
  set charts(value) { try { localStorage.setItem('teatoria-maniia', value ? 'hrafiky' : 'spysok'); } catch { /* без пам'яті */ } },
};
const GLYPHS = {
  calendar: 'M5 6.500h14v13H5zM5 10.500h14M9 4v4M15 4v4M9 14h.01M12 14h.01M15 14h.01', habits: ICONS.cup, types: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 4v8l6.500 4.500M12 12L5 15.500',
  cup: 'M4 9h12c0 5-2 8-4 9H8c-2-1-4-4-4-9zM18.500 5v6M20.500 6.300c-1-1-4-.8-4 .6 0 1.600 4 .7 4 2.400 0 1.400-3 1.700-4.200.5', stock: 'M7 9h10l1 3v6.500a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 6 18.500V12zM8 9V6.500h8V9M9.500 14.500h5',
  forgotten: ICONS.clock, price: 'M5 4v15.500h15M9 15h.01M12 12.500h.01M14 9h.01M17.500 7.500h.01M16.500 12h.01', taste: 'M4 16l5-5 3.500 3L20 6.500M15.500 6.500H20V11', stats: ICONS.bag, battle: 'M12 4v16M7 20h10M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z', year: 'M12 4l2.300 5 5.200.6-3.900 3.600 1.100 5.300L12 15.800l-4.700 2.700 1.100-5.300-3.900-3.600 5.200-.6z',
};
const METRIC_SCENES = { calendar: 'heicha', habits: 'chervonyi', types: 'ulun-svitlyi', taste: 'haba', year: 'ulun-temnyi', stock: 'zelenyi', forgotten: 'shu', cup: 'zhovtyi', price: 'shen', stats: 'aromat', battle: 'ulun-serednii' };
const METRIC_GROUPS = [['Як я п\'ю', ['calendar', 'habits', 'types', 'taste', 'year']], ['Моя скриня', ['stock', 'forgotten']], ['Гроші й магазини', ['cup', 'stats', 'price', 'battle']]];
// Що зробити, щоб метрика ожила
const METRIC_NEEDS = { calendar: 'Завари будь-який чай', habits: 'Завари будь-який чай', types: 'Завари будь-який чай', year: 'Завари будь-який чай', taste: 'Додай другий спогад про чай', stock: 'Впиши, скільки грам маєш', forgotten: 'Поки таких немає',
  cup: 'Впиши ціну й порцію чаю', stats: 'Запиши першу покупку', price: 'Оціни 6 чаїв і впиши ціни', battle: 'Додай чай з іншого магазину' };
const glyph = (key) => svg(`<path d="${GLYPHS[key]}"/>`, '0 0 24 24', { class: 'icon' });
const brewColor = (type) => (LOOK[type] || LOOK[''])[0];
const mainMetric = () => (METRICS.some(([key]) => key === home.main) ? home.main : 'calendar');

let maniaTop = 0; // куди повернутися в огляді після перегляду метрики

// Краєвид за заголовком. Верх трохи темніший, щоб білі написи читалися.
function maniaScene(slug, still) {
  const sky = SKY[slug].match(/\w\w/g).map((part, i) => Math.round(parseInt(part, 16) * 0.66 + [8, 24, 22][i] * 0.34).toString(16).padStart(2, '0'));
  document.querySelector('meta[name=theme-color]').content = `#${sky.join('')}`;
  return el('div', { className: still ? 'mania-scene still' : 'mania-scene' }, el('span', { className: 'scene living' }, sceneImage(slug), el('i', { className: 'mist' }), el('i', { className: 'mist far' })));
}

const CHART = '0 0 116 40';
const chartSvg = (markup, name = 'spark') => svg(markup, CHART, { class: name, preserveAspectRatio: 'xMinYMid meet' });
function chartBars(values, colors) {
  const top = Math.max(...values, 1);
  const step = Math.min(24, 118 / values.length);
  return chartSvg(values.map((value, i) => { const size = Math.max(3, value / top * 38); return `<rect x="${i * step}" y="${40 - size}" width="${step - 5}" height="${size}" rx="3"${colors ? ` style="fill:${colors[i]}"` : ''}/>`; }).join(''));
}
const chartDots = (points) => chartSvg(points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.500"/>`).join(''));
const chartRows = (values) => chartSvg(values.map((value, i) => `<rect${i ? ' class="dim"' : ''} x="0" y="${6 + i * 17}" width="${Math.max(6, value * 11.200)}" height="11" rx="4"/>`).join(''));
function chartLine(ratings) {
  const points = ratings.map((rating, i) => [5 + i * 106 / (ratings.length - 1), 37 - rating * 3.300]);
  return chartSvg(`<polyline points="${points.map((point) => point.join(' ')).join(' ')}"/>${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join('')}`, 'spark line-chart');
}
const vesselChart = (type) => el('img', { className: 'spark vessel-chart', src: `p-${SCENES[type] || 'svii'}.webp`, alt: '' });

// Маленький графік зі справжніх записів
const SPARKS = {
  calendar: () => yearArt(sipDays()),
  habits: () => { const list = teas.filter(timesOf).sort((a, b) => timesOf(b) - timesOf(a)).slice(0, 5); return chartBars(list.map(timesOf), list.map((tea) => brewColor(tea.type))); },
  types: () => { const node = wheel(typeShares(allSips(), true)); node.classList.add('spark', 'ring'); return node; },
  taste: () => chartLine(tasteChanges()[0].ratings.map((item) => item.rating)),
  year: () => vesselChart(yearSummary(new Date().getFullYear()).tea.type),
  stock: () => {
    const byType = new Map();
    supply().stock.forEach((tea) => byType.set(tea.type, (byType.get(tea.type) || 0) + tea.left));
    const parts = [...byType].sort((a, b) => b[1] - a[1]);
    const total = parts.reduce((sum, [, left]) => sum + left, 0);
    let x = 0;
    return chartSvg(parts.map(([type, left]) => { const size = left / total * 116; const part = `<rect x="${x}" y="22" width="${Math.max(1.500, size - 2)}" height="16" rx="3" style="fill:${brewColor(type)}"/>`; x += size; return part; }).join(''));
  },
  forgotten: () => chartSvg(forgotten().slice(0, 5).map((tea, i) => `<circle cx="${9 + i * 23}" cy="28" r="9" style="fill:${brewColor(tea.type)}"/>`).join('')),
  cup: () => chartBars(cupPrices().slice(0, 7).map((cup) => cup.sum).reverse()),
  stats: () => chartBars([5, 4, 3, 2, 1, 0].map((ago) => spent(allBuys().filter((buy) => buy.at >= monthStart(ago) && (!ago || buy.at < monthStart(ago - 1)))))),
  price: () => { const list = pricedRatings(); const top = Math.max(1, ...list.map((item) => item.price)); return chartDots(list.map(({ price, rating }) => [6 + price / top * 104, 36 - rating * 3.200])); },
  battle: () => chartRows([...families()[0].list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 2).map((tea) => tea.rating ?? 0)),
};
// Бліда заготовка, доки записів замало
const GHOSTS = {
  calendar: () => yearArt(new Map()), habits: () => chartBars([5, 4, 3, 2, 1]), types: () => { const node = wheel([{ type: '', share: 60 }, { type: '', share: 40 }]); node.classList.add('spark', 'ring'); return node; },
  taste: () => chartLine([5, 7, 6, 9]), year: () => vesselChart(''), stock: () => chartSvg('<rect x="0" y="22" width="116" height="16" rx="3"/>'), forgotten: () => chartSvg([0, 1, 2].map((i) => `<circle cx="${9 + i * 23}" cy="28" r="9"/>`).join('')),
  cup: () => chartBars([1, 2, 3, 4, 5]), stats: () => chartBars([2, 4, 3, 5, 2, 4]), price: () => chartDots([[8, 30], [30, 20], [52, 24], [74, 12], [98, 8]]), battle: () => chartRows([9, 6]),
};
function spark(key, filled) {
  if (filled) return SPARKS[key]();
  const node = GHOSTS[key]();
  node.classList.add('ghost');
  return node;
}

const metricHead = (key) => el('span', { className: 'metric-head' }, el('i', { className: 'metric-glyph' }, glyph(key)), el('span', { className: 'metric-name' }, metricTitle(key)), el('i', { className: 'metric-go' }, icon('next')));
function metricCard(key, main) {
  return metricTile(key, null, (value, note) => {
    const words = el('span', { className: 'metric-words' }, value ? el('b', {}, value) : null, el('small', {}, value || (key === 'battle' && twins().length) ? note : METRIC_NEEDS[key]));
    const onclick = () => { maniaTop = scrollY; go(metricHash(key)); };
    const empty = value ? '' : ' empty';
    if (main && value && key === 'calendar') {
      const { now, best } = streaks(sipDays());
      const count = allSips().length;
      const word = (n, ...forms) => plural(n, ...forms).replace(/^\S+\s/, '');
      return el('button', { className: 'metric-card main', onclick }, metricHead(key),
        el('span', { className: 'metric-nums' }, ...[[count, word(count, 'чаювання', 'чаювання', 'чаювань')], [now, `${word(now, 'день', 'дні', 'днів')} поспіль`], [best, 'найдовша серія']]
          .map(([n, label]) => el('span', {}, el('b', {}, String(n)), el('small', {}, label)))), spark(key, true));
    }
    if (main) return el('button', { className: `metric-card main${empty}`, onclick }, metricHead(key), spark(key, Boolean(value)), words);
    if (maniaView.charts) return el('button', { className: `metric-card${empty}`, onclick }, metricHead(key), spark(key, Boolean(value)), words);
    return el('button', { className: `metric-line${empty}`, onclick }, el('span', { className: 'metric-pic' }, sceneImage(METRIC_SCENES[key]), el('i', { className: 'metric-glyph' }, glyph(key))),
      el('span', { className: 'metric-words' }, el('span', { className: 'metric-name' }, metricTitle(key)), ...words.childNodes), el('i', { className: 'metric-go' }, icon('next')));
  });
}

function maniaSwitch() {
  const button = (charts, name, label) => {
    const node = el('button', { 'aria-label': label, onclick: () => { if (maniaView.charts !== charts) { maniaView.charts = charts; refresh(); } } }, icon(name));
    node.setAttribute('aria-pressed', maniaView.charts === charts);
    return node;
  };
  return el('div', { className: 'view-switch', role: 'group', 'aria-label': 'Вигляд метрик' }, button(true, 'chart', 'Графіки'), button(false, 'list', 'Список'));
}

// Огляд: головна метрика зверху, решта за темами. Дотик відкриває метрику.
function maniaScreen(key) {
  if (MANIA[key]) { metricScreen(key); return; }
  const main = mainMetric();
  const { charts } = maniaView;
  show(maniaScene(charts ? 'heicha' : 'ulun-svitlyi', charts),
    el('div', { className: 'mania-head' }, el('button', { className: 'link top-link', onclick: () => back(1, '#/') }, icon('back'), 'Назад'),
      el('div', { className: 'mania-title' }, el('h1', {}, 'Чайна манія'), maniaSwitch()), el('p', {}, 'Торкнися картки, щоб побачити більше')),
    metricCard(main, true),
    ...METRIC_GROUPS.flatMap(([title, keys]) => [el('h2', { className: 'metric-group' }, title), el('div', { className: charts ? 'metric-grid' : 'metric-list' }, ...keys.filter((other) => other !== main).map((other) => metricCard(other)))]));
}

// Верх окремої метрики: її краєвид, назва і вибір головної
function metricTop(key, bar) {
  const first = el('button', { className: 'chip first-metric', onclick: async () => {
    if (mainMetric() === key && key === 'calendar') { toast('Щоб змінити головну метрику, відкрий іншу й натисни «Показувати першою»'); return; }
    if (!(await saveHome({ main: mainMetric() === key ? '' : key }))) return;
    paint();
    toast(mainMetric() === key ? 'Тепер ця метрика перша в «Чайній манії»' : 'Першим знову буде календар');
  } });
  const paint = () => {
    const on = mainMetric() === key;
    first.setAttribute('aria-pressed', on);
    first.textContent = on ? 'Показується першою' : 'Показувати першою';
  };
  paint();
  return [maniaScene(METRIC_SCENES[key]), el('div', { className: 'mania-head metric-title' }, bar, el('h1', {}, metricTitle(key)), first)];
}

/* ---------- Підсумок року ---------- */

function yearSummary(year) {
  const inYear = ({ at }) => new Date(at).getFullYear() === year;
  const drunk = teas.map((tea) => ({ tea, times: tea.sips.filter(inYear).length })).filter(({ times }) => times)
    .sort((a, b) => b.times - a.times || (b.tea.rating ?? -1) - (a.tea.rating ?? -1));
  const [shop] = shopStats(allBuys().filter(inYear), false).sort((a, b) => b.visits - a.visits || b.spent - a.spent);
  return { year, count: drunk.reduce((sum, { times }) => sum + times, 0), tea: drunk.length ? drunk[0].tea : null, times: drunk.length ? drunk[0].times : 0, shop: shop ? shop.name : '' };
}

async function loadImage(blob) {
  const url = URL.createObjectURL(blob);
  try { const image = new Image(); image.src = url; await image.decode(); return image; } finally { URL.revokeObjectURL(url); }
}
// Зображення для картки або null, тоді лишається колір типу
async function cardArt(tea) {
  if (tea.photos[0]) return loadImage(new Blob([tea.photos[0]], { type: 'image/jpeg' }));
  const slug = SCENES[tea.type] || 'svii';
  const image = await loadImage(await (await fetch(`g-${slug}.webp`)).blob());
  if (slug !== 'svii') return image;
  // Сірий краєвид свого типу фарбуємо в обраний колір
  const canvas = el('canvas', { width: image.naturalWidth || image.width, height: image.naturalHeight || image.height });
  const pen = canvas.getContext('2d');
  pen.drawImage(image, 0, 0);
  Object.assign(pen, { globalCompositeOperation: 'color', globalAlpha: 0.5, fillStyle: (LOOK[tea.type] || LOOK[''])[0] });
  pen.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

// Картка малюється як зображення, щоб друзям пішло саме те, що видно на екрані
async function yearCard({ year, count, tea, times, shop }) {
  await document.fonts.ready;
  const canvas = el('canvas', { width: 1080, height: 1350 });
  const pen = canvas.getContext('2d');
  const family = getComputedStyle(document.body).fontFamily;
  const [brew, field] = LOOK[tea.type] || LOOK[''];
  pen.fillStyle = field;
  pen.fillRect(0, 0, 1080, 1350);
  const art = await cardArt(tea).catch(() => null);
  if (art) {
    const [w, h] = [art.naturalWidth || art.width, art.naturalHeight || art.height];
    const scale = Math.max(1080 / w, 760 / h);
    pen.save();
    pen.beginPath(); pen.rect(0, 0, 1080, 760); pen.clip();
    pen.drawImage(art, (1080 - w * scale) / 2, (760 - h * scale) / 2, w * scale, h * scale);
    pen.restore();
  } else { pen.fillStyle = brew; pen.beginPath(); pen.arc(540, 400, 230, 0, 7); pen.fill(); }
  const fade = pen.createLinearGradient(0, 380, 0, 750);
  fade.addColorStop(0, 'rgb(14 18 17 / 0)'); fade.addColorStop(0.6, 'rgb(14 18 17 / .78)'); fade.addColorStop(1, 'rgb(14 18 17)');
  pen.fillStyle = fade;
  pen.fillRect(0, 380, 1080, 970);
  const text = (value, x, y, size, weight, color) => { pen.font = `${weight} ${size}px ${family}`; pen.fillStyle = color; pen.fillText(value, x, y); };
  const fit = (value, size, width, weight) => { let next = size; do { pen.font = `${weight} ${next}px ${family}`; next -= 2; } while (pen.measureText(value).width > width && next > 38); return next + 2; };
  const clip = (value, width) => { let next = value; while (pen.measureText(next).width > width) next = `${next.replace(/…$/, '').slice(0, -1).trim()}…`; return next; };
  // Довга назва займає два рядки, а потім меншає
  const words = tea.name.split(' ');
  const lines = [''];
  pen.font = `500 84px ${family}`;
  words.forEach((word) => { const last = lines.length - 1; const next = `${lines[last]} ${word}`.trim(); if (lines.length < 2 && lines[last] && pen.measureText(next).width > 936) lines.push(word); else lines[last] = next; });
  const size = Math.min(...lines.map((line) => fit(line, 84, 936, 500)));
  const base = 890 - (lines.length - 1) * size * 1.12;
  text(`Чай року ${year}`, 72, base - size - 12, 40, 500, '#e8cf9a');
  lines.forEach((line, i) => text(line, 72, base + i * size * 1.12, size, 500, '#fff'));
  text(`${plural(times, 'раз', 'рази', 'разів')}${tea.rating != null ? `, оцінка ${tea.rating} з 10` : ''}`, 72, 960, 40, 400, 'rgb(255 255 255 / .8)');
  pen.fillStyle = 'rgb(255 255 255 / .25)';
  pen.fillRect(72, 1010, 936, 2);
  text('Усього', 72, 1080, 36, 400, 'rgb(255 255 255 / .7)');
  text(countSips(count), 72, 1146, fit(countSips(count), 56, shop ? 430 : 936, 500), 500, '#fff');
  if (shop) {
    text('Улюблений магазин', 560, 1080, 36, 400, 'rgb(255 255 255 / .7)');
    const shopSize = fit(shop, 56, 448, 500);
    text(clip(shop, 448), 560, 1146, shopSize, 500, '#fff');
  }
  text('Teatoria', 72, 1280, 40, 500, 'rgb(255 255 255 / .55)');
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return new File([blob], `teatoria-${year}.png`, { type: 'image/png' });
}

function yearBlocks() {
  const now = new Date().getFullYear();
  const sips = allSips();
  const first = sips.length ? new Date(sips[sips.length - 1].at).getFullYear() : now;
  const year = Math.max(first, Math.min(now, now - mania.year));
  const summary = yearSummary(year);
  const change = (step) => { mania.year += step; refresh(); };
  const nav = first < now && el('div', { className: 'month-nav' },
    el('button', { className: 'round', 'aria-label': 'Попередній рік', disabled: year <= first, onclick: () => change(1) }, icon('prev')), el('b', {}, String(year)),
    el('button', { className: 'round', 'aria-label': 'Наступний рік', disabled: year >= now, onclick: () => change(-1) }, icon('next')));
  if (!summary.tea) return [nav, el('p', { className: 'muted lead' }, 'Коли запишеш перше чаювання, тут з\'явиться картка року: улюблений чай, кількість чаювань і магазин.')];
  const image = el('img', { className: 'year-image', width: 1080, height: 1350, alt: `Чай року ${year}: ${summary.tea.name}, усього ${countSips(summary.count)}${summary.shop ? `, улюблений магазин ${summary.shop}` : ''}` });
  let file;
  // Файл готується заздалегідь: iPhone відкриває меню «Поділитися» лише одразу після дотику
  yearCard(summary).then((ready) => {
    if (!image.isConnected) return;
    file = ready;
    image.src = URL.createObjectURL(file);
    objectUrls.push(image.src);
    share.disabled = false;
  }).catch(() => toast('Картку не вдалося намалювати'));
  const share = el('button', { className: 'primary wide', disabled: true, onclick: async () => {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; }
    }
    el('a', { href: image.src, download: file.name }).click();
    toast('Картку збережено у «Завантаження»');
  } }, 'Поділитися карткою');
  return [nav, image, share, el('p', { className: 'muted form-note' }, 'На картці лише те, що видно: чай, кількість чаювань і магазин.')];
}

/* ---------- Битва магазинів ---------- */

// Родина це кілька записів того самого чаю: з різних магазинів або різних років. Самі записи лишаються окремими.
const relatives = (tea) => (tea.family ? teas.filter((other) => other !== tea && other.family === tea.family) : []);
function families() {
  const groups = new Map();
  teas.filter((tea) => tea.family).forEach((tea) => groups.set(tea.family, [...(groups.get(tea.family) || []), tea]));
  return [...groups].filter(([, list]) => list.length > 1).map(([id, list]) => ({ id, list, name: commonName(list) }));
}
// Назва, яка в родині трапляється найчастіше, а з рівних коротша
function commonName(list) {
  const times = (tea) => list.filter((other) => baseName(other.name) === baseName(tea.name)).length;
  return [...list].sort((a, b) => times(b) - times(a) || a.name.length - b.name.length)[0].name;
}
// Рік і розділові знаки в назві не роблять чай іншим
const baseName = (name) => plain(name).replace(/(19|20)\d\d/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const yearOf = (tea) => { const found = `${tea.harvest} ${tea.name}`.match(/(?:19|20)\d\d/); return found ? Number(found[0]) : null; };

// Однакові назви, які ще не об'єднані й про які людина ще не відповіла
function twins() {
  const groups = new Map();
  teas.forEach((tea) => { const key = baseName(tea.name); if (key) groups.set(key, [...(groups.get(key) || []), tea]); });
  return [...groups.values()].filter((list) => list.length > 1 && list.some((tea) => !tea.solo) && !(list[0].family && list.every((tea) => tea.family === list[0].family)));
}

async function saveAll(list, change) {
  const before = list.map((tea) => ({ family: tea.family, solo: tea.solo }));
  list.forEach(change);
  try { await transact('teas', 'readwrite', (s) => { list.forEach((tea) => s.put(tea)); }); return true; } catch {
    list.forEach((tea, i) => Object.assign(tea, before[i]));
    toast('Не вдалося зберегти. Перевір вільне місце на телефоні.');
    return false;
  }
}
// Якщо хтось із чаїв уже має родину, вона приєднується цілком
async function unite(list) {
  const joined = new Set(list.map((tea) => tea.family).filter(Boolean));
  const id = [...joined][0] || crypto.randomUUID();
  const all = teas.filter((tea) => list.includes(tea) || joined.has(tea.family));
  return (await saveAll(all, (tea) => { tea.family = id; tea.solo = false; })) && id;
}

// Найкраща оцінка за свою ціну. Без двох суперників або за нічиєї переможця немає.
function winner(list) {
  const scored = list.map((tea) => ({ tea, price: pricePer10(tea.price) })).filter(({ tea, price }) => price && tea.rating != null)
    .map(({ tea, price }) => ({ tea, score: tea.rating / price })).sort((a, b) => b.score - a.score);
  return scored.length > 1 && scored[0].score > scored[1].score ? scored[0].tea : null;
}

// Вибір чаїв для об'єднання вручну: назви можуть бути різні
function chooseFamily(start = []) {
  const chosen = new Set(start);
  const list = el('div', { className: 'choose' });
  const done = el('button', { className: 'primary', onclick: async () => {
    if (chosen.size < 2) { toast('Обери щонайменше два чаї'); return; }
    const id = await unite([...chosen]);
    if (!id) return;
    closePopup();
    if (location.hash === `#/battle/${id}`) refresh(); else go(`#/battle/${id}`);
  } });
  const label = () => { done.textContent = chosen.size > 1 ? `Об'єднати: ${chosen.size}` : 'Об\'єднати'; };
  const paint = (text) => {
    const found = teas.filter((tea) => !start.includes(tea) && plain(tea.name).includes(plain(text.trim())));
    list.replaceChildren(...(found.length ? found.map((tea) => {
      const node = el('button', { onclick: () => {
        if (chosen.has(tea)) chosen.delete(tea); else chosen.add(tea);
        node.setAttribute('aria-pressed', chosen.has(tea));
        label();
      } }, el('b', {}, tea.name), el('span', {}, [tea.shop, tea.harvest, tea.type].filter(Boolean).join(', ') || 'Без деталей'));
      node.setAttribute('aria-pressed', chosen.has(tea));
      return node;
    }) : [el('p', { className: 'muted' }, 'Такого чаю немає.')]));
  };
  paint('');
  label();
  openPopup('tall', popupHead(start.length ? 'Додати до порівняння' : 'Які чаї порівняти?'),
    el('label', { className: 'search' }, icon('search'), el('input', { type: 'search', placeholder: 'Назва', 'aria-label': 'Пошук', autocomplete: 'off', oninput: (e) => paint(e.target.value) })),
    list, el('div', { className: 'stack' }, done));
}

function battleScreen(id) {
  const groups = families();
  const family = groups.find((group) => group.id === id);
  if (family) {
    const { list, name } = family;
    const best = winner(list);
    const row = (label, value) => el('div', {}, el('dt', {}, label), el('dd', {}, value || '—'));
    const years = [...new Set(list.map(yearOf).filter(Boolean))].sort((a, b) => a - b)
      .map((year) => ({ year, rated: list.filter((tea) => yearOf(tea) === year && tea.rating != null) })).filter(({ rated }) => rated.length)
      .map(({ year, rated }) => ({ year, rating: meanRating(rated) }));
    const leave = async (tea) => {
      if (!(await ask(`Прибрати «${tea.name}» з порівняння? Сам запис залишиться.`, 'Прибрати'))) return;
      const out = list.length === 2 ? list : [tea];
      if (await saveAll(out, (one) => { one.family = ''; one.solo = true; })) { if (list.length === 2) switchTo('#/battle'); else refresh(); }
    };
    show(el('button', { className: 'link top-link', onclick: () => back(1, '#/battle') }, icon('back'), 'Назад'), el('h1', {}, name),
      el('p', { className: 'muted lead' }, best ? 'Піалу отримує найкраща оцінка за свою ціну.' : 'Щоб визначити переможця, треба оцінка і ціна хоча б у двох чаїв.'),
      () => el('div', { className: 'versus' }, ...list.map((tea) => look(el('article', { className: tea === best ? 'rival best' : 'rival' },
        el('button', { onclick: () => go(`#/tea/${tea.id}`) }, picture(tea), el('b', {}, tea.name)),
        el('p', { className: 'crown' }, tea === best && icon('bowl'), tea === best && 'Переможець'),
        el('dl', {}, row('Магазин', tea.shop), row('Рік або збір', tea.harvest || String(yearOf(tea) || '')), row('Ціна за 10 г', pricePer10(tea.price) && money(pricePer10(tea.price))),
          row('Оцінка', tea.rating != null && `${tea.rating} з 10`), row('Як заварював', tipsOf(tea).join('\n'))),
        el('button', { className: 'link', onclick: () => leave(tea) }, 'Прибрати')), tea.type))),
      years.length > 1 && el('section', { className: 'block' }, el('h2', {}, 'За роками'),
        el('ul', { className: 'bars' }, ...years.map(({ year, rating }) => {
          const line = el('i');
          line.style.width = `${rating * 10}%`;
          return el('li', {}, el('div', {}, el('span', {}, String(year)), el('b', {}, `${short(rating)} з 10`), line));
        }))),
      el('button', { className: 'secondary wide try-again', onclick: () => chooseFamily(list) }, 'Додати чай'));
    return;
  }
  metricScreen('battle');
}

function battleBlocks() {
  const groups = families();
  const waiting = twins();
  return [
    el('p', { className: 'muted lead' }, 'Той самий чай з різних магазинів або різних років поруч. Кожну покупку, яку хочеш порівняти, записуй як «Новий чай».'),
    ...waiting.map((list) => el('section', { className: 'panel twins' }, el('h2', {}, `«${commonName(list)}»: це той самий чай?`),
      el('p', { className: 'muted' }, list.map((tea) => [tea.name, tea.shop, tea.harvest].filter(Boolean).join(', ')).join('\n')),
      el('div', { className: 'pair' }, el('button', { className: 'primary', onclick: async () => { const next = await unite(list); if (next) go(`#/battle/${next}`); } }, 'Об\'єднати'),
        el('button', { className: 'secondary', onclick: async () => { if (await saveAll(list, (tea) => { tea.solo = true; })) refresh(); } }, 'Це різні чаї')))),
    groups.length > 0 && el('ul', { className: 'rows' }, ...groups.map(({ id: next, list, name }) => { const best = winner(list); return el('li', { className: 'row' },
      el('button', { className: 'log-item', onclick: () => go(`#/battle/${next}`) },
        el('span', { className: 'log-head' }, el('b', {}, name), el('b', { className: 'log-value' }, countTeas(list.length))),
        el('span', {}, best ? `Переможець: ${best.shop || best.harvest || best.name}` : 'Переможця ще немає'))); })),
    el('button', { className: 'secondary wide try-again', onclick: () => chooseFamily() }, 'Обрати чаї вручну')];
}

/* ---------- Чаювання ---------- */

const DAY_PARTS = [
  { key: 'morning', label: 'Ранок', time: '5:00–12:00', title: 'Найчастіше вранці', often: 'частіше вранці' },
  { key: 'day', label: 'День', time: '12:00–18:00', title: 'Найчастіше вдень', often: 'частіше вдень' },
  { key: 'evening', label: 'Вечір', time: '18:00–5:00', title: 'Найчастіше ввечері', often: 'частіше ввечері' },
];
function partOf(sip) {
  if (sip.day) return null;
  const hour = new Date(sip.at).getHours();
  return hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'day' : 'evening';
}
const countSips = (n) => plural(n, 'чаювання', 'чаювання', 'чаювань');
const habits = { period: 'all', part: '' };

function habitsBlocks() {
  const change = (next) => { Object.assign(habits, next); refresh(); };
  const months = PERIODS.find(([key]) => key === habits.period)[2];
  const from = months ? monthStart(months - 1) : 0;
  const every = teas.flatMap((tea) => tea.sips.filter((sip) => sip.at >= from).map((sip) => ({ ...sip, tea, part: partOf(sip) })));
  const chosen = DAY_PARTS.find((part) => part.key === habits.part);
  const shown = chosen ? every.filter((sip) => sip.part === chosen.key) : every;
  const weight = every.reduce((sum, sip) => sum + (sip.grams || 0), 0);
  const counts = DAY_PARTS.map((part) => every.filter((sip) => sip.part === part.key).length);
  const untimed = every.filter((sip) => !sip.part).length;

  // Чаювання без дати рахуємо лише за весь час і без поділу на ранок та вечір
  const earlier = months ? 0 : undatedSips();
  const extra = (tea) => (months || chosen ? 0 : tea.earlier);
  const total = every.length + earlier;

  const ranking = teas.filter((tea) => extra(tea) || shown.some((sip) => sip.tea === tea)).map((tea) => {
    const mine = shown.filter((sip) => sip.tea === tea);
    const inPart = DAY_PARTS.map((part) => mine.filter((sip) => sip.part === part.key).length);
    const top = Math.max(...inPart);
    // Звичку називаємо лише тоді, коли є з чого: щонайменше три чаювання і один явний час доби
    const habit = mine.length >= 3 && top > mine.length / 2 ? DAY_PARTS[inPart.indexOf(top)].often : '';
    return { tea, times: mine.length + extra(tea), last: Math.max(0, ...mine.map((sip) => sip.at)), habit };
  }).sort((a, b) => b.times - a.times || b.last - a.last);

  return [
    pillRow(PERIODS, habits.period, (period) => change({ period })),
    el('section', { className: 'panel total' },
      el('p', { className: 'num' }, countSips(total)),
      el('p', { className: 'muted' }, total ? [plural(teas.filter((tea) => (!months && tea.earlier) || every.some((sip) => sip.tea === tea)).length, 'різний чай', 'різні чаї', 'різних чаїв'), weight && grams(weight)].filter(Boolean).join(', ')
        : 'Натискай «Заварити», коли п\'єш чай, і тут складеться рейтинг.'),
      earlier > 0 && el('p', { className: 'muted' }, `Без дати: ${earlier}. Вони є в рейтингу, але не в календарі.`)),
    every.length > 0 && el('section', { className: 'block' }, el('h2', {}, 'Коли п\'ю'),
      el('ul', { className: 'bars' }, ...DAY_PARTS.map((part, i) => {
        const line = el('i');
        line.style.width = `${counts[i] / Math.max(1, ...counts) * 100}%`;
        const node = el('button', { disabled: !counts[i], onclick: () => change({ part: habits.part === part.key ? '' : part.key }) },
          el('span', {}, part.label, ' ', el('small', {}, part.time)), el('b', {}, String(counts[i])), line);
        node.setAttribute('aria-pressed', habits.part === part.key);
        return el('li', {}, node);
      })),
      untimed > 0 && el('p', { className: 'muted form-note' }, `Ще ${countSips(untimed)} без години: відома лише дата спогаду.`)),
    total > 0 && el('section', { className: 'block' },
      el('div', { className: 'block-head' }, el('h2', {}, chosen ? chosen.title : 'Найчастіше'),
        chosen && el('button', { className: 'link', onclick: () => change({ part: '' }) }, 'Увесь день')),
      ranking.length ? el('ol', { className: 'rows' }, ...ranking.map(({ tea, times, habit }, i) => el('li', { className: 'row' },
        el('button', { className: 'log-item', onclick: () => go(`#/tea/${tea.id}`) },
          el('span', { className: 'log-head' }, el('b', {}, `${i + 1}. ${tea.name}`), el('b', { className: 'log-value' }, plural(times, 'раз', 'рази', 'разів'))),
          el('span', {}, [tea.type, tea.rating != null && `оцінка ${tea.rating}`, !chosen && habit].filter(Boolean).join(', '))))))
        : el('p', { className: 'muted' }, 'У цей час чаювань немає.'))];
}

function statsBlocks() {
  const every = allBuys();
  const [, , months] = PERIODS.find(([key]) => key === stats.period);
  const month = stats.period === 'month';
  const from = month ? monthStart(stats.offset) : months ? monthStart(months - 1) : 0;
  const until = month ? monthStart(stats.offset - 1) : Infinity;
  const buys = every.filter((buy) => buy.at >= from && buy.at < until);
  const oldest = every.length ? monthsAgo(every[every.length - 1].at) : 0;
  const change = (next) => { Object.assign(stats, next); refresh(); };
  const pills = (options, key, extra = {}) => pillRow(options, stats[key], (value) => change({ [key]: value, ...extra }));

  const total = spent(buys);
  const weight = buys.reduce((sum, buy) => sum + (buy.grams || 0), 0);
  const average = per10(buys);
  const unpriced = buys.filter((buy) => !buy.sum).length;

  // Розбивка: по місяцях, а коли їх більше ніж 12, то по роках
  const bars = [];
  if (!month && every.length) {
    const count = months || oldest + 1;
    if (count <= 12) {
      for (let ago = 0; ago < count; ago++) {
        bars.push({ label: monthName(ago), sum: spent(buys.filter((buy) => monthsAgo(buy.at) === ago)), open: () => { scrollTo(0, 0); change({ period: 'month', offset: ago }); } });
      }
    } else {
      const year = (buy) => new Date(buy.at).getFullYear();
      for (let y = new Date().getFullYear(); y >= year(every[every.length - 1]); y--) bars.push({ label: String(y), sum: spent(buys.filter((buy) => year(buy) === y)) });
    }
  }
  const most = Math.max(1, ...bars.map((bar) => bar.sum));

  const [, , shopValue] = SHOP_SORTS.find(([key]) => key === stats.sort);
  const shops = shopStats(buys, stats.period === 'all').sort((a, b) => {
    const [x, y] = [a[stats.sort], b[stats.sort]];
    if (!x || !y) return (y ? 1 : 0) - (x ? 1 : 0);
    return (stats.sort === 'price' ? x - y : y - x) || b.rated - a.rated;
  });
  const shopNote = (shop) => [
    stats.sort === 'rating' ? (shop.rated ? `оцінено ${countTeas(shop.rated)}` : 'оцінок немає') : shop.rating != null && `оцінка ${SHOP_SORTS[0][2](shop)}`,
    ...SHOP_SORTS.slice(1).filter(([key]) => key !== stats.sort).map(([key, , value]) => value(shop) && value(shop) + (key === 'price' ? ' за 10\u00a0г' : '')),
  ].filter(Boolean).join(', ');

  return [
    pills(PERIODS, 'period', { offset: 0 }),
    month && el('div', { className: 'month-nav' },
      el('button', { className: 'round', 'aria-label': 'Попередній місяць', disabled: stats.offset >= oldest, onclick: () => change({ offset: stats.offset + 1 }) }, icon('prev')),
      el('b', {}, monthName(stats.offset)),
      el('button', { className: 'round', 'aria-label': 'Наступний місяць', disabled: !stats.offset, onclick: () => change({ offset: stats.offset - 1 }) }, icon('next'))),
    el('section', { className: 'panel total' },
      el('p', { className: 'num' }, money(total)),
      el('p', { className: 'muted' }, buys.length ? [plural(buys.length, 'покупка', 'покупки', 'покупок'), weight && grams(weight), average && `у середньому ${money(average)} за 10\u00a0г`].filter(Boolean).join(', ')
        : every.length ? 'За цей час покупок немає.' : 'Покупки з\'являться тут, коли додаси новий чай або поповниш запаси. Минулу покупку можна дописати на екрані чаю.'),
      unpriced > 0 && el('p', { className: 'muted' }, `Без ціни: ${unpriced}. Вони не входять у суму.`)),
    bars.length > 0 && el('section', { className: 'block' }, el('h2', {}, bars[0].open ? 'По місяцях' : 'По роках'),
      el('ul', { className: 'bars' }, ...bars.map((bar) => {
        const line = el('i');
        line.style.width = `${bar.sum / most * 100}%`;
        const content = [el('span', {}, bar.label), el('b', {}, bar.sum ? money(bar.sum) : '0'), line];
        return el('li', {}, bar.open ? el('button', { onclick: bar.open }, ...content) : el('div', {}, ...content));
      }))),
    month && buys.length > 0 && el('section', { className: 'block' }, el('h2', {}, 'Покупки'),
      el('ul', { className: 'rows' }, ...buys.map((buy) => el('li', { className: 'row' },
        el('button', { className: 'log-item', onclick: () => go(`#/tea/${buy.tea.id}`) },
          el('span', { className: 'log-head' }, el('b', {}, buy.tea.name), el('b', { className: 'log-value' }, buy.sum ? money(buy.sum) : 'Без ціни')),
          el('span', {}, [dateText(buy.at), buy.grams && grams(buy.grams), buy.shop].filter(Boolean).join(', '))))))),
    el('section', { className: 'block' }, el('h2', {}, 'Магазини й чайні'),
      ...(shops.length ? [pills(SHOP_SORTS, 'sort'),
        stats.sort === 'price' && el('p', { className: 'muted form-note' }, 'Середня ціна за 10\u00a0г, найдешевші вище.'),
        el('ol', { className: 'rows' }, ...shops.map((shop, i) => el('li', { className: 'row' },
          el('button', { className: 'log-item', onclick: () => shopTeas(shop) },
            el('span', { className: 'log-head' }, el('b', {}, shop[stats.sort] ? `${i + 1}. ${shop.name}` : shop.name), el('b', { className: 'log-value' }, shopValue(shop) || 'Немає даних')),
            el('span', {}, shopNote(shop))))))]
        : [el('p', { className: 'muted form-note' }, 'Тут з\'явиться рейтинг, коли в покупках буде вказано магазин.')]))];
}

/* ---------- Спільні поля ---------- */

// Кнопки, з яких обирають одну; повторний дотик знімає вибір
function choiceRow(target, onchange, key, empty, options, className, wrap) {
  const buttons = options.map(({ value, content }) => el('button', { type: 'button', className, onclick: () => {
    target[key] = target[key] === value ? empty : value;
    paint();
    onchange();
  } }, ...content));
  const paint = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', target[key] === options[i].value));
  paint();
  return el('div', { className: wrap }, ...buttons);
}
const RATINGS = Array.from({ length: 10 }, (_, i) => ({ value: i + 1, content: [String(i + 1)] }));
const EFFECT_OPTIONS = EFFECTS.map((value) => ({ value, content: [value] }));

// Порожнє поле дає null, незрозумілий текст дає NaN
function parseSum(text) {
  const clean = text.replace(/\s|грн\.?|₴/gi, '').replace(',', '.');
  return !clean ? null : /^\d+(\.\d+)?$/.test(clean) ? Number(clean) || null : NaN;
}

// Скільки заплачено разом
function sumField(label, value, onchange) {
  const input = el('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', name: 'paid', placeholder: 'Сума, грн',
    value: value == null ? '' : String(value).replace('.', ','), oninput: () => onchange && onchange(parseSum(input.value)) });
  return { input, value: () => parseSum(input.value), node: el('label', { className: 'field' }, el('span', {}, label), input) };
}

// Ціна: сума і вага плиткою; далі йде перерахунок на 10 г
function priceInput(price, onchange) {
  const known = pricePer10(price);
  let weight = 10;
  const input = el('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', name: 'tea-sum', placeholder: 'Сума, грн',
    value: known == null ? '' : String(known).replace('.', ','), 'aria-label': 'Ціна, сума у гривнях' });
  const note = el('p', { className: 'muted form-note', role: 'status' });
  const sum = () => parseSum(input.value);
  const tiles = [10, 25, 50, 100].map((grams) => el('button', { type: 'button', className: 'chip', onclick: () => {
    weight = grams;
    paint();
    if (sum()) store();
  } }, `за ${grams}\u00a0г`));
  const paint = () => {
    tiles.forEach((tile, i) => tile.setAttribute('aria-pressed', [10, 25, 50, 100][i] === weight));
    const value = sum();
    note.textContent = value && weight !== 10 ? `Збережу як ${priceText(value, weight)}` : '';
    note.hidden = !note.textContent;
  };
  const store = () => {
    const value = sum();
    if (!Number.isNaN(value)) onchange(value ? priceText(value, weight) : '');
  };
  input.addEventListener('input', () => { paint(); store(); });
  paint();
  return { input, bad: () => Number.isNaN(sum()),
    paidFor: (grams) => (sum() && grams ? cents(sum() / weight * grams) : null),
    node: el('fieldset', { className: 'field' }, el('legend', {}, 'Ціна, грн'), input, el('div', { className: 'chips doses' }, ...tiles), note) };
}

// Назва магазину і плитки з тими, де людина вже купувала
function shopInput(label, placeholder, value, onchange = () => {}) {
  const input = el('input', { type: 'text', value, placeholder, name: 'tea-shop', autocomplete: 'off', 'aria-label': label, oninput: () => { paint(); onchange(input.value); } });
  const shops = knownShops().slice(0, 4).map((name) => el('button', { type: 'button', className: 'chip', onclick: () => {
    input.value = input.value === name ? '' : name;
    paint();
    onchange(input.value);
  } }, name));
  const paint = () => shops.forEach((chip) => chip.setAttribute('aria-pressed', chip.textContent === input.value));
  paint();
  return { input, value: () => shopName(input.value),
    node: el('fieldset', { className: 'field' }, el('legend', {}, label), input, shops.length > 0 && el('div', { className: 'chips shops' }, ...shops)) };
}

/* ---------- Свій тип чаю ---------- */

// type: наявний свій тип або null. done отримує назву, яку треба поставити чаю.
function editType(type, done) {
  const input = el('input', { type: 'text', value: type ? type.name : '', maxLength: 24, autocomplete: 'off', name: 'kind', placeholder: 'Наприклад: Копчений' });
  let color = type ? PALETTE.findIndex(([brew]) => brew === type.brew) : 0;
  if (color < 0) color = 0;
  const swatches = PALETTE.map((pair, i) => {
    const node = el('button', { type: 'button', 'aria-label': `Колір ${i + 1}`, onclick: () => { color = i; paint(); } });
    node.style.setProperty('--brew', pair[0]);
    node.style.setProperty('--field', pair[1]);
    return node;
  });
  const paint = () => swatches.forEach((node, i) => node.setAttribute('aria-pressed', i === color));
  paint();

  // Чаї з цим типом отримують нову назву разом із ним
  const retype = async (from, to) => {
    const mine = teas.filter((tea) => tea.type === from);
    mine.forEach((tea) => { tea.type = to; });
    await transact('teas', 'readwrite', (s) => { mine.forEach((tea) => s.put(tea)); });
    if (chest.type === from) chest.type = '';
    if (filter.type === from) filter.type = '';
  };
  const save = async () => {
    const name = input.value.trim().replace(/\s+/g, ' ');
    if (!name) { toast('Напиши назву типу'); input.focus(); return; }
    const same = allTypes().find((other) => plain(other) === plain(name) && !(type && other === type.name));
    if (same) { closePopup(); done(same); return; } // такий тип уже є
    const next = { name, brew: PALETTE[color][0], field: PALETTE[color][1] };
    if (!(await saveTypes(type ? ownTypes.map((other) => (other === type ? next : other)) : [...ownTypes, next]))) return;
    if (type && type.name !== name) await retype(type.name, name);
    closePopup();
    done(name);
  };
  const remove = async () => {
    const used = teas.filter((tea) => tea.type === type.name).length;
    if (!(await ask(`Видалити тип «${type.name}»?${used ? ` ${countTeas(used)} залишиться без типу.` : ''}`, 'Видалити', true))) return;
    if (!(await saveTypes(ownTypes.filter((other) => other !== type)))) return;
    await retype(type.name, '');
    closePopup();
    done('');
  };
  openPopup('', popupHead(type ? 'Змінити тип' : 'Свій тип чаю'),
    el('label', { className: 'field' }, el('span', {}, 'Назва типу'), input),
    el('fieldset', { className: 'field' }, el('legend', {}, 'Колір настою'), el('div', { className: 'swatches' }, ...swatches)),
    el('div', { className: 'stack' }, el('button', { className: 'primary', onclick: save }, 'Зберегти'),
      type && el('button', { className: 'link danger', onclick: remove }, 'Видалити тип')));
  if (!type) input.focus();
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
  const data = { format: BACKUP_FORMAT, version: 1, types: ownTypes, home, teas: teas.map((t) => ({ ...t, photos: t.photos.map(toBase64) })) };
  return new File([JSON.stringify(data)], `teatoria-${stamp}.json`, { type: 'application/json' });
}

function readBackup(text) {
  const data = JSON.parse(text);
  if (data.format !== BACKUP_FORMAT || !Array.isArray(data.teas)) throw new Error('not a backup');
  const color = /^#[0-9a-f]{6}$/i;
  const types = (Array.isArray(data.types) ? data.types : [])
    .filter((t) => t && typeof t.name === 'string' && t.name && color.test(t.brew) && color.test(t.field))
    .map(({ name, brew, field }) => ({ name, brew, field }));
  const known = new Set(['Улун', ...allTypes(), ...types.map((t) => t.name)]);
  const records = data.teas.map((t) => {
    if (typeof t.id !== 'string' || typeof t.name !== 'string' || !t.name) throw new Error('bad record');
    return upgrade({
      ...Object.fromEntries(TEXT_FIELDS.map((key) => [key, String(t[key] || '')])),
      id: t.id,
      created: Number(t.created) || Date.now(),
      drunk: Number(t.drunk) || null,
      brewed: Number(t.brewed) || null,
      once: Boolean(t.once),
      old: Boolean(t.old),
      earlier: Number.isInteger(t.earlier) && t.earlier > 0 ? t.earlier : 0,
      out: Boolean(t.out),
      tasted: Number(t.tasted) || null,
      kept: Number(t.kept) || null,
      family: typeof t.family === 'string' ? t.family : '',
      solo: Boolean(t.solo),
      sips: Array.isArray(t.sips) ? t.sips.filter((sip) => Number(sip.at)).map((sip) => ({ at: Number(sip.at),
        grams: Number.isFinite(sip.grams) ? sip.grams : null, ...(sip.day && { day: true }) })) : null,
      past: (Array.isArray(t.past) ? t.past : []).map((old) => ({ at: Number(old.at) || null, rating: Number.isFinite(old.rating) ? old.rating : null,
        effect: EFFECTS.includes(old.effect) ? old.effect : '', review: String(old.review || '') })),
      buys: (Array.isArray(t.buys) ? t.buys : []).filter((buy) => Number(buy.at)).map((buy) => ({ at: Number(buy.at),
        grams: Number.isFinite(buy.grams) ? buy.grams : null, sum: Number.isFinite(buy.sum) ? buy.sum : null, shop: String(buy.shop || '') })),
      left: Number.isFinite(t.left) ? t.left : null,
      bought: Number.isFinite(t.bought) ? t.bought : null,
      dose: Number.isFinite(t.dose) ? t.dose : null,
      type: known.has(t.type) ? t.type : '',
      rating: Number.isFinite(t.rating) ? t.rating : null,
      effect: EFFECTS.includes(t.effect) ? t.effect : '',
      again: Boolean(t.again),
      photos: (t.photos || []).map(fromBase64),
    });
  });
  const list = (value, allowed) => (Array.isArray(value) ? value.filter((key) => allowed.some(([other]) => other === key)) : []);
  const view = data.home && { hide: list(data.home.hide, HOME_PARTS), pins: list(data.home.pins, METRICS), main: METRICS.some(([key]) => key === data.home.main) ? data.home.main : '' };
  return { records, types, view };
}

async function backupScreen() {
  const last = await getMeta('lastBackup');
  // Файл готується заздалегідь: iPhone відкриває меню «Поділитися» лише одразу після дотику
  const file = teas.length ? buildBackup() : null;

  const download = () => {
    const url = URL.createObjectURL(file);
    el('a', { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const save = async () => {
    // Chrome на Android не вміє ділитися файлами .json, тому там файл завантажується
    if (!android && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (error) {
        if (error.name === 'AbortError') return;
        if (error.name !== 'NotAllowedError') { toast('Не вдалося зберегти копію. Спробуй ще раз.'); return; }
        download();
      }
    } else download();
    await setMeta('lastBackup', Date.now());
    backupScreen();
    if (android) toast('Файл шукай у «Завантаженнях»');
  };

  const restore = async (e) => {
    const picked = e.target.files[0];
    e.target.value = '';
    if (!picked) return;
    let records;
    let types;
    let view;
    try { ({ records, types, view } = readBackup(await picked.text())); } catch { toast('Це не файл копії Teatoria'); return; }
    const known = new Set(teas.map((t) => t.id));
    const same = records.filter((t) => known.has(t.id)).length;
    const question = `У файлі ${countTeas(records.length)}.` +
      (same ? ` Із них ${same} уже є в застосунку: вони стануть такими, як у файлі.` : '') + ' Відновити?';
    if (!(await ask(question, 'Відновити'))) return;
    try {
      await transact('teas', 'readwrite', (s) => { records.forEach((t) => s.put(t)); });
    } catch { toast('Не вдалося відновити. Перевір вільне місце на телефоні.'); return; }
    const fresh = types.filter((type) => !allTypes().includes(type.name));
    if (fresh.length) await saveTypes([...ownTypes, ...fresh]);
    if (view) await saveHome(view);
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
      el('p', { className: 'muted' }, android
        ? 'Записи є лише на цьому телефоні. Файл копії з\'явиться в «Завантаженнях». Збережи його ще й на Google Диску, щоб не втратити записи.'
        : 'Записи є лише на цьому iPhone. Збережи файл у «Файли» → iCloud Drive, щоб не втратити їх.'),
      el('p', {}, last ? `Остання копія: ${new Date(last).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Копії ще не було.'),
      file ? el('button', { className: 'primary wide', onclick: save }, 'Зберегти копію') : el('p', { className: 'muted' }, 'Спершу додай хоча б один чай.')),
    el('section', { className: 'panel' },
      el('h2', {}, 'Відновити з файлу'),
      el('p', { className: 'muted' }, 'Обери раніше збережений файл. Інші записи залишаться на місці.'),
      el('label', { className: 'secondary wide' }, 'Обрати файл',
        // Android часом не впізнає .json і робить файл сірим, тому там показуємо всі
        el('input', { type: 'file', accept: android ? '' : '.json,application/json', className: 'hidden-input', onchange: restore }))),
  );
}

/* ---------- Запуск ---------- */

const scrolls = {}; // де залишили «Скриню» і «Чайні спогади»
let current = null;
history.scrollRestoration = 'manual';
addEventListener('scroll', () => {
  if (current in scrolls) scrolls[current] = scrollY;
  coverHead();
}, { passive: true });

// Коли назва чаю заїжджає під верхні кнопки, вони отримують суцільне тло з назвою
function coverHead() {
  const over = view.querySelector('.over');
  if (over) over.classList.toggle('solid', view.querySelector('.sheet').getBoundingClientRect().top < over.offsetHeight);
}

async function draw() {
  const [, screen, id, part] = location.hash.split('/');
  const tea = id && teas.find((t) => t.id === id);
  const tab = { '': '#/', teas: '#/teas' }[screen || ''];
  current = null; // прокручування під час заміни екрана не запам'ятовуємо
  closePopup();
  viewer.close();
  tabs.hidden = ['new', 'once', 'old', 'edit', 'again', 'timer', 'grams'].includes(screen);
  for (const button of tabs.querySelectorAll('[data-tab]')) {
    if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  setMood(screen === 'tea' || screen === 'timer' ? tea : null);
  let settle;
  if (['new', 'once', 'old'].includes(screen)) await editScreen(null, screen !== 'new', false, screen === 'old');
  else if (screen === 'edit' && tea) settle = await editScreen(tea, tea.once, part === 'review', tea.once && tea.old);
  else if (screen === 'again' && tea) await againScreen(tea, part ? tea.past[part] : null);
  else if (screen === 'battle') battleScreen(id);
  else if (screen === 'habits') metricScreen('habits');
  else if (screen === 'mania') maniaScreen(id);
  else if (screen === 'stats') metricScreen('stats');
  else if (screen === 'tea' && tea) await teaScreen(tea);
  else if (screen === 'timer' && tea) await timerScreen(tea);
  else if (screen === 'backup') await backupScreen();
  else if (screen === 'grams') gramsScreen();
  else if (screen === 'teas') listScreen();
  else chestScreen();
  if (tab) {
    maniaTop = 0;
    scrolls[tab] = scrolls[tab] || 0;
    scrollTo(0, scrolls[tab]);
    current = tab;
  } else if (screen === 'mania' && !id) { scrollTo(0, maniaTop); maniaTop = 0; } else scrollTo(0, 0);
  if (settle) settle();
}

// Перемальовує поточний екран після зміни запасів, не зсуваючи його
async function refresh() {
  const y = scrollY;
  const [, screen, id] = location.hash.split('/');
  if (screen === 'tea') await teaScreen(teas.find((t) => t.id === id));
  else if (screen === 'teas') listScreen();
  else if (screen === 'stats') metricScreen('stats');
  else if (screen === 'habits') metricScreen('habits');
  else if (screen === 'mania') maniaScreen(id);
  else if (screen === 'battle') battleScreen(id);
  else if (!screen) chestScreen();
  scrollTo(0, y);
  coverHead();
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
function render(event) {
  // Жест «назад» на iPhone має власну анімацію
  if (!document.startViewTransition || diving || calm.matches || (event && event.hasUAVisualTransition)) return draw();
  document.startViewTransition(draw).ready.catch(() => {});
}
addEventListener('popstate', render);

tabs.append(
  el('button', { 'data-tab': '#/', onclick: () => switchTo('#/') }, icon('chest'), 'Скриня'),
  el('button', { className: 'plus', 'aria-label': 'Додати чай', onclick: addMenu }, icon('plus')),
  el('button', { 'data-tab': '#/teas', onclick: () => switchTo('#/teas') }, icon('quote'), 'Чайні спогади'));

loadTeas().then(draw, () => {
  tabs.hidden = true;
  show(el('div', { className: 'nothing' }, el('h1', {}, 'Записи не відкрилися'),
    el('p', { className: 'muted' }, 'Закрий застосунок і відкрий його ще раз. У приватному режимі браузера він не працює.')));
});

if ('serviceWorker' in navigator) {
  // Нова версія вмикається одразу, але не посеред заповнення форми
  const updating = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating && !tabs.hidden && !timer.end) location.reload(); });
  navigator.serviceWorker.register('sw.js').then((registration) => registration.update()).catch(() => {});
}
