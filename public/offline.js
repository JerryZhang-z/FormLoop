import { t } from './i18n.js';

const marker = 'xunlian.offlineOwner';
let connection;
function db() {
  return connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('xunlian-outbox', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('keys');
      request.result.createObjectStore('entries', { keyPath: 'id' }).createIndex('owner', 'owner');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(table, write, operation) {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(table, write ? 'readwrite' : 'readonly');
    const request = operation(tx.objectStore(table));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
const keyFor = owner => run('keys', false, keys => keys.get(owner));
const rows = owner => run('entries', false, entries => entries.index('owner').getAll(owner));
const remove = id => run('entries', true, entries => entries.delete(id));
const bytes = value => new TextEncoder().encode(value);

export function deviceOwner() {
  try { return localStorage.getItem(marker); } catch { return null; }
}
export function detach() {
  try { localStorage.removeItem(marker); } catch { /* Storage blocked */ }
}

export async function enable(owner) {
  if (!await keyFor(owner)) {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await run('keys', true, keys => keys.add(key, owner));
  }
  localStorage.setItem(marker, owner);
}
export async function forget(owner) {
  if (deviceOwner() === owner) detach();
  for (const { id } of await rows(owner)) await remove(id);
  await run('keys', true, keys => keys.delete(owner));
}

export async function enqueue(owner, entry) {
  const key = await keyFor(owner);
  if (!key || deviceOwner() !== owner) throw Error(t('请先联网登录并开启离线记录。'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const id = entry.submissionId;
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bytes(owner + id) },
    key, bytes(JSON.stringify(entry)));
  await run('entries', true, entries => entries.add({ owner, id, iv, cipher, time: Date.now() }));
}

export async function pending(owner) {
  return (await rows(owner)).length;
}

export async function sync(owner, post) {
  const key = await keyFor(owner);
  let count = 0;
  for (const row of (await rows(owner)).sort((a, b) => a.time - b.time)) {
    if (deviceOwner() !== owner) break;
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: row.iv, additionalData: bytes(owner + row.id) },
      key, row.cipher);
    const item = JSON.parse(new TextDecoder().decode(plain));
    if (item.ownerId !== owner || item.submissionId !== row.id) throw Error(t('离线记录与账户不匹配。'));
    const saved = await post(item);
    if (!saved?.id) throw Error(t('尚未同步，请联网后重试。'));
    await remove(row.id);
    count++;
  }
  return count;
}

export function offlinePanel(owner, count) {
  if (!owner) return '';
  const enabled = owner === deviceOwner();
  return `<section class="card install-panel">
    <div><h2>${t('离线记录')}</h2>
      <p>${t('仅在私人设备开启。新增记录暂存在此浏览器，联网并打开 FormLoop · 循练 后同步。清除网站数据会丢失未同步记录。')}</p>
      <p>${t('本机待同步')} · <b>${count}</b></p></div>
    <button class="button secondary small" data-action="offline-toggle">${enabled ? t('关闭离线记录') : t('开启离线记录')}</button>
    ${enabled && count ? '<button class="button small" data-action="sync-now">' + t('立即同步') + '</button>' : ''}
  </section>`;
}
