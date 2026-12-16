// The key stays on this device. Only store an authenticated encrypted response in Cache Storage.
const keyName = 'game-skills.personal.key';
const dataURL = new URL('./personal.bin', location.href);
const cacheName = 'personal-library-v1';
const revision = 'bb2ba6de1f7ccead7a878af011381212bf806c151e1cf0333039daf51e2b0e57';

async function currentEdition(response) {
  if (!revision) return true;
  const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('') === revision;
}

function takeCode() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const code = hash.get('unlock');
  if (code !== null) history.replaceState(null, '', location.pathname);
  return code;
}

function savedCode() {
  try {
    return localStorage.getItem(keyName);
  } catch {
    return null;
  }
}

async function decrypt(response, code) {
  const keyBytes = Uint8Array.from(code.match(/../g), pair => parseInt(pair, 16));
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.subarray(0, 12) }, key, bytes.subarray(12)
  );
  const data = JSON.parse(new TextDecoder().decode(plain));
  if (!Array.isArray(data.entries) || data.entries.length === 0) throw new Error('empty library');
  return data.entries;
}

async function readLibrary(code, refresh) {
  let cache;
  let stored;
  try {
    cache = await caches.open(cacheName);
    stored = await cache.match(dataURL);
  } catch {
    // Private browsing may disable storage while still allowing in-memory reading.
  }
  if (stored && !refresh && await currentEdition(stored)) {
    try {
      return { entries: await decrypt(stored.clone(), code), cached: true };
    } catch {
      stored = null;
    }
  }
  let response;
  try {
    const download = new URL(dataURL);
    if (revision) download.searchParams.set('rev', revision.slice(0, 16));
    response = await fetch(download, { cache: 'reload' });
    if (!response.ok || !await currentEdition(response)) throw new Error('missing data');
  } catch {
    if (stored) return { entries: await decrypt(stored, code), cached: true, stale: !await currentEdition(stored) };
    throw new Error('资料包暂时无法下载，请联网后重试。');
  }
  const entries = await decrypt(response.clone(), code);
  let cached = false;
  if (cache) {
    try {
      await cache.put(dataURL, response);
      cached = true;
    } catch {
      // The book can still be viewed if the device is out of storage space.
    }
  }
  return { entries, cached };
}

const startupCode = takeCode();

export function setupPersonal(changeCatalog) {
  const form = document.getElementById('unlock-form');
  const button = document.getElementById('personal');
  const dialog = document.getElementById('access');
  const input = document.getElementById('code');
  const submit = document.getElementById('unlock');
  const status = document.getElementById('access-status');
  const notice = document.getElementById('personal-notice');
  const signOut = document.getElementById('sign-out');
  let activeCode = null;

  function showAccess() {
    status.textContent = '';
    dialog.showModal();
  }

  async function unlock(value, refresh) {
    const code = value.toLowerCase().replace(/[\s-]/g, '');
    input.value = '';
    if (!/^[0-9a-f]{32}$/.test(code)) {
      status.textContent = '请填写完整的 32 位个人码。';
      if (!dialog.open) dialog.showModal();
      return;
    }
    submit.disabled = true;
    button.disabled = true;
    status.textContent = '正在解锁原文…';
    notice.textContent = '正在解锁原文…';
    try {
      const { entries, cached, stale } = await readLibrary(code, refresh);
      changeCatalog(entries);
      activeCode = code;
      button.textContent = '原文已解锁';
      form.hidden = true;
      signOut.hidden = false;
      document.getElementById('access-title').textContent = '个人版';
      document.getElementById('access-info').textContent = '本机退出后，需重新扫码或输入个人码才能查阅原文。';
      try {
        localStorage.setItem(keyName, code);
      } catch {
        // A private window may reject localStorage access.
      }
      notice.textContent = savedCode() !== code ? '当前浏览器无法记住个人码，下次打开需重新解锁。'
        : stale ? '正在使用旧版离线资料，联网后重开可更新。'
        : cached ? '本机已缓存原文' : '已解锁，浏览器未能保存离线资料包。';
      dialog.close();
    } catch (error) {
      notice.textContent = '';
      status.textContent = error.message.startsWith('资料包') ? error.message : '解锁失败，请核对个人码并重试。';
      if (!dialog.open) dialog.showModal();
    } finally {
      submit.disabled = false;
      button.disabled = false;
    }
  }

  button.onclick = showAccess;
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclose = () => { input.value = ''; };
  form.onsubmit = event => {
    event.preventDefault();
    unlock(input.value, true);
  };
  signOut.onclick = () => {
    try {
      localStorage.removeItem(keyName);
    } catch {
      if (savedCode()) {
        status.textContent = '未能清除个人码，请在浏览器中清除本站数据。';
        return;
      }
    }
    location.reload();
  };

  // Returning from another tab, or rescanning a QR code in an open PWA.
  function checkSession() {
    if (activeCode && savedCode() !== activeCode) location.reload();
  }
  window.addEventListener('storage', event => {
    if (!event.key || event.key === keyName) checkSession();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) checkSession();
  });
  window.addEventListener('hashchange', () => {
    const code = takeCode();
    if (code !== null) unlock(code, true);
  });

  const code = startupCode ?? savedCode();
  if (code !== null) return unlock(code, startupCode !== null);
}
