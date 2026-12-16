import './indexing.js';
import { directory } from './rail.js';
import { setupPersonal } from './personal.js';
import { addLocalPassages } from './local-reader.js';

const byId = id => document.getElementById(id);
const sheet = byId('sheet');
const trail = [];
let entries = [];
let entryById = new Map();
let personal = false;
let chapters = new Map();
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


const emptyFilter = { scope: 'typed', type: '', family: '' };
let active = { ...emptyFilter };
let byChapter = false;
let savedOnly = false;
let beforeSaved;
let viewing = null;
const search = byId('q');
const bookmarks = new Set();
try {
  for (const id of JSON.parse(localStorage.getItem('bookmarks') || '[]')) bookmarks.add(id);
} catch { /* Keep in-memory bookmarks when storage is disabled. */ }

const families = ['全部', '技能', '天赋', '奇物', '珍宝', '道具', '装备', '其他'];
function familyOf(type) {
  if (/技能|技$|技巧$|特殊能力|秩序能力/.test(type)) return '技能';
  if (/天赋/.test(type)) return '天赋';
  if (/奇物|遗物|圣物/.test(type)) return '奇物';
  if (/珍宝|瑰宝|宝石/.test(type)) return '珍宝';
  if (/装备/.test(type)) return '装备';
  if (/道具|物品|药剂|炼金|造物|料理|材料|弹药|契约物|钥匙/.test(type)) return '道具';
  return '其他';
}

function emblem(e) {
  const icon = element('span', '', 'emblem');
  icon.setAttribute('aria-hidden', 'true');
  const number = /药剂|炼金|料理/.test(e.type) ? 5 : /钥匙/.test(e.type) ? 7 :
    /独立技能|装备技能|技巧|战技/.test(e.type) ? 9 :
    ({ 技能: 0, 道具: 1, 天赋: 2, 装备: 3, 珍宝: 4, 奇物: 6 })[e.family] ?? 8;
  icon.classList.add('emblem-' + number);
  icon.style.setProperty('--sprite', number);
  return icon;
}

const passageKinds = { panels: '面板原文', narration: '正文描述', usage: '实战表现', rules: '规则原文' };

function inScope(entry, scope) {
  if (passageKinds[scope]) return entry.versions.some(v => v.descriptionType === passageKinds[scope]);
  const pending = ['名称待辨', '面板待分类'].includes(entry.status);
  switch (scope) {
    case 'typed':
      if (personal && entry.type === '名称线索') return false;
      return !pending || (personal && entry.status === '面板待分类' && entry.versions.length > 0);
    case 'described': return entry.versions.length > 0;
    case 'unresolved': return !pending && entry.descriptionType === '正文线索';
    case 'clues': return entry.descriptionType === '正文线索';
    case 'pending': return pending;
    case 'notes': return entry.status === '效果已摘记';
    default: return true;
  }
}

function categories() {
  const options = [...new Set(entries.filter(e => inScope(e, byId('scope').value)).map(e => e.type))];
  options.sort((a, b) => a.localeCompare(b, 'zh-CN'));
  byId('category').replaceChildren(new Option('全部类别', ''), ...options.map(v => new Option(v, v)));
}


function queryText() {
  return search.value.toLowerCase().trim();
}

function displayChapter(e) {
  return e.versions[e.selected]?.chapter ?? e.chapter;
}

function rowFor(e) {
  if (!e.row) {
    const row = element('button', '', 'entry');
    const info = element('span', '', 'row-info');
    info.append(element('b', e.name), element('small'));
    row.entry = e;
    row.append(emblem(e), info, element('span', '', 'row-chapter'));
    e.row = row;
  }
  if (e.row.versionIndex !== e.selected) {
    const selected = e.versions[e.selected];
    const kind = selected?.descriptionType;
    const badge = !selected ? '仅有出处' : [passageKinds.usage, passageKinds.rules].includes(kind) ? kind : '';
    const fields = [e.type, personal && badge, e.owner || e.owners?.[0]];
    e.row.querySelector('small').textContent = fields.filter(Boolean).join(' · ');
    e.row.querySelector('.row-chapter').textContent = chapterName(displayChapter(e));
    e.row.versionIndex = e.selected;
  }
  e.row.classList.toggle('bookmarked', bookmarks.has(e.id));
  return e.row;
}
const render = directory(rowFor, entry => showEntry(entry));

function updateTabs() {
  const selected = active.family || '全部';
  for (const tab of byId('tabs').children) {
    tab.setAttribute('aria-pressed', selected === tab.textContent && !active.type);
  }
}
function resetAll() {
  search.value = '';
  active = { ...emptyFilter };
  savedOnly = false;
  beforeSaved = undefined;
  byId('tabs').scrollLeft = 0;
  filter();
}

for (const family of families) {
  const tab = element('button', family);
  tab.onclick = () => {
    active.type = '';
    active.family = family === '全部' ? '' : family;
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    filter();
  };
  byId('tabs').append(tab);
}
updateTabs();

function groupFor(e, query) {
  if (byChapter) {
    const start = Math.floor((Number(displayChapter(e)) - 1) / 100) * 100 + 1;
    if (!Number.isFinite(start)) return { key: '番', label: '番外' };
    return { key: String(start), label: '第 ' + start + '–' + Math.min(start + 99, 1458) + ' 章' };
  }
  if (query && e.direct) return { key: '名', label: '名称匹配' };
  return { key: e.initial, label: e.initial };
}

function filter() {
  const query = queryText();
  const letters = query.replaceAll('ü', 'v').replace(/[\s']/g, '');
  const latin = /^[a-z0-9]+$/.test(letters);
  const matches = entries.filter(e => {
    if (savedOnly && !bookmarks.has(e.id)) return false;
    if (active.type && active.type !== e.type) return false;
    if (active.family && active.family !== e.family) return false;
    if (!inScope(e, active.scope)) return false;
    if (!query) return true;
    const name = e.name.toLowerCase();
    e.direct = name.includes(query) || e.aliases?.some(alias => alias.toLowerCase().includes(query)) ||
      (latin && (e.pinyin.includes(letters) || e.initials.includes(letters) || e.aliasReadings.some(s => s.includes(letters))));
    e.priority = name === query || e.aliases?.includes(query) || e.pinyin === letters || e.initials === letters || e.aliasReadings.includes(letters) ? 0 :
      name.startsWith(query) || e.pinyin.startsWith(letters) || e.initials.startsWith(letters) ? 1 : 2;
    return e.direct || e.search.includes(query) || (latin && e.people.includes(letters));
  });
  for (const entry of matches) {
    entry.selected = matchingVersion(entry, query);
  }
  if (byChapter) matches.sort((a, b) => (Number(displayChapter(a)) || Infinity) - (Number(displayChapter(b)) || Infinity));
  else if (query) matches.sort((a, b) => (a.direct ? a.priority : 3) - (b.direct ? b.priority : 3));
  const sections = new Map();
  for (const e of matches) {
    const group = groupFor(e, query);
    if (!sections.has(group.key)) sections.set(group.key, { ...group, items: [] });
    sections.get(group.key).items.push(e);
  }
  const empty = element('div', '', 'empty');
  const noBookmarks = savedOnly && !bookmarks.size;
  empty.append(element('b', noBookmarks ? '还没有收藏' : '没有找到词条'),
    element('p', noBookmarks ? '打开词条，点右上角的书签就能收藏。' : '试试更短的关键词，或扩大资料范围。'));
  const clear = element('button', '返回全部词条');
  clear.onclick = resetAll;
  empty.append(clear);
  updateTabs();
  byId('count').textContent = matches.length.toLocaleString('zh-CN') + ' 条';
  byId('clear').hidden = !search.value;
  byId('saved').setAttribute('aria-pressed', String(savedOnly));
  const scope = Array.from(byId('scope').options).find(o => o.value === active.scope);
  const scopeChanged = active.scope !== (savedOnly ? 'all' : 'typed');
  const changed = scopeChanged || active.type;
  byId('reset').hidden = !changed && !savedOnly;
  byId('reset').firstElementChild.textContent = [savedOnly && '收藏', active.type ||
    (scopeChanged && scope.text)].filter(Boolean).join(' · ');
  byId('filters').classList.toggle('filtered', Boolean(changed));
  byId('sort').lastElementChild.textContent = byChapter ? '章节排序' : '拼音排序';
  byId('track').classList.toggle('numbers', byChapter);
  render([...sections.values()], empty);
}

function matchingVersion(entry, query = queryText()) {
  const kind = passageKinds[active.scope];
  const preferred = entry.versions[entry.defaultIndex] ? entry.defaultIndex : 0;
  if (query && !entry.name.toLowerCase().includes(query)) {
    const index = entry.versions.findIndex(v => (!kind || v.descriptionType === kind) &&
      v.originalText.toLowerCase().includes(query));
    if (index >= 0) return index;
  }
  if (kind && entry.versions[preferred]?.descriptionType !== kind) {
    const index = entry.versions.findIndex(v => v.descriptionType === kind);
    if (index >= 0) return index;
  }
  return preferred;
}

function addVersions(body, entry, index) {
  const versions = entry.versions;
  if (!versions.length) {
    body.append(element('p', '只查到名称或相关情节，暂未核实这个词条的具体效果。', 'no-description'));
    if (entry.clue) {
      const reference = element('details', '', 'reference');
      const clue = entry.clue;
      reference.append(element('summary', '查看出处 · ' + chapterName(clue.chapter) + '第 ' + clue.line + ' 段'),
        element('div', clue.originalText, 'passage'));
      body.append(reference);
    }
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
    const range = version.endLine > version.line ? version.line + '–' + version.endLine : version.line;
    const label = version.descriptionType + ' · ' + chapter + (range ? ' · 第' + range + '段' : '');
    if (versions.length === 1) source.append(element('small', label));
    else picker.add(new Option((i + 1) + '/' + versions.length + '　' + label, i));
  });
  if (versions.length > 1) source.append(picker);
  const note = element('p', '', 'evidence-note');
  const reference = element('details', '', 'reference');
  source.append(text, note, stats, contextButton, reference);
  body.append(source);
  function selectVersion() {
    const current = versions[picker.selectedIndex >= 0 ? picker.selectedIndex : 0];
    text.textContent = current.originalText;
    note.textContent = current.evidenceNote ? '整理说明　' + current.evidenceNote : '';
    reference.open = false;
    reference.replaceChildren();
    reference.hidden = !current.anchor;
    if (current.anchor) {
      const { chapter, line, originalText } = current.anchor;
      reference.append(element('summary', '核对名称 · ' + chapterName(chapter) + '第 ' + line + ' 段'),
        element('div', originalText, 'passage'));
    }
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
  for (const id of new Set(entry.relatedEntries || [])) {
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
  viewing = e;
  byId('star').hidden = false;
  byId('star').setAttribute('aria-pressed', String(bookmarks.has(e.id)));
  byId('star').setAttribute('aria-label', bookmarks.has(e.id) ? '取消收藏' : '收藏词条');
  const body = byId('detail');
  const title = element('h2', e.name);
  title.id = 'entry-title';
  const relatedOwners = (e.owners || []).filter(name => !e.owner?.includes(name));
  const byline = [e.type, e.owner, relatedOwners.join('、')];
  if (!personal) byline.push(e.status);
  const head = element('div', '', 'detail-head');
  const info = element('div');
  info.append(title, element('small', byline.filter(Boolean).join(' · ')));
  if (e.aliases?.length) info.append(element('small', '又称 ' + e.aliases.join('、')));
  head.append(emblem(e), info);
  body.replaceChildren(head);
  const chapter = chapters.get(e.chapter);
  if (personal) {
    addVersions(body, e, index);
    addRelated(body, e);
  } else if (chapter) {
    if (e.summary) {
      body.append(element('small', '效果摘记 · ' + chapterName(e.chapter)), element('div', e.summary, 'passage'));
    } else if (e.type === '药剂与炼金制品') {
      body.append(element('p', '暂未核实这一种药剂的具体效果。', 'no-description'));
    }
    const citation = element('p');
    citation.append(chapterLink(chapter, e.name, '查看章节原文 · ' + chapter.title));
    body.append(citation);
  }
  addLocalPassages(body, e);
  const notes = element('details', '', 'notes');
  notes.append(element('summary', '资料摘记与参数'));
  for (const [label, value] of [
    ['资料摘记', personal && e.summary], ['面板检索词', e.keywords], ['参数及出处', e.params], ['同名等级记录', e.grade]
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
let changedBookmarks = false;
byId('star').onclick = () => {
  if (!viewing) return;
  const saved = !bookmarks.has(viewing.id);
  if (saved) bookmarks.add(viewing.id);
  else bookmarks.delete(viewing.id);
  try { localStorage.setItem('bookmarks', JSON.stringify([...bookmarks])); } catch { /* session only */ }
  byId('star').setAttribute('aria-pressed', String(saved));
  byId('star').setAttribute('aria-label', saved ? '取消收藏' : '收藏词条');
  viewing.row?.classList.toggle('bookmarked', saved);
  changedBookmarks = true;
};
sheet.addEventListener('close', () => {
  if (savedOnly && changedBookmarks) filter();
  changedBookmarks = false;
  viewing = null;
});
byId('saved').onclick = () => {
  savedOnly = !savedOnly;
  if (savedOnly) {
    beforeSaved = { active, byChapter, query: search.value, scrollTop: byId('viewport').scrollTop };
    active = { ...emptyFilter, scope: 'all' };
    search.value = '';
  } else {
    active = beforeSaved.active;
    byChapter = beforeSaved.byChapter;
    search.value = beforeSaved.query;
  }
  filter();
  if (!savedOnly) {
    byId('viewport').scrollTop = beforeSaved.scrollTop;
    beforeSaved = undefined;
  }
};
byId('reset').onclick = resetAll;
byId('sort').onclick = () => { byChapter = !byChapter; filter(); };
search.oninput = filter;
search.onkeydown = event => {
  if (event.key === 'Enter' && !event.isComposing) search.blur();
};
byId('clear').onclick = () => {
  search.value = '';
  filter();
  search.focus();
};
byId('more').onclick = () => byId('menu').showModal();
byId('filters').onclick = () => {
  byId('scope').value = active.scope;
  categories();
  byId('category').value = active.type;
  byId('options').showModal();
};
byId('scope').onchange = categories;
byId('reset-filter').onclick = () => {
  byId('scope').value = 'typed';
  categories();
};
byId('filter-form').onsubmit = event => {
  event.preventDefault();
  active = { scope: byId('scope').value, type: byId('category').value, family: '' };
  byId('options').close();
  byId('tabs').scrollLeft = 0;
  filter();
};
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').onclick = () => dialog.close();
  const handle = dialog.querySelector('.sheet-nav');
  let pull = null;
  handle.onpointerdown = event => {
    if (!event.isPrimary || event.button || event.target.closest('button')) return;
    handle.setPointerCapture(event.pointerId);
    pull = { id: event.pointerId, start: event.clientY };
  };
  handle.onpointermove = event => {
    if (event.pointerId !== pull?.id) return;
    dialog.style.transform = 'translateY(' + Math.max(0, event.clientY - pull.start) + 'px)';
  };
  handle.onlostpointercapture = handle.onpointercancel = handle.onpointerup = event => {
    if (event.pointerId !== pull?.id) return;
    if (event.type === 'pointerup' && event.clientY - pull.start > 60) dialog.close();
    dialog.style.transform = '';
    pull = null;
  };
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}
byId('personal').addEventListener('click', () => byId('menu').close());
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
byId('install').hidden = Boolean(standalone);
window.addEventListener('appinstalled', () => { byId('install').hidden = true; });
byId('install').onclick = async () => {
  byId('menu').close();
  byId('star').hidden = true;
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
    // Older offline libraries stored reference-only paragraphs in the version list.
    const clue = e.clue || versions.find(v => v.descriptionType === '正文线索');
    versions = versions.filter(v => v.descriptionType !== '正文线索');
    const search = [
      e.name, e.owner, e.owners?.join(' '), e.summary, e.keywords, e.grade, e.type, e.params, e.parentName,
      e.aliases?.join(' '), chapters.get(e.chapter)?.title, ...versions.map(v => v.originalText)
    ].join(' ').toLowerCase();
    const people = [e.owner, ...(e.owners || [])].filter(Boolean).map(name => {
      const { pinyin, initials } = BookIndex.prepare(name);
      return pinyin + ' ' + initials;
    }).join(' ');
    const aliasReadings = (e.aliases || []).flatMap(alias => {
      const { pinyin, initials } = BookIndex.prepare(alias);
      return [pinyin, initials];
    });
    return { ...e, clue, versions, search, people, aliasReadings, ...BookIndex.prepare(e.name), family: familyOf(e.type) };
  });
  const collator = new Intl.Collator('zh-CN-u-co-pinyin', { numeric: true });
  entries.sort((a, b) => {
    const x = a.initial === '#' ? '~' : a.initial;
    const y = b.initial === '#' ? '~' : b.initial;
    if (x !== y) return x < y ? -1 : 1;
    return collator.compare(a.pinyin, b.pinyin) || collator.compare(a.name, b.name);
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
      scope.add(new Option('有原文说明', 'described'), 1);
      let position = 2;
      for (const [value, label] of Object.entries(passageKinds)) {
        scope.add(new Option(label, value), position++);
      }
      scope.add(new Option('仅有出处（已归类）', 'unresolved'), position++);
      scope.add(new Option('仅有出处（全部）', 'clues'), position);
      byId('q').placeholder = '搜词条、拼音、持有者或原文';
      byId('q').setAttribute('aria-label', byId('q').placeholder);
      byId('more').classList.add('unlocked');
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
