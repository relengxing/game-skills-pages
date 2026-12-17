import { stardust } from './stardust.js';

const $ = id => document.getElementById(id);
const stage = $('stage');
const screen = $('screen');
const reader = make('div', 'reader');
const colors = ['#d3d8e6','#9ae5df','#a4eda1','#86cfff','#b8a5ff','#f4acff','#ffbf81','#ffe081','#ff99b9','#a1fff1'];
const storageKey = 'game-skills.gifts.v2';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stars = stardust($('particles'));
const format = value => value.toLocaleString('zh-CN');
const archived = id => Number.isInteger(id) && id >= 0 && id < 10000;
const valid = id => Number.isSafeInteger(id) && (archived(id) || !!pool?.profiles[id]);
const rankOf = id => archived(id) ? Math.floor(id / 1000) : pool.profiles[id].rank;
const bestRank = ids => Math.max(...ids.map(rankOf));
const url = new URL('./draw.html', location.href);
let pool, pending, audio, messageTimer, archive, archiveRequest;
let current = { view: 'home' };
let filter = { saved: false, grade: '', query: '', limit: 50, top: 0 };

function read() {
  const empty = { total: 0, counts: {}, recent: [], saved: [], fast: false, sound: false };
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? localStorage.getItem('game-skills.gifts.v1'));
    if (data && Number.isSafeInteger(data.total) && data.counts) {
      data.recent = data.recent.filter(valid);
      data.saved = data.saved.filter(valid);
      return data;
    }
  } catch { /* The game can also run entirely in memory. */ }
  return empty;
}
let book;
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
reduced.addEventListener('change', () => { if (book) settings(); });

// Reject the short tail, so even the rarest profile has its advertised odds.
function randomIndex(length) {
  const v = new Uint32Array(1);
  const limit = Math.floor(2 ** 32 / length) * length;
  do { crypto.getRandomValues(v); } while (v[0] >= limit);
  return v[0] % length;
}
function roll(drawn) {
  let n = randomIndex(1000), rank = 0;
  while (n >= pool.weights[rank]) n -= pool.weights[rank++];
  const choices = pool.tiers[rank].filter(id => !drawn.includes(id));
  return choices[randomIndex(choices.length)];
}
function talent(id) {
  if (!archived(id)) {
    const entry = pool.profiles[id];
    return { ...entry, grade: pool.grades[entry.rank], label: pool.themes[entry.theme] };
  }
  // Read-only old shares and previously owned cards. Never eligible for roll().
  const [name, motif, ...indices] = archive.profiles[id];
  const rank = rankOf(id);
  const theme = Math.floor(id / 100) % 10;
  const labels = ['被动','主动','天赋','专属'];
  return { name, rank, theme, grade: archive.grades[rank], label: '旧版留存',
    skills: [3,2,1,0].map(i => [labels[i], ...archive.skills[indices[i]].map(s => s.replaceAll('{物}', motif))]) };
}
function draw(count) {
  if (!pool || pending) return;
  clearNotice();
  const ids = [];
  while (ids.length < count) ids.push(roll(ids));
  const fresh = ids.map(id => {
    const isNew = !book.counts[id];
    book.counts[id] = (book.counts[id] || 0) + 1;
    return isNew;
  });
  const rank = bestRank(ids);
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
  const { rank, theme, name } = talent(id);
  const el = button('tile', '', click);
  el.style.setProperty('--tone', colors[rank]);
  el.append(sigil(theme));
  const info = make('span', 'tile-info');
  const top = make('span', 'tile-top');
  top.append(make('strong', '', pool.grades[rank]));
  if (isNew) top.append(make('small', 'new', '初获'));
  if (book.saved.includes(id)) top.append(icon('star'));
  info.append(top, make('span', 'tile-name', name));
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
  // A different document URL survives an upgrade of a tab still running v1.
  const link = url.href + '?gift=' + id;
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
// The narrow thumb is a position indicator only. Native scrolling owns the gesture.
function syncReaderScroll() {
  if (screen.hidden || !reader.isConnected) return;
  const height = screen.clientHeight, range = screen.scrollHeight - height;
  const size = range > 1 ? Math.min(110, height * height / screen.scrollHeight) : 0;
  const progress = range > 0 ? Math.min(1, Math.max(0, screen.scrollTop / range)) : 0;
  const space = $('space');
  space.style.setProperty('--thumb-size', size + 'px');
  space.style.setProperty('--thumb-top', (height - size) * progress + 'px');
}
screen.addEventListener('scroll', syncReaderScroll, { passive: true });
if (window.ResizeObserver) {
  const observer = new ResizeObserver(syncReaderScroll);
  observer.observe(screen);
  observer.observe(reader);
} else {
  window.addEventListener('resize', syncReaderScroll);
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
  if (entry.intro) card.append(make('p', 'gift-intro', entry.intro));
  for (const [kind, title, effect] of entry.skills) {
    const section = make('section', 'skill');
    const heading = make('h3');
    heading.append(make('small', '', kind), document.createTextNode(title));
    section.append(heading, make('p', '', effect));
    card.append(section);
  }
  reader.replaceChildren(card);
  screen.append(reader);
  if (from === 'batch') {
    const pager = make('div', 'pager');
    const move = delta => visit({ ...current, index: (index + delta + ids.length) % ids.length }, true);
    pager.append(button('', '上一张', () => move(-1)), make('span', '', (index + 1) + ' / ' + ids.length),
      button('', '下一张', () => move(1)));
    reader.prepend(pager);
    let start;
    card.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    card.addEventListener('touchend', event => {
      if (!start || event.touches.length) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
      if (Math.abs(dx) > Math.max(60, Math.abs(dy) * 2)) move(dx > 0 ? -1 : 1);
    }, { passive: true });
  }
}

function collection() {
  const panel = make('div', 'album');
  const old = book.recent.filter(archived);
  const activeCount = book.recent.length - old.length;
  const isListed = id => archived(id) === !!filter.archive;
  panel.append(make('h2', '', filter.archive ? '旧版留存' : '我的图鉴'), make('p', 'count',
    filter.archive ? '保留之前获得的天赋，已退出抽取池' :
    '已发现 ' + format(activeCount) + ' / ' + format(pool.size) + '　·　累计抽取 ' + format(book.total) + ' 次'));
  if (old.length) {
    panel.append(button('archive', filter.archive ? '返回新版图鉴' : '旧版留存 · ' + format(old.length), () => {
      filter = { archive: !filter.archive, saved: false, grade: '', query: '', top: 0, limit: 50 };
      render(current);
    }));
  }
  const controls = make('div', 'filters');
  const all = button('', '最近获得', () => switchList(false));
  const saved = button('', '收藏 ' + book.saved.filter(isListed).length, () => switchList(true), 'star');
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
      if (!isListed(id)) return false;
      if (filter.grade && String(rankOf(id)) !== filter.grade) return false;
      if (!q) return true;
      const t = talent(id);
      return [t.name, t.label, t.intro, ...t.skills.flat()].join(' ').toLowerCase().includes(q);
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
async function showArchive(state) {
  screen.hidden = true;
  $('loading').textContent = '正在读取旧版留存…';
  $('loading').hidden = false;
  try {
    archiveRequest ??= fetchData('gifts-v1.json');
    archive = await archiveRequest;
    if (current === state) render(state);
  } catch {
    archiveRequest = null;
    if (current !== state) return;
    filter.archive = false;
    home();
    notify('暂时读不到旧版留存，请联网后重试');
  }
}
function render(state, animate = false) {
  current = state;
  const view = current.view;
  if (!archive && (state.ids?.some(archived) || (view === 'album' && filter.archive))) {
    showArchive(state);
    return;
  }
  $('loading').hidden = true;
  stage.dataset.view = view;
  stage.classList.toggle('reveal', animate);
  const rank = view === 'single' ? rankOf(current.ids[current.index]) : view === 'batch' ? bestRank(current.ids) : 7;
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
  if (view === 'single') syncReaderScroll();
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
  // V1 links use a fragment. Ignore unrelated URL query parameters.
  const gift = new URLSearchParams(location.hash.slice(1) || location.search).get('gift');
  const state = history.state;
  if (/^\d{1,13}$/.test(gift) && valid(Number(gift))) {
    render({ view: 'single', ids: [Number(gift)], index: 0, shared: true });
  } else if (!gift && state?.view && (!state.ids || state.ids.every(valid))) {
    render(state);
  } else {
    render({ view: 'home' });
    if (gift) notify('这张天赋卡暂时找不到');
  }
}
window.addEventListener('popstate', route);
window.addEventListener('hashchange', route);
window.addEventListener('storage', e => {
  if (e.key !== storageKey || !pool) return;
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
  book = read();
  settings();
  pool.size = Object.keys(pool.profiles).length;
  $('pool-size').textContent = '原创娱乐 · ' + format(pool.size) + ' 套天赋';
  $('weights').replaceChildren();
  pool.grades.forEach((grade, rank) => {
    const row = make('div');
    row.style.setProperty('--tone', colors[rank]);
    row.append(make('strong', '', grade), make('small', '', pool.tiers[rank].length + ' 套'),
      make('span', '', pool.weights[rank] / 10 + '%'));
    $('weights').append(row);
  });
  for (const id of ['one','ten','deck','collection','odds','audio']) $(id).disabled = false;
  route();
}
async function fetchData(file) {
  const response = await fetch('./' + file);
  if (!response.ok) throw new Error(file);
  return response.json();
}
async function loadPool() {
  for (const id of ['one','ten','deck','collection','odds','audio','fast']) $(id).disabled = true;
  $('loading').textContent = '天赋加载中…';
  try {
    ready(await fetchData('gifts.json'));
  } catch {
    $('loading').textContent = '天赋暂时无法载入';
    $('loading').append(button('', '重试', loadPool));
  }
}
loadPool();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
