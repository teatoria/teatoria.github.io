'use strict';

const TYPES = ['Улун', 'Червоний', 'Зелений', 'Білий', 'Шу пуер', 'Шен пуер', 'Габа'];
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
let teas = [];
const filter = { text: '', type: '', again: false, byRating: false };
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

async function loadTeas() {
  teas = await transact('teas', 'readonly', (s) => s.getAll());
  teas.sort((a, b) => b.created - a.created);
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

function cup(type, photo) {
  const node = el('span', { className: 'cup', 'aria-hidden': 'true' });
  if (type) node.dataset.type = type;
  if (photo) node.style.backgroundImage = `url(${photoUrl(photo)})`;
  return node;
}

function show(...nodes) {
  objectUrls.forEach((url) => URL.revokeObjectURL(url));
  objectUrls = [];
  urlByPhoto.clear();
  view.replaceChildren(...nodes.map((node) => (typeof node === 'function' ? node() : node)));
}

let toastTimer;
function toast(text) {
  const node = document.getElementById('toast');
  node.textContent = text;
  node.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('on'), 3200);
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

function countTeas(n) {
  const one = n % 10 === 1 && n % 100 !== 11;
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
  return `${n} ${one ? 'чай' : few ? 'чаї' : 'чаїв'}`;
}

const go = (hash) => { location.hash = hash; };

/* ---------- Екрани ---------- */

function listScreen() {
  const header = el('div', { className: 'bar' },
    el('span', { className: 'muted' }, teas.length ? countTeas(teas.length) : ''),
    el('button', { className: 'link', onclick: () => go('#/backup') }, 'Копія'));
  const add = (className) => el('button', { className, onclick: () => go('#/new') }, 'Додати чай');

  if (!teas.length) {
    return show(header, el('div', { className: 'empty' }, cup(),
      el('h1', {}, 'Перша чашка'),
      el('p', { className: 'muted' }, 'Додай чай, який скуштував, або віднови записи з файлу в розділі «Копія».'),
      add('primary')));
  }

  const results = el('div');
  const count = header.firstChild;
  const chips = [];
  const update = () => {
    const found = findTeas();
    count.textContent = found.length === teas.length ? countTeas(teas.length) : `${found.length} з ${teas.length}`;
    chips.forEach(({ node, on }) => node.setAttribute('aria-pressed', on()));
    results.replaceChildren(found.length
      ? el('ul', { className: 'list' }, ...found.map(teaRow))
      : el('div', { className: 'nothing' },
        el('p', { className: 'muted' }, 'Таких чаїв не знайшлося.'),
        el('button', { className: 'link', onclick: () => {
          Object.assign(filter, { text: '', type: '', again: false });
          listScreen();
        } }, 'Показати всі')));
  };
  const chip = (on, toggle, ...content) => {
    const node = el('button', { className: 'chip', onclick: () => { toggle(); update(); } }, ...content);
    chips.push({ node, on });
    return node;
  };

  show(header, el('h1', {}, 'Мої чаї'),
    el('input', { type: 'search', className: 'search', value: filter.text, placeholder: 'Назва або слово з відгуку',
      'aria-label': 'Пошук', autocomplete: 'off', enterKeyHint: 'search',
      oninput: (e) => { filter.text = e.target.value; update(); },
      onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }),
    el('div', { className: 'chips filters' },
      chip(() => filter.again, () => { filter.again = !filter.again; }, 'Спробувати ще'),
      ...TYPES.filter((type) => type === filter.type || teas.some((tea) => tea.type === type)).map((type) =>
        chip(() => filter.type === type, () => { filter.type = filter.type === type ? '' : type; }, cup(type), type))),
    el('div', { className: 'sort', role: 'group', 'aria-label': 'Порядок' },
      chip(() => !filter.byRating, () => { filter.byRating = false; }, 'Нові'),
      chip(() => filter.byRating, () => { filter.byRating = true; }, 'За оцінкою')),
    results, add('primary add'));
  update();
}

// Різні апострофи й великі літери не заважають пошуку
const plain = (text) => text.toLowerCase().replace(/[ʼ’`]/g, "'");

function findTeas() {
  const words = plain(filter.text).split(/\s+/).filter(Boolean);
  const found = teas.filter((tea) => {
    const text = plain(`${tea.name} ${tea.review}`);
    return (!filter.type || tea.type === filter.type) && (!filter.again || tea.again)
      && words.every((word) => text.includes(word));
  });
  // Чаї без оцінки йдуть у кінець; за однакової оцінки новіші вище
  return filter.byRating ? found.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1)) : found;
}

function teaRow(tea) {
  return el('li', {}, el('button', { className: 'row', onclick: () => go(`#/tea/${tea.id}`) },
    cup(tea.type, tea.photos[0]),
    el('span', { className: 'row-main' },
      el('span', { className: 'row-name' }, tea.name),
      el('span', { className: 'row-sub' }, [tea.type, tea.again && 'спробувати ще'].filter(Boolean).join(', '))),
    tea.rating != null && el('span', { className: 'score' }, String(tea.rating), el('small', {}, '/10'))));
}

function teaScreen(tea) {
  const details = DETAILS.filter(([key]) => tea[key]);
  show(
    el('div', { className: 'bar' },
      el('button', { className: 'link', onclick: () => go('#/') }, '‹ Мої чаї'),
      el('button', { className: 'link', onclick: () => go(`#/edit/${tea.id}`) }, 'Змінити')),
    () => (tea.photos.length
      ? el('div', { className: 'photos' }, ...tea.photos.map((photo, i) =>
        el('img', { src: photoUrl(photo), alt: `${tea.name}, фото ${i + 1}` })))
      : ''),
    el('h1', {}, tea.name),
    tea.type ? el('p', { className: 'kind' }, cup(tea.type), tea.type) : '',
    tea.rating != null ? el('p', { className: 'big-score' }, String(tea.rating), el('small', {}, ' / 10')) : '',
    tea.effect ? el('p', { className: 'effect' }, tea.effect) : '',
    tea.again ? el('p', { className: 'again' }, 'Спробувати ще') : '',
    tea.review ? el('p', { className: 'review' }, tea.review) : '',
    details.length ? el('dl', {}, ...details.map(([key, label]) =>
      el('div', {}, el('dt', {}, label), el('dd', {}, tea[key])))) : '',
  );
}

async function editScreen(existing) {
  const draftKey = `draft:${existing ? existing.id : 'new'}`;
  const saved = await getMeta(draftKey);
  const tea = saved || (existing ? { ...existing, photos: [...existing.photos] } : {
    id: crypto.randomUUID(), created: Date.now(), type: '', rating: null, effect: '', again: false, photos: [],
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
  const finish = async (hash) => {
    closed = true;
    clearTimeout(timer);
    await dropMeta(draftKey);
    history.replaceState(null, '', hash);
    render();
  };
  const back = existing ? `#/tea/${existing.id}` : '#/';

  const cancel = async () => {
    if (dirty && !(await ask('Закрити без збереження? Зміни зникнуть.', 'Закрити', true))) return;
    finish(back);
  };
  const save = async () => {
    tea.name = tea.name.trim();
    if (!tea.name) { toast('Напиши назву чаю'); nameInput.focus(); return; }
    try {
      await transact('teas', 'readwrite', (s) => s.put(tea));
    } catch {
      toast('Не вдалося зберегти. Перевір вільне місце на iPhone.');
      return;
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    await loadTeas();
    await finish(`#/tea/${tea.id}`);
    toast('Збережено');
  };
  const remove = async () => {
    if (!(await ask(`Видалити «${existing.name}»? Повернути запис можна буде лише з копії.`, 'Видалити', true))) return;
    await transact('teas', 'readwrite', (s) => s.delete(existing.id));
    await loadTeas();
    await finish('#/');
    toast('Видалено');
  };

  const textField = (key, label, placeholder, tag = 'input') => el('label', { className: 'field' },
    el('span', {}, label),
    el(tag, { ...(tag === 'input' && { type: 'text' }), value: tea[key], placeholder, name: key,
      autocomplete: 'off', oninput: (e) => { tea[key] = e.target.value; changed(); } }));

  // Кнопки, з яких обирають одну; повторний дотик знімає вибір
  const choice = (key, empty, options, className, wrap) => {
    const buttons = options.map(({ value, content }) => el('button', { type: 'button', className, onclick: () => {
      tea[key] = tea[key] === value ? empty : value;
      paint();
      changed();
    } }, ...content));
    const paint = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', tea[key] === options[i].value));
    paint();
    return el('div', { className: wrap }, ...buttons);
  };

  const nameField = textField('name', 'Назва', 'Наприклад: Мі Лан Сян Дан Цун');
  const nameInput = nameField.querySelector('input');

  const thumbs = el('div', { className: 'thumbs' });
  const drawThumbs = () => thumbs.replaceChildren(
    ...tea.photos.map((photo, i) => el('div', { className: 'thumb' },
      el('img', { src: photoUrl(photo), alt: `Фото ${i + 1}` }),
      el('button', { type: 'button', 'aria-label': `Прибрати фото ${i + 1}`, onclick: () => {
        tea.photos.splice(i, 1); drawThumbs(); changed();
      } }, el('span', {}, '×')))),
    el('label', { className: 'pick' }, 'Додати фото',
      el('input', { type: 'file', accept: 'image/*', multiple: true, className: 'hidden-input', onchange: async (e) => {
        for (const file of [...e.target.files]) {
          try { tea.photos.push(await shrink(file)); } catch { toast('Це фото не вдалося відкрити'); }
        }
        drawThumbs(); changed();
      } })));

  show(
    el('div', { className: 'bar' },
      el('button', { className: 'link', onclick: cancel }, 'Скасувати'),
      el('button', { className: 'link strong', onclick: save }, 'Зберегти')),
    el('h1', {}, existing ? 'Змінити запис' : 'Новий чай'),
    nameField,
    el('fieldset', { className: 'field' }, el('legend', {}, 'Вид'),
      choice('type', '', TYPES.map((t) => ({ value: t, content: [cup(t), t] })), 'chip', 'chips')),
    el('fieldset', { className: 'field' }, el('legend', {}, 'Оцінка з 10'),
      choice('rating', null, Array.from({ length: 12 }, (_, i) => ({ value: i + 1, content: [String(i + 1)] })), '', 'scale')),
    textField('review', 'Відгук', 'Аромат, смак, післясмак, стан', 'textarea'),
    el('fieldset', { className: 'field' }, el('legend', {}, 'Стан після чаю'),
      choice('effect', '', EFFECTS.map((value) => ({ value, content: [value] })), 'chip', 'chips')),
    el('label', { className: 'field switch' }, 'Спробувати ще',
      el('input', { type: 'checkbox', checked: tea.again, onchange: (e) => { tea.again = e.target.checked; changed(); } })),
    el('fieldset', { className: 'field' }, el('legend', {}, 'Фото'), thumbs),
    ...DETAILS.map((field) => textField(...field)),
    existing ? el('button', { className: 'link danger field', onclick: remove }, 'Видалити запис') : '',
  );
  drawThumbs();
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
    go('#/');
    toast(`Відновлено: ${countTeas(records.length)}`);
  };

  show(
    el('div', { className: 'bar' }, el('button', { className: 'link', onclick: () => go('#/') }, '‹ Мої чаї')),
    el('h1', {}, 'Копія'),
    el('section', { className: 'panel' },
      el('h2', {}, 'Зберегти копію'),
      el('p', { className: 'muted' }, 'Записи є лише на цьому iPhone. Збережи файл у «Файли» → iCloud Drive, щоб не втратити їх.'),
      el('p', {}, last ? `Остання копія: ${new Date(last).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Копії ще не було.'),
      file ? el('button', { className: 'primary', onclick: save }, 'Зберегти копію') : el('p', { className: 'muted' }, 'Спершу додай хоча б один чай.')),
    el('section', { className: 'panel' },
      el('h2', {}, 'Відновити з файлу'),
      el('p', { className: 'muted' }, 'Обери раніше збережений файл. Інші записи залишаться на місці.'),
      el('label', { className: 'secondary pick-file' }, 'Обрати файл',
        el('input', { type: 'file', accept: '.json,application/json', className: 'hidden-input', onchange: restore }))),
  );
}

/* ---------- Запуск ---------- */

function render() {
  const [, screen, id] = location.hash.split('/');
  const tea = id && teas.find((t) => t.id === id);
  onList = false;
  scrollTo(0, 0);
  if (screen === 'new') editScreen();
  else if (screen === 'edit' && tea) editScreen(tea);
  else if (screen === 'tea' && tea) teaScreen(tea);
  else if (screen === 'backup') backupScreen();
  else { listScreen(); scrollTo(0, listScroll); onList = true; }
}

// Список відкривається там, де його залишили
let listScroll = 0;
let onList = false;
history.scrollRestoration = 'manual';
addEventListener('scroll', () => { if (onList) listScroll = scrollY; }, { passive: true });
addEventListener('hashchange', render);

loadTeas().then(render, () => {
  show(el('div', { className: 'empty' }, el('h1', {}, 'Записи не відкрилися'),
    el('p', { className: 'muted' }, 'Закрий застосунок і відкрий його ще раз. У приватному режимі Safari він не працює.')));
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
