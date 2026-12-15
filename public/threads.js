import { currentThread } from './ai-context.js';
import { t } from './i18n.js';

export function conversations(state, query = '') {
  const groups = new Map(state.threads.map(thread => [thread.id, { ...thread, messages: [] }]));
  for (const message of state.messages) groups.get(message.thread_id)?.messages.push(message);
  const term = query.trim().toLowerCase();
  return Array.from(groups.values()).map(thread => {
    const first = thread.messages.find(m => m.role === 'user')?.content;
    const title = thread.title || first?.slice(0, 60) || t('新对话');
    return { ...thread, title };
  }).filter(thread => !term || thread.title.toLowerCase().includes(term) ||
    thread.messages.some(m => m.content.toLowerCase().includes(term)));
}

export function threadBar(state, esc, icon) {
  if (state.demo || !state.threads?.length) return '';
  const active = conversations(state).find(item => item.id === currentThread(state));
  const disabled = state.busy ? 'disabled' : '';
  return `<div class="thread-bar">
    <button data-thread="history" ${disabled}>${icon('clock')}<span>${t('历史对话')}</span></button>
    <strong>${esc(active?.title || t('新对话'))}</strong>
    <button data-thread="new" ${disabled}>${icon('plus')}${t('新对话')}</button>
  </div>`;
}

export function createThreads(state, ui) {
  const { api, render, esc, openModal, closeModal, field, modalFooter, loadState, scrollChat, notifyError } = ui;
  const drafts = new Map();
  let saving = false;

  function select(id) {
    const before = currentThread(state);
    if (id !== before) {
      if (state.draft) drafts.set(before, state.draft);
      else drafts.delete(before);
      state.draft = drafts.get(id) || '';
      state.threadId = id;
    }
  }
  function sync() {
    const ids = new Set(state.threads.map(item => item.id));
    if (state.threadId && !ids.has(state.threadId)) state.draft = '';
    if (!ids.has(state.threadId)) state.threadId = state.threads[0]?.id;
    for (const id of drafts.keys()) if (!ids.has(id)) drafts.delete(id);
  }
  function results(query) {
    const list = conversations(state, query);
    return list.map(({ id, title, messages, updated_at }) => `
      <div class="thread-row" role="group" aria-label="${esc(title)}" data-id="${esc(id)}">
        <button data-thread="select" aria-current="${id === currentThread(state)}">
          <strong>${esc(title)}</strong>
          <small>${esc(updated_at.slice(0, 10))} · ${messages.length} ${t('条消息')}</small>
        </button>
        <button class="text-button" data-thread="rename">${t('重命名')}</button>
        <button class="text-button" data-thread="delete">${t('删除')}</button>
      </div>`).join('') || `<p>${t('没有匹配的对话。')}</p>`;
  }
  async function save(method, id, title) {
    if (saving || state.busy) return;
    const owner = state.user;
    const current = currentThread(state);
    saving = true;
    try {
      const result = await api('/api/threads', method, { id, title, ownerId: owner.id });
      if (state.user !== owner) return;
      if (method === 'POST' || (method === 'DELETE' && current === id)) select(result.selected);
      state.threads = result.threads;
      sync();
      if (method === 'DELETE') state.messages = state.messages.filter(m => m.thread_id !== id);
      if (document.querySelector('dialog[open] #thread-form')) closeModal();
      render();
      scrollChat();
    } catch (e) {
      if (state.user !== owner) return;
      if (e.status === 409) {
        closeModal();
        await loadState();
        render();
      }
      const error = document.querySelector('dialog[open] #thread-form .form-error');
      if (error && e.status !== 409) error.textContent = e.message;
      else notifyError(e.message);
    } finally {
      if (state.user === owner) saving = false;
    }
  }
  function action(button) {
    if (!state.user || state.busy || saving) return;
    const op = button.dataset.thread;
    if (op === 'new') return save('POST');
    if (op === 'history') {
      openModal(t('历史对话'), `<label class="field">${t('搜索标题或消息')}
        <input type="search" id="thread-search" autocomplete="off" autofocus></label>
        <div id="thread-results">${results('')}</div>`);
      document.getElementById('thread-search').focus();
      return;
    }
    const id = button.closest('[data-id]').dataset.id;
    const thread = conversations(state).find(item => item.id === id);
    if (!thread) return;
    if (op === 'select') {
      select(id);
      closeModal();
      render();
      scrollChat();
      return;
    }
    const rename = op === 'rename';
    openModal(rename ? t('重命名对话') : t('删除对话'), `<form id="thread-form" data-id="${esc(id)}" data-method="${rename ? 'PUT' : 'DELETE'}">
      ${rename ? field('title', t('对话标题'), 'text', thread.title, 'required maxlength="60"') :
        `<p>${esc(thread.title)}</p><p>${t('将永久删除这段对话及其消息，不影响训练记录和已用额度。')}</p>`}
      ${modalFooter(rename ? t('保存') : t('确认删除'))}</form>`);
  }
  return {
    action, sync, get saving() { return saving; },
    search(query) { document.getElementById('thread-results').innerHTML = results(query); },
    submit(form) { return save(form.dataset.method, form.dataset.id, new FormData(form).get('title') ?? undefined); },
    reset() { state.threadId = undefined; state.threads = []; drafts.clear(); saving = false; }
  };
}

// Preserve conversation boundaries in the existing audited, read-only admin view.
export function threadTranscript(data, esc) {
  return conversations(data).filter(thread => thread.messages.length).map(({ title, messages }) =>
    `<details><summary>${esc(title)}</summary>${messages.map(m =>
      `<p><strong>${m.role === 'user' ? t('用户') : 'AI'}</strong><br>${esc(m.content)}</p>`).join('')}</details>`
  ).join('') || `<p>${t('暂无对话。')}</p>`;
}
