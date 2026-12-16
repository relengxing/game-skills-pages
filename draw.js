import { stardust } from './stardust.js';

const $ = id => document.getElementById(id);
const stage = $('stage');
const screen = $('screen');
const colors = ['#d3d8e6','#9ae5df','#a4eda1','#86cfff','#b8a5ff','#f4acff','#ffbf81','#ffe081','#ff99b9','#a1fff1'];
const storageKey = 'game-skills.gifts.v1';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stars = stardust($('particles'));
const format = value => value.toLocaleString('zh-CN');
const valid = id => Number.isInteger(id) && id >= 0 && id < 10000;
const rankOf = id => Math.floor(id / 1000);
const url = new URL('./draw.html', location.href);
let pool, pending, audio, messageTimer;
let current = { view: 'home' };
let filter = { saved: false, grade: '', query: '', limit: 50, top: 0 };

function read() {
  const empty = { total: 0, counts: {}, recent: [], saved: [], fast: false, sound: false };
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (data && Number.isSafeInteger(data.total) && data.counts &&
        data.recent.every(valid) && data.saved.every(valid)) return data;
  } catch { /* The game can also run entirely in memory. */ }
  return empty;
}
let book = read();
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(book)); }
  catch { notify('当前浏览器无法保存，图鉴只在本次打开时可用'); }
}
function notify(text) {
  $('notice').textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(clearNotice, 2500);
}
function clearNotice() {
  clearTimeout(messageTimer);
  $('notice').textContent = '';
}
function settings() {
  $('audio').setAttribute('aria-pressed', book.sound);
  $('audio').setAttribute('aria-label', book.sound ? '关闭音效' : '开启音效');
  $('audio').querySelector('use').setAttribute('href', book.sound ? '#sound' : '#muted');
  $('fast').setAttribute('aria-pressed', book.fast || reduced.matches);
  $('fast').disabled = reduced.matches;
}
function chime(notes) {
  if (!book.sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(() => {});
    notes.forEach((hz, index) => {
      const t = audio.currentTime + index * .078;
      const bell = audio.createOscillator(), gain = audio.createGain();
      bell.frequency.value = hz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.055, t + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, t + .81);
      bell.connect(gain).connect(audio.destination);
      bell.start(t);
      bell.stop(t + .85);
    });
  } catch { book.sound = false; settings(); notify('当前设备不支持音效'); }
}
$('audio').onclick = () => {
  book.sound = !book.sound;
  if (!book.sound) audio?.suspend().catch(() => {});
  chime([523,784]);
  settings(); save();
};
$('fast').onclick = () => { book.fast = !book.fast; settings(); save(); };
reduced.addEventListener('change', settings);
settings();

// Reject the short tail, so even the rarest profile has its advertised odds.
function random1000() {
  const v = new Uint32Array(1);
  do { crypto.getRandomValues(v); } while (v[0] >= 4294967000);
  return v[0] % 1000;
}
function roll() {
  let n = random1000(), rank = 0;
  while (n >= pool.weights[rank]) n -= pool.weights[rank++];
  return rank * 1000 + random1000();
}
function talent(id) {
  const [name, motif, ...indices] = pool.profiles[id];
  const rank = rankOf(id);
  const theme = Math.floor(id / 100) % 10;
  return { name, rank, theme, grade: pool.grades[rank], label: pool.themes[theme],
    skills: indices.map(i => pool.skills[i].map(s => s.replaceAll('{物}', motif))) };
}
function draw(count) {
  if (!pool || pending) return;
  clearNotice();
  const ids = Array.from({ length: count }, roll);
  const fresh = ids.map(id => {
    const isNew = !book.counts[id];
    book.counts[id] = (book.counts[id] || 0) + 1;
    return isNew;
  });
  const rank = rankOf(Math.max(...ids));
  book.total += count;
  book.recent = [...new Set([...ids, ...book.recent])];
  save();
  pending = { state: { view: count === 1 ? 'single' : 'batch', ids, fresh, index: 0 }, rank };
  if (book.fast || reduced.matches) {
    finish(false);
    return;
  }
  $('home').hidden = false;
  screen.hidden = true;
  stage.dataset.view = 'home';
  stage.style.setProperty('--accent', colors[rank]);
  stage.classList.add('drawing');
  $('skip').hidden = false;
  $('skip').focus({ preventScroll: true });
  stars.summon(colors[rank], rank >= 6);
  chime([220,330,440,554,660]);
  pending.timer = setTimeout(() => {
    stars.reveal(colors[rank], rank >= 6);
    if (rank < 6) return finish(true);
    $('deck').hidden = true;
    $('ascend').querySelector('strong').textContent = pool.grades[rank];
    $('ascend').hidden = false;
    chime([392, 523, 784, 988]);
    pending.timer = setTimeout(() => finish(true), 820);
  }, 1080);
}
function endAnimation() {
  clearTimeout(pending?.timer);
  pending = null;
  $('ascend').hidden = true;
  $('deck').hidden = false;
  stage.classList.remove('drawing');
  $('skip').hidden = true;
}
function finish(animate) {
  if (!pending) return;
  const { state, rank } = pending;
  endAnimation();
  chime(rank >= 6 ? [523,659,784,1047,1319,1568] : [392,494,587,784]);
  if (!animate) stars.settle();
  if (current.shared) history.replaceState({ view: 'home' }, '', url.href);
  visit(state, current.drawn, animate);
}
$('one').onclick = $('deck').onclick = () => draw(1);
$('ten').onclick = () => draw(10);
$('skip').onclick = () => finish(false);

function make(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}
function button(cls, text, click, symbol) {
  const b = make('button', cls, text);
  if (symbol) b.prepend(icon(symbol));
  b.onclick = click;
  return b;
}
function sigil(theme) {
  const emblem = make('span', 'sigil');
  emblem.style.setProperty('--i', theme);
  emblem.setAttribute('aria-hidden', 'true');
  return emblem;
}
function tile(id, isNew, click) {
  const rank = rankOf(id);
  const el = button('tile', '', click);
  el.style.setProperty('--tone', colors[rank]);
  el.append(sigil(Math.floor(id / 100) % 10));
  const info = make('span', 'tile-info');
  const top = make('span', 'tile-top');
  top.append(make('strong', '', pool.grades[rank]));
  if (isNew) top.append(make('small', 'new', '初获'));
  if (book.saved.includes(id)) top.append(icon('star'));
  info.append(top, make('span', 'tile-name', pool.profiles[id][0]));
  el.append(info);
  if (rank >= 6) el.classList.add('rare');
  return el;
}
function batch() {
  const { ids, fresh } = current;
  const panel = make('div', 'spread');
  panel.append(make('h2', '', '十连结果'),
    make('p', 'count', '新发现 ' + fresh.filter(Boolean).length + ' 种天赋　·　轻触查看技能'));
  const grid = make('div', 'grid');
  ids.forEach((id, i) => {
    const card = tile(id, fresh[i], () => {
      visit({ ...current, view: 'single', from: 'batch', index: i });
    });
    card.style.setProperty('--delay', i * 58 + 'ms');
    grid.append(card);
  });
  panel.append(grid);
  screen.append(panel);
}
async function share(id, entry) {
  const link = url.href + '#gift=' + id;
  const text = '游戏入侵百科 · ' + entry.grade + ' 级神赐天赋「' + entry.name + '」';
  try {
    if (navigator.share) await navigator.share({ title: '神赐天赋', text, url: link });
    else {
      await navigator.clipboard.writeText(text + '\n' + link);
      notify('天赋链接已复制');
    }
  } catch (e) {
    if (e.name !== 'AbortError') window.prompt('复制天赋链接', link);
  }
}
function single() {
  const { ids, index, fresh, from, shared } = current;
  const id = ids[index], entry = talent(id);
  const card = make('article', 'profile');
  card.style.setProperty('--accent', colors[entry.rank]);
  const top = make('div', 'profile-top');
  const mark = make('div', 'crest');
  mark.append(sigil(entry.theme));
  const grade = make('div', 'grade');
  grade.append(make('strong', '', entry.grade), make('span', '', '神赐天赋'));
  if (!from && fresh?.[index]) grade.append(make('small', 'new', '初获'));
  const meta = make('div', 'meta');
  meta.append(grade, make('h2', '', entry.name));
  top.append(mark, meta);
  const desc = make('div', 'profile-sub');
  desc.append(make('span', '', entry.label + '　·　原创娱乐'));
  const favorite = button('favorite', '', () => {
    const had = book.saved.includes(id);
    book.saved = had ? book.saved.filter(v => v !== id) : [id, ...book.saved];
    save();
    markFavorite();
    notify(had ? '已取消收藏' : '已收藏到我的图鉴');
  }, 'star');
  function markFavorite() {
    const saved = book.saved.includes(id);
    favorite.setAttribute('aria-pressed', saved);
    favorite.setAttribute('aria-label', saved ? '取消收藏' : '收藏天赋');
  }
  markFavorite();
  const send = button('share', '分享', () => share(id, entry), 'share');
  if (shared) desc.append(make('small', '', '分享预览'));
  if (book.counts[id]) desc.append(favorite);
  desc.append(send);
  card.append(top, desc);
  const labels = ['被动','主动','天赋','专属'];
  // Lead with the distinctive RPG ability, then the thematic gift and everyday uses.
  for (const n of [3,2,1,0]) {
    const [title, effect] = entry.skills[n];
    const section = make('section', 'skill');
    const heading = make('h3');
    heading.append(make('small', '', labels[n]), document.createTextNode(title));
    section.append(heading, make('p', '', effect));
    card.append(section);
  }
  screen.append(card);
  if (from === 'batch') {
    const pager = make('div', 'pager');
    const move = delta => visit({ ...current, index: (index + delta + ids.length) % ids.length }, true);
    pager.append(button('', '上一张', () => move(-1)), make('span', '', (index + 1) + ' / ' + ids.length),
      button('', '下一张', () => move(1)));
    screen.prepend(pager);
    let start;
    card.ontouchstart = event => { start = event.touches.length === 1 ? event.touches[0] : null; };
    card.ontouchend = event => {
      if (!start || event.touches.length) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
      if (Math.abs(dx) > Math.max(60, Math.abs(dy) * 2)) move(dx > 0 ? -1 : 1);
    };
  }
}

function collection() {
  const panel = make('div', 'album');
  panel.append(make('h2', '', '我的图鉴'), make('p', 'count',
    '已发现 ' + format(book.recent.length) + ' / 10,000　·　累计抽取 ' + format(book.total) + ' 次'));
  const controls = make('div', 'filters');
  const all = button('', '最近获得', () => switchList(false));
  const saved = button('', '收藏 ' + book.saved.length, () => switchList(true), 'star');
  const grade = make('select');
  grade.setAttribute('aria-label', '筛选等级');
  grade.add(new Option('全部等级', ''));
  pool.grades.forEach((g, i) => grade.add(new Option(g + ' 级', i)));
  grade.value = filter.grade;
  grade.onchange = () => { filter.grade = grade.value; refresh(); };
  const search = make('input');
  search.type = 'search';
  search.placeholder = '搜索已获得的天赋、技能或效果';
  search.setAttribute('aria-label', search.placeholder);
  search.value = filter.query;
  search.oninput = () => { filter.query = search.value; refresh(); };
  controls.append(all, saved, grade, search);
  const grid = make('div', 'grid');
  const more = button('more', '查看更多', () => { filter.limit += 50; update(); });
  function switchList(saved) { filter.saved = saved; refresh(); }
  function refresh() { filter.limit = 50; update(); screen.scrollTop = 0; }
  function update() {
    const q = filter.query.trim().toLowerCase();
    const list = (filter.saved ? book.saved : book.recent).filter(id => {
      if (filter.grade && String(rankOf(id)) !== filter.grade) return false;
      if (!q) return true;
      const t = talent(id);
      return [t.name, t.label, ...t.skills.flat()].join(' ').toLowerCase().includes(q);
    });
    all.setAttribute('aria-pressed', !filter.saved);
    saved.setAttribute('aria-pressed', filter.saved);
    more.hidden = list.length <= filter.limit;
    grid.replaceChildren();
    for (const id of list.slice(0, filter.limit)) {
      grid.append(tile(id, false, () => {
        filter.top = screen.scrollTop;
        visit({ view: 'single', ids: [id], index: 0, from: 'album' });
      }));
    }
    if (!list.length) {
      const empty = make('div', 'empty');
      empty.append(icon(filter.saved ? 'star' : 'book'));
      empty.append(make('p', '', filter.grade || q ? '没有符合条件的天赋' :
        filter.saved ? '点亮天赋卡上的星星，就能在这里找到它。' : '第一次抽到的天赋，会收在这里。'));
      empty.append(button('', '去抽取', home));
      grid.append(empty);
    }
  }
  update();
  panel.append(controls, grid, more);
  screen.append(panel);
  screen.scrollTop = filter.top;
}
function home() {
  filter.top = 0;
  visit({view:'home'}, true);
}
function visit(state, replace = false, animate = false) {
  const derived = state.view === 'single' && (state.shared || state.from);
  state.drawn = state.view === 'batch' || (state.view === 'single' && !derived);
  state.back = state.view !== 'home' && (!replace || current.back);
  history[replace ? 'replaceState' : 'pushState'](state, '', url.href);
  render(state, animate);
}
function render(state, animate = false) {
  current = state;
  const view = current.view;
  stage.dataset.view = view;
  stage.classList.toggle('reveal', animate);
  const rank = view === 'single' ? rankOf(current.ids[current.index]) : view === 'batch' ? rankOf(Math.max(...current.ids)) : 7;
  stage.style.setProperty('--accent', colors[rank]);
  stage.classList.toggle('legend', rank >= 6 && view !== 'home' && view !== 'album');
  $('return').querySelector('span').textContent = view === 'home' ? '百科' :
    state.from === 'batch' ? '十连结果' : state.from === 'album' ? '图鉴' : state.back && view === 'album' ? '返回' : '抽取';
  $('collection').hidden = view === 'album' || state.from === 'album';
  $('home').hidden = view !== 'home';
  screen.hidden = view === 'home';
  $('controls').hidden = view === 'album' || !!state.from;
  $('one').querySelector('span').textContent = state.drawn ? '再抽一次' : '抽取一次';
  screen.replaceChildren();
  if (view === 'single') single();
  if (view === 'batch') batch();
  if (view === 'album') collection();
  if (view !== 'album') screen.scrollTop = 0;
  screen.setAttribute('aria-label', view === 'album' ? '我的图鉴' : '抽取结果');
  const title = screen.querySelector('h2');
  if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
}
$('return').onclick = event => {
  if (current.view === 'home') return;
  event.preventDefault();
  if (current.back) history.back();
  else home();
};
$('collection').onclick = () => {
  if (!pool) return;
  filter = { saved: false, grade: '', query: '', top: 0, limit: 50 };
  visit({ view: 'album' });
};
function route() {
  if (!pool) return;
  clearNotice();
  endAnimation();
  stars.settle();
  const match = /^#gift=(\d{1,4})$/.exec(location.hash);
  if (match) render({ view: 'single', ids: [Number(match[1])], index: 0, shared: true });
  else render(history.state?.view ? history.state : { view: 'home' });
}
window.addEventListener('popstate', route);
window.addEventListener('hashchange', route);
window.addEventListener('storage', e => {
  if (e.key !== storageKey) return;
  book = read();
  settings();
  if (pool && !pending && current.view === 'album') {
    filter.top = screen.scrollTop;
    render(current);
  }
});
$('odds').onclick = () => { if (pool) $('guide').showModal(); };
$('dismiss').onclick = () => $('guide').close();
$('guide').onclick = e => { if (e.target === $('guide') && e.clientY < $('guide').getBoundingClientRect().top) $('guide').close(); };
function ready(data) {
  pool = data;
  pool.grades.forEach((grade, rank) => {
    const row = make('div');
    row.style.setProperty('--tone', colors[rank]);
    row.append(make('strong', '', grade), make('span', '', pool.weights[rank] / 10 + '%'));
    $('weights').append(row);
  });
  $('loading').hidden = true;
  for (const id of ['one','ten','deck','collection','odds']) $(id).disabled = false;
  route();
}
async function loadPool() {
  for (const id of ['one','ten','deck','collection','odds']) $(id).disabled = true;
  $('loading').textContent = '天赋加载中…';
  try {
    const res = await fetch('./gifts.json');
    if (!res.ok) throw new Error('pool');
    ready(await res.json());
  } catch {
    $('loading').textContent = '天赋暂时无法载入';
    $('loading').append(button('', '重试', loadPool));
  }
}
loadPool();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
