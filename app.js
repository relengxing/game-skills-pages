import { setupPersonal } from './personal.js';
import { addLocalPassages } from './local-reader.js';

const byId = id => document.getElementById(id);
const sheet = byId('sheet');
const pageSize = 24;
const trail = [];
let entries = [];
let entryById = new Map();
let personal = false;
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

function chapterName(id) {
  return id === '活动番外' ? id : '第 ' + id + ' 章';
}

function chapterLink(chapter, entryName, label) {
  const a = element('a', label);
  const term = encodeURIComponent(entryName).replaceAll('-', '%2D');
  a.href = chapter.url + '#:~:text=' + term;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function inScope(entry) {
  const pending = ['名称待辨', '面板待分类'].includes(entry.status);
  switch (byId('scope').value) {
    case 'typed':
      if (personal && entry.type === '名称线索') return false;
      return !pending || (personal && entry.status === '面板待分类' && entry.versions.length > 0);
    case 'panels': return entry.versions.some(v => v.descriptionType === '面板原文');
    case 'narration': return entry.descriptionType === '正文描述';
    case 'clues': return entry.descriptionType === '正文线索';
    case 'pending': return pending;
    case 'notes': return entry.status === '效果已摘记';
    default: return true;
  }
}

function categories() {
  const options = [...new Set(entries.filter(inScope).map(e => e.type))];
  options.sort((a, b) => a.localeCompare(b, 'zh-CN'));
  byId('category').replaceChildren(new Option('全部类别', ''), ...options.map(v => new Option(v, v)));
}

function queryText() {
  return byId('q').value.toLowerCase().trim();
}

function filter() {
  const query = queryText();
  const type = byId('category').value;
  matches = entries.filter(e => inScope(e) && (!type || type === e.type) && e.search.includes(query));
  if (query) {
    // Name matches take precedence over passing mentions in other entries.
    function rank(entry) {
      const name = entry.name.toLowerCase();
      if (name === query || entry.aliases?.includes(query)) return 0;
      return name.includes(query) ? 1 : 2;
    }
    matches.sort((a, b) => rank(a) - rank(b));
  }
  page = 0;
  render();
}

function matchingVersion(entry) {
  const query = queryText();
  if (query && !entry.name.toLowerCase().includes(query)) {
    const index = entry.versions.findIndex(v => v.originalText.toLowerCase().includes(query));
    if (index >= 0) return index;
  }
  return entry.versions[entry.defaultIndex] ? entry.defaultIndex : 0;
}

function render() {
  const rows = byId('results');
  rows.replaceChildren();
  for (const e of matches.slice(page * pageSize, (page + 1) * pageSize)) {
    const button = element('button', '', 'entry');
    const name = element('span');
    const version = e.versions[matchingVersion(e)];
    const subtitle = version ? e.type + ' · ' + version.descriptionType : e.type;
    name.append(element('b', e.name), element('small', subtitle));
    const snippet = version?.originalText || e.summary || e.owner || e.status;
    button.append(name, element('p', snippet), element('i', chapterName(version?.chapter ?? e.chapter)));
    button.onclick = () => showEntry(e);
    const row = element('div', '', 'entry-row');
    row.append(button);
    const chapter = chapters.get(e.chapter);
    if (!personal && chapter) {
      const source = chapterLink(chapter, e.name, '读原文');
      source.className = 'entry-source';
      source.setAttribute('aria-label', e.name + ' · 读番茄原文 · ' + chapter.title);
      row.append(source);
    }
    rows.append(row);
  }
  if (!matches.length) rows.append(element('p', '没有找到匹配条目。可以更换关键词或扩大资料范围。'));
  const pages = Math.ceil(matches.length / pageSize);
  byId('count').textContent = matches.length.toLocaleString('zh-CN') + ' 条';
  byId('page').textContent = pages ? (page + 1) + ' / ' + pages : '0 / 0';
  byId('prev').disabled = page === 0;
  byId('next').disabled = page + 1 >= pages;
}

function addVersions(body, entry, index) {
  const versions = entry.versions;
  if (!versions.length) {
    body.append(element('p', '目前仅定位到名称，暂缺可核对的描述。'));
    return;
  }
  const source = element('section', '', 'source');
  const text = element('div', '', 'passage');
  const stats = element('dl', '', 'stats');
  const contextButton = element('button', '展开前后文');
  let expanded = false;
  contextButton.onclick = () => {
    const current = versions[Math.max(0, picker.selectedIndex)];
    expanded = !expanded;
    text.textContent = expanded ? current.before + current.originalText + current.after : current.originalText;
    contextButton.textContent = expanded ? '收起前后文' : '展开前后文';
    contextButton.setAttribute('aria-expanded', String(expanded));
  };
  const picker = element('select');
  picker.setAttribute('aria-label', '原文记录');
  versions.forEach((version, i) => {
    const chapter = version.chapterTitle || chapters.get(String(version.chapter))?.title || chapterName(version.chapter);
    const label = version.descriptionType + ' · ' + chapter + (version.line ? ' · 第' + version.line + '段' : '');
    if (versions.length === 1) source.append(element('small', label));
    else picker.add(new Option((i + 1) + '/' + versions.length + '　' + label, i));
  });
  if (versions.length > 1) source.append(picker);
  source.append(text, stats, contextButton);
  body.append(source);
  function selectVersion() {
    const current = versions[picker.selectedIndex >= 0 ? picker.selectedIndex : 0];
    text.textContent = current.originalText;
    expanded = false;
    contextButton.textContent = '展开前后文';
    contextButton.setAttribute('aria-expanded', 'false');
    contextButton.hidden = !current.before && !current.after;
    stats.replaceChildren();
    for (const [label, value] of [
      ['等级', current.grade], ['消耗', current.cost], ['冷却', current.cooldown],
      ['持续', current.duration], ['施法', current.castTime]
    ]) {
      if (value == null || value === '') continue;
      const pair = element('div');
      pair.append(element('dt', label), element('dd', String(value)));
      stats.append(pair);
    }
  }
  picker.selectedIndex = index;
  picker.onchange = selectVersion;
  selectVersion();
}

function addRelated(body, entry) {
  const links = element('div', '', 'related');
  for (const id of new Set(entry.relatedEntries)) {
    const other = entryById.get(id);
    if (!other || other.id === entry.id) continue;
    const button = element('button', other.name + ' · ' + other.type);
    button.onclick = () => {
      const picker = body.querySelector('.source select');
      trail.push({ entry, index: picker?.selectedIndex, scroll: sheet.scrollTop });
      showEntry(other);
    };
    links.append(button);
  }
  if (links.childElementCount) body.append(element('h3', '关联词条'), links);
}

function showEntry(e, index = matchingVersion(e), scroll = 0) {
  const body = byId('detail');
  const title = element('h2', e.name);
  title.id = 'entry-title';
  const relatedOwners = (e.owners || []).filter(name => !e.owner?.includes(name));
  const byline = [e.type, e.owner, relatedOwners.join('、')];
  if (!personal) byline.push(e.status);
  body.replaceChildren(title, element('small', byline.filter(Boolean).join(' · ')));
  const chapter = chapters.get(e.chapter);
  if (personal) {
    addVersions(body, e, index);
    addRelated(body, e);
  } else if (chapter) {
    const citation = element('p');
    citation.append(chapterLink(chapter, e.name, '查看章节原文 · ' + chapter.title));
    body.append(citation);
  }
  addLocalPassages(body, e);
  const notes = element('details', '', 'notes');
  notes.append(element('summary', '资料摘记与参数'));
  for (const [label, value] of [
    ['效果摘记', e.summary], ['面板检索词', e.keywords], ['参数及出处', e.params], ['同名等级记录', e.grade]
  ]) {
    if (value) notes.append(element('p', label + '　' + value));
  }
  notes.open = !personal || !e.versions.length;
  if (notes.childElementCount > 1) body.append(notes);
  const details = element('details');
  const refs = element('div', '', 'chapters');
  const chapterIds = e.mentions ? e.mentions.split('、') : [e.chapter];
  for (const id of chapterIds) {
    if (chapters.has(id)) refs.append(chapterLink(chapters.get(id), e.name, id));
  }
  details.append(element('summary', '同名命中章节（' + refs.childElementCount + '）'), refs);
  if (refs.childElementCount) body.append(details);
  byId('back').hidden = !trail.length;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = scroll;
}

byId('back').onclick = () => {
  const previous = trail.pop();
  showEntry(previous.entry, previous.index, previous.scroll);
};
sheet.onclose = () => {
  trail.length = 0;
  byId('back').hidden = true;
};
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
  const heading = element('h2', '安装到手机');
  heading.id = 'entry-title';
  const body = byId('detail');
  body.replaceChildren(heading,
    element('p', 'iPhone 或 iPad：在 Safari 中打开本站，点击分享，选择“添加到主屏幕”。'),
    element('p', 'Android：在 Chrome 菜单选择“安装应用”或“添加到主屏幕”。'));
  if (personal) body.append(element('p', '如果从主屏幕打开后看不到原文，请在“个人版”里粘贴个人码。'));
  sheet.showModal();
};

function loadEntries(items) {
  entries = items.map(e => {
    let versions = e.versions?.filter(v => v.originalText) || [];
    if (!versions.length && e.originalText) versions = [e];
    const search = [
      e.name, e.owner, e.owners?.join(' '), e.summary, e.keywords, e.grade, e.type, e.params, e.parentName,
      e.aliases?.join(' '), chapters.get(e.chapter)?.title, ...versions.map(v => v.originalText)
    ].join(' ').toLowerCase();
    return { ...e, versions, search };
  });
  entryById = new Map(entries.map(entry => [entry.id, entry]));
  byId('coverage').textContent = entries.length.toLocaleString('zh-CN') + ' 条资料　／　正文及番外共 ' + chapters.size.toLocaleString('zh-CN') + ' 篇';
  categories();
  filter();
}

async function load() {
  const response = await fetch('./catalog.json');
  if (!response.ok) throw new Error('catalog unavailable');
  const data = await response.json();
  chapters = new Map(data.chapters.map(ch => [ch.id, ch]));
  loadEntries(data.items);
  byId('personal').disabled = false;
  await setupPersonal(items => {
    if (sheet.open) sheet.close();
    if (!personal) {
      const scope = byId('scope');
      scope.options[0].text = '主要词条';
      scope.add(new Option('面板原文', 'panels'), 1);
      scope.add(new Option('正文描述', 'narration'), 2);
      scope.add(new Option('正文线索', 'clues'), 3);
      byId('q').placeholder = '搜索条目、持有者或原文';
      byId('q').setAttribute('aria-label', byId('q').placeholder);
      document.querySelector('footer').before(document.querySelector('.local-import'), byId('local-status'));
    }
    personal = true;
    loadEntries(items);
  });
}
load().catch(() => { byId('count').textContent = '资料加载失败，请联网后刷新。'; });
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then(() => navigator.serviceWorker.ready)
    .then(() => { byId('offline').textContent = '资料已可离线查阅'; })
    .catch(() => { byId('offline').textContent = '离线缓存不可用'; });
}
