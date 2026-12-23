import { parseLessons } from './parse-lessons.js';
import { VERSION } from './version.js';

const CHECKLIST_ID = 14;
const PLAN_ID = 15;
// Which lessons each day of the 7-day plan covers.
const DAY_LESSONS = { 1: [1, 2], 2: [3, 4], 3: [5], 4: [7], 5: [8, 9], 6: [10, 11], 7: [13] };

const view = document.getElementById('view');
const toastBox = document.getElementById('toast');
let sections = [];
let installEvent = null;
let newVersion = null;

/* ---------- saved state ---------- */
const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem('pse:' + name)) ?? fallback; } catch { return fallback; }
};
const save = (name, value) => {
  try { localStorage.setItem('pse:' + name, JSON.stringify(value)); } catch { toast('Không lưu được tiến độ trên máy này.'); }
};
// Keyed by the sentence itself: a sentence learned in a lesson is also ticked in the checklist.
const keyOf = (p) => p.en.toLowerCase();
const known = new Set(load('known', []));
const doneDays = new Set(load('days', []));
let slow = load('slow', false);
let hide = load('hide', 'none');
let askIn = load('askIn', 'vi');

const setKnown = (p, on) => {
  on ? known.add(keyOf(p)) : known.delete(keyOf(p));
  save('known', [...known]);
};

/* ---------- helpers ---------- */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

let toastTimer;
function toast(text) {
  toastBox.textContent = text;
  toastBox.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.remove('on'), 3500);
}

const phrasesOf = (s) => {
  const seen = new Map();
  for (const p of s.groups.flatMap((g) => g.phrases)) if (!seen.has(keyOf(p))) seen.set(keyOf(p), p);
  return [...seen.values()];
};
const lessons = () => sections.filter((s) => phrasesOf(s).length);
const byId = (id) => lessons().find((s) => s.id === Number(id));
const allPhrases = () => phrasesOf({ groups: lessons().flatMap((s) => s.groups) });
const countKnown = (list) => list.filter((p) => known.has(keyOf(p))).length;

/* ---------- speech ---------- */
const synth = window.speechSynthesis;
let playing = 0;

function englishVoice() {
  const voices = synth.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
  return voices.find((v) => /en[-_]US/i.test(v.lang)) || voices[0];
}
function stopSpeech() {
  playing++;
  synth?.cancel();
  document.querySelectorAll('.speaking').forEach((n) => n.classList.remove('speaking'));
}
function speak(items) {
  if (!synth) return toast('Trình duyệt này không hỗ trợ đọc tiếng Anh.');
  stopSpeech();
  const run = playing;
  const next = (i) => {
    if (i >= items.length || run !== playing) return;
    const { text, node } = items[i];
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    const voice = englishVoice();
    if (voice) u.voice = voice;
    u.rate = slow ? 0.6 : 0.92;
    node?.classList.add('speaking');
    if (items.length > 1) node?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    u.onend = () => { node?.classList.remove('speaking'); next(i + 1); };
    u.onerror = (e) => {
      node?.classList.remove('speaking');
      if (run === playing && !['interrupted', 'canceled'].includes(e.error)) {
        toast('Không phát được giọng đọc. Kiểm tra giọng tiếng Anh trong cài đặt máy.');
      }
    };
    synth.speak(u);
  };
  next(0);
}

/* ---------- shared controls ---------- */
function segmented(label, options, current, onPick) {
  const box = el('div', { class: 'seg', role: 'group', 'aria-label': label });
  for (const [value, text] of options) {
    box.append(el('button', {
      type: 'button', 'aria-pressed': String(value === current),
      onclick: (e) => {
        box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
        onPick(value);
      },
    }, text));
  }
  return box;
}
const speedControl = () => segmented('Tốc độ đọc', [[false, 'Đọc thường'], [true, 'Đọc chậm']], slow, (v) => { slow = v; save('slow', v); });

const bar = (done, total) => el('span', { class: 'bar', 'aria-hidden': 'true' },
  el('span', { style: `width:${total ? (done / total) * 100 : 0}%` }));

/* ---------- updates ---------- */
async function checkVersion() {
  try {
    const res = await fetch('version.js', { cache: 'no-store' });
    const latest = res.ok && (await res.text()).match(/VERSION = '([\d.]+)'/)?.[1];
    if (!latest || latest === VERSION || latest === newVersion) return;
    newVersion = latest;
    if (onHome()) render();
  } catch { /* offline: keep using the saved version */ }
}
async function applyUpdate(e) {
  const button = e.currentTarget;
  button.disabled = true;
  button.textContent = 'Đang cập nhật…';
  try {
    const name = (await caches.keys()).find((k) => k.startsWith('phone-sales-english-'));
    if (name) {
      const cache = await caches.open(name);
      // Download everything first, so a dropped connection never leaves a mix of two versions.
      const files = await Promise.all((await cache.keys()).map(async ({ url }) => {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
        return [url, res];
      }));
      await Promise.all(files.map(([url, res]) => cache.put(url, res)));
    }
    location.reload();
  } catch (err) {
    console.error(err);
    button.disabled = false;
    button.textContent = 'Cập nhật';
    toast('Chưa cập nhật được. Kiểm tra mạng rồi thử lại.');
  }
}

/* ---------- screens ---------- */
function updateCard() {
  return newVersion && el('div', { class: 'install' },
    el('p', {}, `Có bản mới ${newVersion}`),
    el('button', { class: 'primary', type: 'button', onclick: applyUpdate }, 'Cập nhật'));
}
function installCard() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
  if (installEvent) {
    return el('div', { class: 'install' },
      el('p', {}, 'Cài app vào máy để mở cho nhanh, mất mạng vẫn học được.'),
      el('button', {
        class: 'primary', type: 'button',
        onclick: async () => { const ev = installEvent; installEvent = null; await ev.prompt(); render(); },
      }, 'Cài app'));
  }
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) {
    return el('div', { class: 'install' },
      el('p', {}, 'Mở bằng Safari, bấm Chia sẻ, chọn “Thêm vào MH chính” để mở như app.'));
  }
  return null;
}

function homeScreen() {
  const all = allPhrases();
  const done = countKnown(all);
  const list = el('ol', { class: 'lessons' });
  // The must-know checklist goes first: it is what a new employee needs most.
  const ordered = [...lessons()].sort((a, b) => (b.id === CHECKLIST_ID) - (a.id === CHECKLIST_ID));
  for (const s of ordered) {
    const ps = phrasesOf(s);
    const k = countKnown(ps);
    const top = s.id === CHECKLIST_ID;
    list.append(el('li', {}, el('a', { href: `#/bai/${s.id}`, class: top ? 'top' : '' },
      el('span', { class: 'name' }, s.title),
      el('span', { class: 'count' }, `${k}/${ps.length}`),
      bar(k, ps.length))));
  }
  return [
    el('header', { class: 'home' },
      el('h1', {}, 'Tiếng Anh cho nhân viên bán điện thoại'),
      el('p', { class: 'muted' }, `Đã thuộc ${done}/${all.length} câu`),
      bar(done, all.length)),
    updateCard(), installCard(), list,
    el('p', { class: 'version' }, `Phiên bản ${VERSION}`),
  ];
}

function phraseRow(p) {
  const row = el('li', { class: 'phrase' + (p.role ? (p.role === 'Khách' ? ' guest' : ' staff') : '') });
  const reveal = (e) => e.currentTarget.classList.add('shown');
  const tick = el('button', {
    class: 'tick', type: 'button', 'aria-pressed': String(known.has(keyOf(p))), 'aria-label': `Đã thuộc: ${p.en}`,
    onclick: () => {
      const on = !known.has(keyOf(p));
      setKnown(p, on);
      tick.setAttribute('aria-pressed', String(on));
    },
  }, '✓');
  row.append(
    el('button', { class: 'say', type: 'button', 'aria-label': `Nghe: ${p.en}`, onclick: () => speak([{ text: p.en, node: row }]) }, icon()),
    el('div', { class: 'text' },
      p.role && el('span', { class: 'role' }, p.role),
      el('p', { class: 'en', lang: 'en', onclick: reveal }, p.en),
      el('p', { class: 'vi', onclick: reveal }, p.vi)),
    tick);
  return row;
}
function icon() {
  const t = document.createElement('template');
  t.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16.5 8.8a4.5 4.5 0 0 1 0 6.4M19 6.3a8 8 0 0 1 0 11.4"/></svg>';
  return t.content.firstChild;
}

function lessonScreen(id) {
  const s = byId(id);
  if (!s) return homeScreen();
  const body = el('div', { class: `phrases hide-${hide}` + (s.id === 13 ? ' chat' : '') });
  const rows = [];
  for (const g of s.groups) {
    if (!g.phrases.length) continue;
    if (g.title) body.append(el('h2', {}, g.title));
    body.append(el('ul', {}, ...g.phrases.map((p) => {
      const node = phraseRow(p);
      rows.push({ text: p.en, node });
      return node;
    })));
  }
  const playAll = el('button', { type: 'button', onclick: () => {
    if (synth?.speaking) stopSpeech(); else speak(rows);
  } }, 'Nghe / Dừng');
  return [
    el('a', { class: 'back', href: '#/' }, '‹ Bài học'),
    el('h1', {}, s.title),
    el('div', { class: 'tools' },
      segmented('Che chữ để tự nhớ', [['none', 'Hiện hết'], ['en', 'Che tiếng Anh'], ['vi', 'Che tiếng Việt']], hide, (v) => {
        hide = v; save('hide', v);
        body.className = body.className.replace(/hide-\w+/, `hide-${v}`);
        body.querySelectorAll('.shown').forEach((n) => n.classList.remove('shown'));
      }),
      speedControl()),
    el('div', { class: 'actions' }, playAll, el('a', { class: 'primary', href: `#/the/${s.id}` }, 'Ôn bài này')),
    body,
    ...s.notes.map((n) => el('p', { class: 'note' }, n)),
  ];
}

function cardScreen(id) {
  const s = byId(id);
  const source = s ? phrasesOf(s) : allPhrases();
  const stage = el('div', { class: 'stage' });
  let queue = [];

  const start = (includeKnown) => {
    queue = source.filter((p) => includeKnown || !known.has(keyOf(p)));
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    show();
  };
  const show = () => {
    stopSpeech();
    const p = queue[0];
    if (!p) {
      stage.replaceChildren(el('div', { class: 'finish' },
        el('h2', {}, 'Thuộc hết rồi!'),
        el('button', { class: 'primary', type: 'button', onclick: () => start(true) }, 'Ôn lại từ đầu')));
      return;
    }
    const front = askIn === 'vi' ? p.vi : p.en;
    const back = askIn === 'vi' ? p.en : p.vi;
    const answer = el('div', { class: 'answer', hidden: true, lang: askIn === 'vi' ? 'en' : 'vi' }, back);
    const flip = el('button', { class: 'primary', type: 'button', onclick: () => {
      answer.hidden = false;
      controls.replaceChildren(
        el('button', { type: 'button', onclick: () => { setKnown(p, false); queue.push(queue.shift()); show(); } }, 'Chưa thuộc'),
        el('button', { class: 'primary', type: 'button', onclick: () => { setKnown(p, true); queue.shift(); show(); } }, 'Đã thuộc'));
      sayBtn.hidden = false;
      if (askIn === 'vi') speak([{ text: p.en }]);
    } }, 'Xem đáp án');
    const controls = el('div', { class: 'actions' }, flip);
    const sayBtn = el('button', { class: 'say', type: 'button', 'aria-label': 'Nghe câu tiếng Anh', hidden: askIn === 'vi', onclick: () => speak([{ text: p.en }]) }, icon());
    stage.replaceChildren(
      el('p', { class: 'muted' }, `Còn ${queue.length} câu`),
      el('div', { class: 'card' },
        el('p', { class: 'hint' }, askIn === 'vi' ? 'Câu này tiếng Anh nói sao?' : 'Câu này nghĩa là gì?'),
        el('div', { class: 'ask', lang: askIn }, front), answer, sayBtn),
      controls);
  };

  const picker = el('select', { 'aria-label': 'Chọn bài', onchange: (e) => { location.hash = e.target.value ? `#/the/${e.target.value}` : '#/the'; } },
    el('option', { value: '' }, 'Tất cả các bài'),
    ...lessons().map((x) => el('option', { value: x.id, selected: s?.id === x.id }, x.title)));
  start(false);
  return [
    el('h1', {}, 'Ôn tập'), picker,
    el('div', { class: 'tools' },
      segmented('Chiều hỏi', [['vi', 'Việt → Anh'], ['en', 'Anh → Việt']], askIn, (v) => { askIn = v; save('askIn', v); show(); }),
      speedControl()),
    stage,
  ];
}

function planScreen() {
  const plan = sections.find((s) => s.id === PLAN_ID);
  return [
    el('h1', {}, plan.title),
    el('ol', { class: 'days' }, ...plan.days.map((d) => {
      const tick = el('button', {
        class: 'tick', type: 'button', 'aria-label': `Đã học xong ngày ${d.day}`, 'aria-pressed': String(doneDays.has(d.day)),
        onclick: () => {
          doneDays.has(d.day) ? doneDays.delete(d.day) : doneDays.add(d.day);
          save('days', [...doneDays]);
          tick.setAttribute('aria-pressed', String(doneDays.has(d.day)));
        },
      }, '✓');
      return el('li', {},
        el('div', { class: 'text' },
          el('h2', {}, `Ngày ${d.day}`), el('p', {}, d.text),
          el('p', { class: 'links' }, ...(DAY_LESSONS[d.day] || []).map(byId).filter(Boolean)
            .map((s) => el('a', { href: `#/bai/${s.id}` }, s.title)))),
        tick);
    })),
    ...plan.notes.map((n) => el('p', { class: 'note' }, n)),
  ];
}

/* ---------- routing ---------- */
const onHome = () => sections.length > 0 && ['', '#/'].includes(location.hash);
function render() {
  stopSpeech();
  const [, page = '', id] = location.hash.split('/');
  const screen = { bai: () => lessonScreen(id), the: () => cardScreen(id), 'lo-trinh': planScreen }[page] || homeScreen;
  view.replaceChildren(...screen().filter(Boolean));
  const tab = page === 'the' ? '#/the' : page === 'lo-trinh' ? '#/lo-trinh' : '#/';
  document.querySelectorAll('#tabs a').forEach((a) =>
    a.getAttribute('href') === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, 0);
}

window.addEventListener('hashchange', render);
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  if (onHome()) render();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeech(); else checkVersion(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

try {
  const res = await fetch('content/lessons.md');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  sections = parseLessons(await res.text());
  render();
  checkVersion();
} catch (err) {
  console.error(err);
  view.replaceChildren(el('p', {}, 'Chưa tải được bài học. Kiểm tra mạng rồi mở lại app.'));
}
