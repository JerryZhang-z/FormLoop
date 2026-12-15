import { formatAnswer } from './answer.js';
import { previewId } from './ai-context.js';
import { reportTitle } from './week.js';
import { language, t } from './i18n.js';

// Ordinary questions and weekly reports share a single in-flight request and quota.
export async function askCoach(state, { weekly, snapshot, data }, ui) {
  const { api, openAuth, closeModal, threads, render, scrollChat, island, loadState } = ui;
  if (state.demo) {
    openAuth('login');
    return;
  }
  if (state.busy || threads.saving) return;
  if (!state.config.aiConfigured) throw Error(t('AI 暂未启用，问题未发送。'));
  if (data.aiConsent !== 'on') throw Error(t('请先确认本次 AI 分析的数据发送。'));
  if (!snapshot) return;
  const question = weekly ? reportTitle(snapshot, language) : data.question.trim();
  if (!question) return;
  const owner = state.user;
  const threadId = state.threadId;
  const replyLanguage = language;
  state.busy = true;
  if (weekly) {
    closeModal();
    state.page = 'ai';
    window.scrollTo({ top: 0, behavior: 'instant' });
  } else state.draft = '';
  state.pendingQuestion = question;
  state.partial = '';
  render();
  scrollChat();
  const finish = island.start({ title: weekly ? '正在生成周报' : 'AI 正在回答', page: 'ai', link: '查看对话' });
  try {
    const payload = weekly
      ? { report: 'weekly', snapshot }
      : { question, previewId: await previewId(snapshot, owner.id, state.config.aiProviderName) };
    if (state.user !== owner) return;
    let painting = false;
    const result = await api('/api/ai/chat', 'POST', { ...payload, threadId, aiConsent: true, language: replyLanguage, stream: true }, text => {
      if (state.user !== owner || state.threadId !== threadId) return;
      state.partial = text;
      if (painting) return;
      painting = true;
      requestAnimationFrame(() => {
        painting = false;
        const box = document.getElementById('chat-body'), bubble = document.getElementById('partial-answer');
        if (!bubble || !box || state.user !== owner || !state.busy) return;
        const following = box.scrollHeight - box.clientHeight - box.scrollTop < 65;
        bubble.innerHTML = formatAnswer(state.partial);
        if (following) scrollChat();
      });
    });
    if (state.user !== owner) return;
    state.usage = result.usage;
    state.threads = result.threads;
    threads.sync();
    finish({ kind: 'success', title: weekly ? '周报已生成' : 'AI 已回答', page: 'ai', link: '查看对话' });
    for (const message of result.messages) {
      if (!state.messages.some((m) => m.id === message.id)) state.messages.push(message);
    }
  } catch (e) {
    if (state.user !== owner) return;
    finish({ kind: 'error', title: weekly ? '周报未生成' : '回答未生成', detail: e.message,
      page: weekly ? 'trends' : 'ai', link: '返回核对' });
    if (!weekly && state.threadId === threadId) state.draft = question;
    if (weekly && state.page === 'ai') state.page = 'trends';
    if (e.status === 409) {
      const config = await api('/api/config');
      if (state.user !== owner) return;
      state.config = config;
      await loadState();
      if (state.user !== owner) return;
    }
  } finally {
    if (state.user === owner) {
      state.pendingQuestion = '';
      state.partial = '';
      state.busy = false;
      if (state.page === 'ai' || (weekly && state.page === 'trends')) {
        render();
        if (state.page === 'ai') scrollChat();
      }
    }
  }
}
