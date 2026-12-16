// List rows have a common height. Measure it from the rendered row so CSS, device
// rotation and large text settings all use the same coordinates as the index.
const $ = id => document.getElementById(id);
const clamp = (number, min, max) => Math.max(min, Math.min(number, max));
const viewport = $('viewport');
const results = $('results');
const rail = $('rail');
const preview = $('preview');

export function directory(makeRow, openEntry) {
  let groups = [];
  let rowHeight = 0;
  let current = -1;
  let drag;
  let highlighted;
  let pause;

  function markGroup(index) {
    if (current === index || !groups[index]) return;
    rail.children[current]?.classList.remove('active');
    current = index;
    const group = groups[index];
    rail.children[index].classList.add('active');
    $('letter').textContent = group.label;
    $('letter').classList.toggle('long', group.label.length > 1);
    $('section-count').textContent = group.items.length.toLocaleString('zh-CN') + ' 条';
    rail.setAttribute('aria-valuenow', index + 1);
    rail.setAttribute('aria-valuetext', group.label + '，' + $('section-count').textContent);
  }

  function sync() {
    if (!rowHeight || drag) return;
    const first = Math.floor((viewport.scrollTop + 1) / rowHeight);
    let index = groups.length - 1;
    while (index > 0 && groups[index].start > first) index--;
    markGroup(index);
  }

  function measure() {
    if (!groups.length) return;
    rowHeight = results.querySelector('.entry').getBoundingClientRect().height;
    const height = viewport.clientHeight;
    const lastCount = groups[groups.length - 1].items.length;
    // Leave just enough room for the last small group to reach the top.
    results.style.paddingBottom = groups.length > 1 ? Math.max(12, height - lastCount * rowHeight) + 'px' : '12px';
    const step = Math.min(29, (height - 24) / groups.length);
    rail.style.setProperty('--step', step + 'px');
    rail.classList.toggle('dense', step < 11);
    sync();
  }

  function jump(group, offset = 0) {
    viewport.scrollTop = (group.start + offset) * rowHeight;
    markGroup(group.index);
  }

  function highlight(row) {
    highlighted?.classList.remove('picked');
    highlighted = row;
    highlighted?.classList.add('picked');
  }

  function showPreview() {
    const { group, fine, offset } = drag;
    const { items } = group;
    preview.hidden = false;
    preview.classList.toggle('fine', fine);
    $('preview-key').textContent = group.label;
    $('preview-key').classList.toggle('long', group.label.length > 1);
    $('preview-counter').textContent = fine ? (offset + 1) + ' / ' + items.length : items.length + ' 条';
    const item = items[offset];
    $('preview-meta').textContent = fine ? item.type + ' · ' +
      (isNaN(Number(item.chapter)) ? item.chapter : '第 ' + item.chapter + ' 章') : '';
    const names = $('preview-names');
    names.replaceChildren();
    for (let i = fine ? offset - 1 : 0; i <= (fine ? offset + 1 : Math.min(1, items.length - 1)); i++) {
      const line = document.createElement('div');
      line.textContent = items[i]?.name || '';
      if (fine && i === offset) line.className = 'target';
      names.append(line);
    }
    $('preview-tip').textContent = fine ? '上下滑动选词条 · 松手查看' : '停留片刻可逐条滑选';
  }

  function choose(y) {
    const { top, height } = drag.bounds;
    const index = clamp(Math.floor((y - top) / height * groups.length), 0, groups.length - 1);
    const group = groups[index];
    if (group === drag.group && Math.abs(y - drag.stopY) < 5) return;
    clearTimeout(pause);
    drag.stopY = y;
    if (group !== drag.group) {
      drag.group = group;
      jump(group);
      showPreview();
    }
    pause = setTimeout(() => {
      drag.fine = true;
      rail.classList.add('selecting');
      scrub(drag.y);
    }, 520);
  }

  // The entire height becomes a scale for just this group. Even the first and
  // last letters can use the full range without the thumb leaving the screen.
  function scrub(y) {
    const { group, area } = drag;
    const ratio = (y - area.top - 14) / Math.max(1, area.height - 28);
    const offset = clamp(Math.floor(ratio * group.items.length), 0, group.items.length - 1);
    if (drag.offset === offset) return;
    drag.offset = offset;
    rail.style.setProperty('--progress', group.items.length === 1 ? 0.5 : offset / (group.items.length - 1));
    jump(group, offset);
    highlight(group.rows[offset]);
    showPreview();
  }

  function finish(open) {
    if (!drag) return;
    clearTimeout(pause);
    const { id, group, fine, offset } = drag;
    drag = null;
    if (rail.hasPointerCapture(id)) rail.releasePointerCapture(id);
    preview.hidden = true;
    rail.classList.remove('sliding', 'selecting');
    sync();
    if (open && fine) openEntry(group.items[offset]);
    else highlight(null);
  }

  rail.onpointerdown = event => {
    if (!groups.length || drag || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    $('q').blur();
    rail.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId, bounds: rail.getBoundingClientRect(),
      area: viewport.getBoundingClientRect(), y: event.clientY, fine: false
    };
    highlight(null);
    rail.classList.add('sliding');
    choose(event.clientY);
  };
  rail.onpointermove = event => {
    if (event.pointerId !== drag?.id) return;
    if (event.clientX < drag.bounds.right - Math.min(145, drag.area.width * .42)) {
      finish(false);
      return;
    }
    drag.y = event.clientY;
    if (drag.fine) scrub(drag.y);
    else choose(drag.y);
  };
  rail.onpointerup = event => {
    if (event.pointerId === drag?.id) finish(true);
  };
  rail.onpointercancel = rail.onlostpointercapture = event => {
    if (event.pointerId === drag?.id) finish(false);
  };
  // Prevent iOS long-press selection and context menus on the thumb track.
  rail.oncontextmenu = event => event.preventDefault();
  window.addEventListener('blur', () => finish(false));
  rail.onkeydown = event => {
    const target = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: groups.length - 1 }[event.key];
    if (target === undefined || !groups.length) return;
    event.preventDefault();
    jump(groups[clamp(target, 0, groups.length - 1)]);
  };

  viewport.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(measure).observe(viewport);
  results.addEventListener('click', event => {
    const row = event.target.closest('.entry');
    if (!row) return;
    highlight(row);
    openEntry(row.entry);
  });

  return function render(sections, empty) {
    finish(false);
    highlight(null);
    groups = sections;
    current = -1;
    const rows = document.createDocumentFragment();
    const ticks = document.createDocumentFragment();
    let start = 0;
    for (const [index, group] of groups.entries()) {
      group.index = index;
      group.start = start;
      group.rows = group.items.map(makeRow);
      start += group.rows.length;
      rows.append(...group.rows);
      const tick = document.createElement('span');
      tick.textContent = group.key;
      ticks.append(tick);
    }
    $('track').hidden = !groups.length || (groups.length === 1 && groups[0].items.length < 7);
    $('position').hidden = !groups.length;
    rail.setAttribute('aria-valuemax', groups.length);
    rail.replaceChildren(ticks);
    results.replaceChildren(rows);
    results.style.paddingBottom = '';
    if (!groups.length) results.append(empty);
    viewport.scrollTop = 0;
    measure();
  };
}
