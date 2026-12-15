const fileInput = document.getElementById('local-file');
const status = document.getElementById('local-status');
let book = null;
let database;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('game-skills-reader', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('books');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function access(mode, action) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('books', mode);
    const request = action(transaction.objectStore('books'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

function splitChapters(text) {
  const heading = /^[ \t\u3000]*(?:第[0-9零〇一二三四五六七八九十百千万两]+[章节回]|番外)(?:[^\n]{0,90})$/gm;
  const parts = [];
  let start = 0;
  let title = '导入文本';
  for (const match of text.matchAll(heading)) {
    if (match.index > start) parts.push({ title, text: text.slice(start, match.index) });
    start = match.index;
    title = match[0].trim();
  }
  parts.push({ title, text: text.slice(start) });
  return parts;
}

function displayBook(record) {
  book = record && { name: record.name, chapters: splitChapters(record.text) };
  status.textContent = book ? '本机已导入 ' + book.name : '';
}

async function initialize() {
  try {
    database = await openDatabase();
    displayBook(await access('readonly', store => store.get('current')));
  } catch {
    status.textContent = '浏览器存储不可用，导入的文本仅在本页打开期间有效。';
    database = null;
  } finally {
    fileInput.disabled = false;
  }
}
initialize();

fileInput.onchange = async () => {
  const file = fileInput.files[0];
  if (!file) return;
  fileInput.disabled = true;
  try {
    const buffer = await file.arrayBuffer();
    let text;
    const bytes = new Uint8Array(buffer);
    const encoding = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le'
      : bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be' : 'utf-8';
    try {
      text = new TextDecoder(encoding, { fatal: true }).decode(buffer);
    } catch {
      text = new TextDecoder('gb18030', { fatal: true }).decode(buffer);
    }
    if (!text.trim() || text.includes('\0')) throw new Error('invalid text');
    const record = { name: file.name, text: text.replace(/\r\n?/g, '\n') };
    displayBook(record);
    try {
      if (!database) throw new Error('unavailable');
      await access('readwrite', store => store.put(record, 'current'));
    } catch {
      status.textContent = '已打开 ' + file.name + '。本机存储不可用，关闭后需重新导入。';
    }
  } catch {
    status.textContent = '未能读取文件，请选择有效的 TXT 文本。' + (book ? ' 当前文本：' + book.name : '');
  } finally {
    fileInput.value = '';
    fileInput.disabled = false;
  }
};

export function addLocalPassages(body, entry) {
  if (!book) return;
  const section = document.createElement('section');
  section.className = 'local-reader';
  const title = document.createElement('h3');
  title.textContent = '本机原文';
  section.append(title);
  body.append(section);
  const hits = [];
  for (const chapter of book.chapters) {
    let offset = chapter.text.indexOf(entry.name);
    while (offset >= 0) {
      hits.push({ chapter, offset });
      offset = chapter.text.indexOf(entry.name, offset + entry.name.length);
    }
  }
  if (!hits.length) {
    section.append('导入的文本中未找到此名称。');
    return;
  }
  const chapterPrefix = new RegExp('^第' + Number(entry.chapter) + '章');
  let index = Math.max(0, hits.findIndex(hit => chapterPrefix.test(hit.chapter.title)));
  const caption = document.createElement('p');
  const passage = document.createElement('div');
  passage.className = 'passage';
  const controls = document.createElement('div');
  controls.className = 'reader-controls';
  function button(label, action) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = label;
    control.onclick = action;
    controls.append(control);
    return control;
  }
  const prev = button('上一处', () => { index--; render(); });
  const next = button('下一处', () => { index++; render(); });
  let start, end;
  const before = button('向前展开', () => { start = Math.max(0, start - 1200); draw(); });
  const after = button('向后展开', () => { end += 1200; draw(); });
  section.append(caption, passage, controls);
  function draw() {
    const { chapter, offset } = hits[index];
    const highlight = document.createElement('mark');
    highlight.textContent = entry.name;
    passage.replaceChildren(chapter.text.slice(start, offset), highlight, chapter.text.slice(offset + entry.name.length, end));
    before.disabled = start === 0;
    after.disabled = end >= chapter.text.length;
  }
  function render() {
    const { chapter, offset } = hits[index];
    start = Math.max(0, offset - 180);
    end = offset + entry.name.length + 650;
    caption.textContent = chapter.title + ' · 同名位置 ' + (index + 1) + ' / ' + hits.length;
    prev.disabled = index === 0;
    next.disabled = index === hits.length - 1;
    draw();
  }
  render();
}
