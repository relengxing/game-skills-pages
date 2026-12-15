import { addLocalPassages } from './local-reader.js';

const byId = id => document.getElementById(id);
const sheet = byId('sheet');
const pageSize = 24;
let entries = [];
let chapters = new Map();
let matches = [];
let page = 0;
let installPrompt;

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function chapterLink(chapter, entryName, label) {
  const a = element('a', label);
  const term = encodeURIComponent(entryName).replaceAll('-', '%2D');
  a.href = chapter.url + '#:~:text=' + term;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

function inScope(entry) {
  const scope = byId('scope').value;
  const pending = ['名称待辨', '面板待分类'].includes(entry.status);
  if (scope === 'typed') return !pending;
  if (scope === 'pending') return pending;
  if (scope === 'notes') return entry.status === '效果已摘记';
  return true;
}

function categories() {
  const options = [...new Set(entries.filter(inScope).map(e => e.type))];
  options.sort((a, b) => a.localeCompare(b, 'zh-CN'));
  byId('category').replaceChildren(new Option('全部类别', ''), ...options.map(v => new Option(v, v)));
}

function filter() {
  const query = byId('q').value.toLocaleLowerCase().trim();
  const type = byId('category').value;
  matches = entries.filter(e => inScope(e) && (!type || type === e.type) && e.search.includes(query));
  page = 0;
  render();
}

function render() {
  const rows = byId('results');
  rows.replaceChildren();
  for (const e of matches.slice(page * pageSize, (page + 1) * pageSize)) {
    const button = element('button', '', 'entry');
    const name = element('span');
    name.append(element('b', e.name), element('small', e.type));
    button.append(name, element('p', e.summary || e.owner || e.status), element('i', e.chapter === '活动番外' ? e.chapter : '第 ' + e.chapter + ' 章'));
    button.onclick = () => showEntry(e);
    const chapter = chapters.get(e.chapter);
    const source = chapterLink(chapter, e.name, '读原文');
    source.className = 'entry-source';
    source.setAttribute('aria-label', e.name + ' · 读番茄原文 · ' + chapter.title);
    const row = element('div', '', 'entry-row');
    row.append(button, source);
    rows.append(row);
  }
  if (!matches.length) rows.append(element('p', '没有找到匹配条目。可以更换关键词或扩大资料范围。'));
  const pages = Math.ceil(matches.length / pageSize);
  byId('count').textContent = matches.length.toLocaleString('zh-CN') + ' 条';
  byId('page').textContent = pages ? (page + 1) + ' / ' + pages : '0 / 0';
  byId('prev').disabled = page === 0;
  byId('next').disabled = page + 1 >= pages;
}

function showEntry(e) {
  const body = byId('detail');
  body.replaceChildren(element('h2', e.name), element('small', e.type + ' · ' + e.status));
  const chapter = chapters.get(e.chapter);
  const source = chapterLink(chapter, e.name, '查看章节原文 · ' + chapter.title);
  const citation = element('p');
  citation.append(source);
  body.append(citation);
  addLocalPassages(body, e);
  for (const [label, value] of [['归属或来源', e.owner], ['效果摘记', e.summary], ['面板检索词', e.keywords], ['参数及出处', e.params], ['同名等级记录', e.grade]]) {
    if (value) body.append(element('p', label + '　' + value));
  }
  const details = element('details');
  const refs = element('div', '', 'chapters');
  for (const id of e.mentions.split('、')) {
    if (chapters.has(id)) refs.append(chapterLink(chapters.get(id), e.name, id));
  }
  details.append(element('summary', '同名命中章节（' + refs.childElementCount + '）'), refs);
  body.append(details);
  sheet.showModal();
}

byId('q').oninput = filter;
byId('scope').onchange = () => { categories(); filter(); };
byId('category').onchange = filter;
function turn(offset) {
  page += offset;
  render();
  document.querySelector('.listhead').scrollIntoView();
}
byId('prev').onclick = () => turn(-1);
byId('next').onclick = () => turn(1);
sheet.querySelector('.close').onclick = () => sheet.close();
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
byId('install').hidden = Boolean(standalone);
window.addEventListener('appinstalled', () => { byId('install').hidden = true; });
byId('install').onclick = async () => {
  if (installPrompt) {
    await installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = undefined;
    return;
  }
  byId('detail').replaceChildren(element('h2', '安装到手机'), element('p', 'iPhone 或 iPad：在 Safari 中打开本站，点击分享，选择“添加到主屏幕”。'), element('p', 'Android：在 Chrome 菜单选择“安装应用”或“添加到主屏幕”。'));
  sheet.showModal();
};

async function load() {
  const response = await fetch('./catalog.json');
  if (!response.ok) throw new Error('catalog unavailable');
  const data = await response.json();
  chapters = new Map(data.chapters.map(ch => [ch.id, ch]));
  entries = data.items.map(e => ({...e, search: [e.name,e.owner,e.summary,e.keywords,e.grade,e.type,chapters.get(e.chapter).title].join(' ').toLocaleLowerCase()}));
  byId('coverage').textContent = entries.length.toLocaleString('zh-CN') + ' 条资料　／　正文及番外共 ' + chapters.size.toLocaleString('zh-CN') + ' 篇';
  categories();
  filter();
}
load().catch(() => { byId('count').textContent = '资料加载失败，请联网后刷新。'; });
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { byId('offline').textContent = '资料已可离线查阅'; })
    .catch(() => { byId('offline').textContent = '离线缓存不可用'; });
}
