import * as outbox from './offline.js';
import { readAnswer, formatAnswer } from './answer.js';
import { enhancePickers } from './picker.js';
import { enableLens } from './lens.js';
import { createIsland } from './island.js';
import { modalMotion } from './motion.js';
import { createPlanner, todayPlan } from './plan-view.js';
import { enableTooltips } from './tooltips.js';
import { initMobile, installPanel, installApp, mobileNav } from './mobile.js';
import { progressView } from './progress-view.js';
import { newRecord } from './progress.js';
import { calendarView, bindCalendar } from './calendar-view.js';
import { moveDay } from './calendar.js';
import { enableChartDetails } from './chart-interactions.js';
import { themeButton, appearancePanel, setAppearance, syncAppearance } from './appearance.js';
import { favoriteButton, favoriteChoices, favoriteShelf, fillTraining, saveOption } from './favorites.js';
import { exerciseKey, exerciseTemplate } from './exercise.js';
import { weekSnapshot, reportTitle } from './week.js';
import { weeklyEntry, weeklyPreview } from './weekly-view.js';
import { t, language, locale, setLanguage, initLanguage, responseText, countLabel } from './i18n.js';
import { chatSnapshot, previewId } from './ai-context.js';
import { coachCard, coachView } from './coach.js';
import { dailyMessage } from './daily-message.js';

initLanguage();
initMobile();
enableTooltips();
enableLens();
const $ = (selector, node = document) => node.querySelector(selector);
const app = $('#app'),
  dialog = $('#dialog');
enableChartDetails(app);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const paths = {
  plan: '<rect x="5" y="4" width="14" height="17" rx="3"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m8 13 3 3 5-6"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H3v1a5 5 0 0 0 5 5m9-6h4v1a5 5 0 0 1-5 5M12 14v5m-4 1h8"/>',
  pulse: '<path d="M3 13h5l3-9 4 17 3-10h3"/>',
  home: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  spark:
    '<path d="m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6L12 3Z"/><path d="m20 2 .8 2.2L23 5l-2.2.8L20 8l-.8-2.2L17 5l2.2-.8Z"/>',
  book: '<path d="M5 3h13a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2Z"/><path d="M3 17h17M8 7h7M8 11h5"/>',
  body: '<path d="M9 3h6M12 3v4m-5 2 5-2 5 2-2 6v6M7 21v-6L5 9m4 6h6"/><circle cx="12" cy="4" r="2"/>',
  chart: '<path d="M4 3v17h17M8 15l4-5 4 2 5-7"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  settings:
    '<path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  weight: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 8a6 6 0 0 1 8 0l-4 5Z"/>',
  fire: '<path d="M13 3c1 6 7 6 7 12a8 8 0 0 1-16 0c0-4 3-6 4-8 0 3 2 4 3 3s2-4 2-7Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  monitor: '<rect x="3" y="4" width="18" height="13" rx="3"/><path d="M12 17v3m-4 0h8"/>',
  moon: '<path d="M20 15a8.5 8.5 0 0 1-11-11A9 9 0 1 0 20 15Z"/>',
  dumbbell: '<path d="m7 7 10 10M4 4l4 4M16 16l4 4M2 6l4-4M18 22l4-4M3 11l8-8M13 21l8-8"/>',
  food: '<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M19 21V3c-4 2-5 8-1 9h1"/>',
  heart:
    '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M8 15h2M14 15h2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  edit: '<path d="m14 4 6 6M4 20l5-1L21 7a2 2 0 0 0-4-4L5 15l-1 5Z"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
  logout: '<path d="M9 4H4v16h5m5-13 5 5-5 5M8 12h11"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:
    '<path d="m3 3 18 18M10.5 5.1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3.1 3.8M6.1 6.1C3.4 8.1 2 12 2 12s3.5 7 10 7a11 11 0 0 0 5.9-1.9M10 10a3 3 0 0 0 4 4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.1"/>',
  users:
    '<circle cx="9" cy="8" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 4a4 4 0 0 1 0 8M20 21v-3a6 6 0 0 0-2-4"/>'
};
const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.pulse}</svg>`;
const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
function dayAgo(n) {
  const d = new Date(today() + 'T12:00:00+08:00');
  d.setUTCDate(d.getUTCDate() - n);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
}
const dateLabel = (date, short = false) =>
  new Intl.DateTimeFormat(
    locale(),
    short
      ? { month: language === 'en' ? 'short' : 'numeric', day: 'numeric', timeZone: 'Asia/Shanghai' }
      : { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'Asia/Shanghai' }
  ).format(new Date(date + 'T12:00:00+08:00'));
const num = (v, decimals = 1) =>
  v == null || !Number.isFinite(Number(v)) ? '—' : Number(v).toFixed(decimals).replace(/\.0$/, '');
function intensityLabels() {
  return [t('轻松'), t('较轻松'), t('中等'), t('较吃力'), t('高强度')];
}
function kindNames() {
  return {
    training: t('运动'),
    nutrition: t('饮食'),
    sleep: t('睡眠'),
    recovery: t('恢复'),
    body: t('身体指标')
  };
}
const kindIcons = { training: 'dumbbell', nutrition: 'food', sleep: 'moon', recovery: 'heart', body: 'body' };
let state = {
  user: null,
  demo: true,
  entries: [],
  favorites: [],
  goal: {},
  plans: { active: null, draft: null },
  messages: [],
  goalHistory: [],
  config: {},
  usage: { used: 0, remaining: 20, limit: 20 },
  page: 'overview',
  chartDays: 7,
  chartMetric: 'weight',
  recordTab: 'all',
  calendarDate: null,
  restDays: [],
  recordFilter: '',
  adminUsers: [],
  busy: false,
  draft: ''
};
let editEntry = null,
  lastFocus,
  passwordFieldSequence = 0;
const island = createIsland($('#island'), icon, dialog);
const modal = modalMotion(dialog);
const planner = createPlanner(state, {
  api, today, icon, esc, field, selectField, render, toast, island, openModal, closeModal, modalFooter, loadState
});
let greetingDate = today();
async function api(path, method = 'GET', data, onText) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: data === undefined ? {} : { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data)
  }).catch(() => {
    throw Object.assign(Error(t('连接中断，操作结果尚未确认。请联网后先核对记录。')), { network: true });
  });
  const type = response.headers.get('content-type') || '';
  if (onText && response.ok && type.includes('application/x-ndjson')) {
    try { return await readAnswer(response, onText); }
    catch (error) {
      if (error instanceof TypeError) throw Error(t('回答传输中断，请先核对对话记录。'));
      throw error;
    }
  }
  if (!type.includes('application/json'))
    throw Error(t('当前为静态页面预览，注册和保存需要启动本机服务器。'));
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && state.user && result.code === 'SESSION_REQUIRED') {
      if (dialog.open) closeModal();
      state.page = 'overview';
      demoData();
      render();
    }
    throw Object.assign(Error(responseText(result.error) || t('操作未完成，请稍后再试。')), {
      status: response.status
    });
  }
  return result;
}
function toast(message, kind = 'success') {
  island.show({ title: message, kind });
}
function notifyError(message) {
  island.show({ title: '操作未完成', detail: message, kind: 'error' }, 'error');
}
let offlineOwner = null, pendingCount = 0, syncing = false;
const account = () => state.user?.id || offlineOwner;
const enabled = () => !!account() && account() === outbox.deviceOwner();

async function recount(owner) {
  const count = await outbox.pending(owner);
  if (owner === account()) pendingCount = count;
}

async function connectOutbox() {
  const owner = state.user?.id;
  if (!owner) return;
  if (outbox.deviceOwner() !== owner) outbox.detach();
  if (!window.indexedDB) return;
  try {
    await recount(owner);
    if (pendingCount && account() === owner && !enabled()) await outbox.enable(owner);
  } catch { /* Normal online use does not require device storage. */ }
}

async function synchronize(manual = false) {
  if (syncing || !navigator.onLine || dialog.open) return;
  if (offlineOwner) return location.reload();
  if (!enabled()) return;
  const owner = account();
  syncing = true;
  try {
    const count = await outbox.sync(owner, item => api('/api/entries', 'POST', item));
    if (owner !== account()) return;
    if (count || pendingCount || manual) {
      await recount(owner);
      await loadState();
      if (owner !== account()) return;
      planner.remember($('#plan-setup'));
      render();
      toast(t('离线记录已同步。'));
    }
  } catch (e) {
    if (owner === account()) notifyError(e.status ? e.message : t('尚未同步，请联网后重试。'));
  } finally { syncing = false; }
}

function demoData() {
  outbox.detach();
  pendingCount = 0;
  offlineOwner = null;
  planner.reset();
  island.clear();
  state.plans = { active: null, draft: null };
  Object.assign(state, {
    user: null,
    demo: true,
    entries: [],
    messages: [],
    goalHistory: [],
    adminUsers: [],
    draft: '',
    pendingQuestion: '',
    partial: '',
    busy: false,
    progressKey: null,
    progressMetric: null,
    calendarDate: null,
    recordFilter: '',
    recordTab: 'all',
    reminderDismissed: false
  });
  editEntry = null;
  fillSamples();
}
function fillSamples() {
  state.entries = [];
  const weights = [70.8, 70.5, 70.6, 70.3, 70.2, 70, 69.8];
  const sleeps = [7.1, 7.6, 6.8, 7.4, 7.9, 7.3, 7.8];
  const add = (kind, date, data) =>
    state.entries.push({
      id: `demo-${state.entries.length}`,
      kind,
      date,
      data,
      created_at: `${date}T10:00:00Z`
    });
  weights.forEach((weight, i) => {
    const date = dayAgo(6 - i);
    add('body', date, {
      height: 175,
      weight,
      bodyFat: 19.2 - i * 0.1,
      waist: 81 - i * 0.15,
      heartRate: 65 - i * 0.4,
      hip: 95,
      chest: 94,
      thigh: 55,
      arm: 32,
      source: t('示例数据')
    });
    const wake = Math.round(sleeps[i] * 60) - 50;
    const clock = [Math.floor(wake / 60), wake % 60].map((v) => String(v).padStart(2, '0')).join(':');
    add('sleep', date, {
      duration: sleeps[i],
      start: `${dayAgo(7 - i)}T23:10:00+08:00`,
      end: `${date}T${clock}:00+08:00`,
      quality: 4
    });
    add('nutrition', date, {
      meal: '午餐',
      food: t('鸡胸肉、杂粮饭、时蔬'),
      portion: t('一份鸡胸肉、一碗饭、两拳蔬菜'),
      calories: 680 + i * 15,
      protein: 42,
      source: '估算',
      time: '12:30',
      supplement: ''
    });
    if ([0, 2, 4, 6].includes(i))
      add('training', date, {
        type: i === 4 ? '跑步' : '健身',
        name: i === 6 ? t('杠铃深蹲') : i === 4 ? t('轻松跑') : t('杠铃卧推'),
        part: i === 6 ? t('腿部') : t('全身'),
        weight: i === 6 ? 80 : i === 4 ? null : 52.5 + i * 1.25,
        duration: i === 6 ? 55 : 45,
        intensity: i === 6 ? 4 : 3,
        time: '16:30'
      });
  });
  add('nutrition', today(), {
    meal: '早餐',
    food: t('燕麦、鸡蛋与牛奶'),
    portion: t('一碗燕麦、两个鸡蛋、一杯牛奶'),
    calories: 520,
    protein: 28,
    source: '估算',
    time: '08:30',
    supplement: ''
  });
  add('recovery', today(), {
    fatigue: 2,
    soreness: 2,
    part: t('腿部'),
    pain: '',
    note: t('状态不错，轻微酸胀')
  });
  state.favorites = state.entries
    .filter(entry => entry.kind === 'training').slice(-3).reverse()
    .map(entry => ({ id: entry.id, data: exerciseTemplate(entry.data) }));
  // Older fictional sessions illustrate the annual view without changing the recent week.
  state.restDays = [dayAgo(1)];
  const anchor = today();
  let seed = 71;
  for (let i = 7; i <= 365; i++) {
    const date = moveDay(anchor, -i);
    seed = (seed * 48271) % 2147483647;
    const n = seed % 101;
    if (n >= 84) state.restDays.push(date);
    if (n >= 47) continue;
    if (n < 4) add('training', date, {
      type: '跑步', name: t('轻松跑'), part: t('全身'), weight: null,
      time: '08:30', duration: 20, intensity: 2
    });
    const run = n >= 4 && n % 3 === 0;
    const squat = n % 2 === 0;
    const basketball = n % 7 === 0;
    const weight = (squat ? 75 : 50) - Math.floor(i / 38) * 2.5 + (n % 5 - 2) * 2.5;
    add('training', date, {
      type: basketball ? '篮球' : run ? '跑步' : '健身',
      name: basketball ? t('半场篮球') : run ? t('轻松跑') : squat ? t('杠铃深蹲') : t('杠铃卧推'),
      part: t('全身'), weight: basketball || run ? null : weight, time: '17:00',
      duration: 15 + (n * 7 % 18) * 5, intensity: 1 + n % 4
    });
  }
  state.goal = {
    mode: '减脂',
    targetWeight: 67,
    targetWaist: 77,
    weeklyTraining: 4,
    sleepHours: 8,
    protein: 120,
    calories: 2100
  };
  state.usage = {
    used: 0,
    remaining: state.config.monthlyLimit || 20,
    limit: state.config.monthlyLimit || 20
  };
}
async function loadState() {
  const owner = state.user;
  const data = await api('/api/state');
  if (owner === state.user && data.ownerId !== owner?.id) {
    demoData();
    render();
    throw Error(t('登录账户已切换，请刷新页面。'));
  }
  if (owner === state.user) Object.assign(state, data, { favorites: data.favorites ?? [], demo: false });
}
function latestBody() {
  return [...state.entries]
    .filter((e) => e.kind === 'body')
    .sort(
      (a, b) => b.date.localeCompare(a.date) || (b.created_at || '').localeCompare(a.created_at || '')
    )[0];
}
function daily(date = today()) {
  return state.entries.filter((e) => e.date === date);
}
function dailyStats(date = today()) {
  const entries = daily(date),
    meals = entries.filter((e) => e.kind === 'nutrition'),
    training = entries.filter((e) => e.kind === 'training');
  return {
    calories: meals.some((e) => e.data.calories != null)
      ? meals.reduce((s, e) => s + (e.data.calories || 0), 0)
      : null,
    protein: meals.some((e) => e.data.protein != null || e.data.supplementProtein != null)
      ? meals.reduce((s, e) => s + (e.data.protein || 0) + (e.data.supplementProtein || 0), 0)
      : null,
    sleep: entries.filter((e) => e.kind === 'sleep').reduce((s, e) => s + e.data.duration, 0) || null,
    training: training.length ? training.reduce((s, e) => s + e.data.duration, 0) : null,
    trainingCount: training.length
  };
}
function weeklyTraining() {
  return state.entries.filter((e) => e.kind === 'training' && e.date >= dayAgo(6) && e.date <= today())
    .length;
}
function pageHead(title, description, action = '') {
  return `<div class="page-head"><div><div class="eyebrow">YOUR EVERYDAY, BETTER.</div><h1>${title}</h1><p>${description}</p></div>${action}</div>`;
}
const addButton = (label = t('记录今天'), kind = '') =>
  `<button class="button" data-action="add" data-kind="${kind}">${icon('plus')}${label}</button>`;
function headerDate() {
  return new Intl.DateTimeFormat(locale(), {
    month: 'short',
    day: 'numeric',
    timeZone: 'Asia/Shanghai'
  }).format(new Date());
}
function navItem(page, name, symbol) {
  const hints = {
    overview: t('查看今日运动与饮食'),
    ai: t('根据记录解答疑问'),
    plan: t('安排未来七天训练'),
    records: t('记录运动、饮食和睡眠'),
    calendar: t('按日期回顾训练'),
    progress: t('查看动作进步与纪录'),
    body: t('更新体重与围度'),
    trends: t('对比各项数据变化'),
    goals: t('设定目标，跟踪进度'),
    settings: t('管理账户与外观'),
    admin: t('管理用户与额度')
  };
  return `<button class="nav-item ${state.page === page ? 'active' : ''}" data-page="${page}" ${state.page === page ? 'aria-current="page"' : ''}>${icon(symbol)}<span class="nav-copy">${name}<small>${hints[page]}</small></span></button>`;
}
function render() {
  if (offlineOwner) {
    app.innerHTML = `<main id="main" class="content offline-space">
      <header class="plan-line"><span class="brand-mark">${icon('pulse')}</span>
        <div class="eyebrow">XUNLIAN · OFFLINE</div>
        <button class="button secondary small" data-action="reconnect">${t('重新连接')}</button></header>
      <section class="card section-card">
        <div class="plan-line"><h1>${t('离线记录')}</h1><span class="tag">${t('本机待同步')} · ${pendingCount}</span></div>
        <p>${t('仅可新增记录。联网后请使用原账户同步。')}</p>
        ${recordChoices()}
      </section>
    </main>`;
    return;
  }
  const names = {
    overview: t('今日概览'),
    ai: t('AI 健身助手'),
    plan: t('训练计划'),
    records: t('每日记录'),
    calendar: t('训练日历'),
    progress: t('训练进步'),
    body: t('身体档案'),
    trends: t('数据趋势'),
    goals: t('我的目标'),
    settings: t('个人设置'),
    admin: t('管理后台')
  };
  const name = state.user?.name || t('体验用户');
  app.innerHTML = `<div class="layout"><aside class="sidebar" aria-label="${t('主导航')}"><div class="brand"><div class="brand-mark">${icon('pulse')}</div><div><div class="brand-title">${t('循练')}</div><div class="brand-tag">FIND YOUR RHYTHM</div></div></div><div class="nav-caption">${t('我的健康空间')}</div><nav class="nav">${navItem('overview', t('今日概览'), 'home')}${navItem('ai', t('AI 健身助手'), 'spark')}${navItem('plan', t('训练计划'), 'plan')}${navItem('records', t('每日记录'), 'book')}${navItem('calendar', t('训练日历'), 'calendar')}${navItem('progress', t('训练进步'), 'trophy')}${navItem('body', t('身体档案'), 'body')}${navItem('trends', t('数据趋势'), 'chart')}${navItem('goals', t('我的目标'), 'target')}</nav><div class="sidebar-bottom">${state.user?.role === 'admin' ? navItem('admin', t('管理后台'), 'shield') : ''}${navItem('settings', t('个人设置'), 'settings')}<div class="trial-card"><div class="eyebrow">${t('一点一滴，都是进步')}</div><p>${t('AI 试用额度')} <strong>${state.usage.remaining} / ${state.usage.limit}</strong></p><div class="trial-meter"><span style="width:${Math.max(0, Math.min(100, (state.usage.remaining / state.usage.limit) * 100))}%"></span></div><p style="margin-bottom:0">${t('每月重置 · 小范围免费试用')}</p></div><button class="profile-button" data-action="${state.user ? 'settings' : 'auth'}"><span class="avatar">${esc(name.slice(0, 1))}</span><div><div class="profile-name">${esc(name)}</div><div class="profile-sub">${state.demo ? t('登录，开启你的改变') : t('你的专属运动空间')}</div></div>${icon('chevron')}</button></div></aside><button class="nav-backdrop" data-action="menu" aria-label="${t('关闭导航')}"></button><div class="main-wrap"><header class="topbar"><div class="header-brand"><button class="icon-button mobile-toggle" data-action="menu" aria-label="${t('展开导航')}">${icon('menu')}</button><button class="header-home" data-page="overview" aria-label="${t('循练首页')}"><span class="brand-mark">${icon('pulse')}</span><span class="header-wordmark">${t('循练')}<small>FIND YOUR RHYTHM</small></span></button></div><div class="breadcrumb"><span class="breadcrumb-dot"></span><strong>${names[state.page]}</strong></div><div class="topbar-right"><span class="sync-label"><span class="status-dot"></span>${state.demo ? t('探索你的节奏') : pendingCount ? t('本机待同步') + ' · ' + pendingCount : t('记录已保存')}</span><span class="header-date">${icon('calendar')}<span data-live-date>${headerDate()}</span><span class="header-weekday">${new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'Asia/Shanghai' }).format(new Date())}</span></span>${themeButton(icon)}<button class="icon-button notification-button" data-action="reminder" aria-label="${t('查看提醒')}">${icon('bell')}</button><button type="button" class="language-toggle" data-action="language"
          lang="${language === 'zh' ? 'en' : 'zh-CN'}"
          aria-label="${language === 'zh' ? 'Switch to English' : '切换至中文'}">
          <svg class="icon" aria-hidden="true" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>
          </svg>${language === 'zh' ? 'EN' : '中'}
        </button><button class="header-avatar" data-action="${state.user ? 'settings' : 'auth'}" aria-label="${state.user ? t('打开个人设置') : t('注册或登录')}">${esc(name.slice(0, 1))}</button></div></header><main class="content" id="main">${state.demo ? `<div class="demo-notice"><span>${iconInlineInfo()} ${t('示例数据 · 注册后开启个人空间')}</span><button class="text-button" data-action="auth">${t('注册 / 登录 →')}</button></div>` : ''}<div class="offline-notice" role="status">${enabled() ? t('当前离线，新增记录会暂存在此设备。') : t('当前离线，请联网后再保存。')}</div>
        ${pendingCount ? `<p class="notice">${t('本机待同步')} · ${pendingCount} <button class="text-button" data-action="sync-now">${t('立即同步')}</button></p>` : ''}${pageContent()}<footer class="footer"><span>${t('循练 · 让进步有迹可循')}</span><div class="footer-links"><button class="text-button" data-action="privacy">${t('隐私与数据')}</button><button class="text-button" data-action="about">${t('关于循练')}</button><span>DESIGNED FOR YOUR RHYTHM</span></div></footer></main></div>${mobileNav(state.page, icon)}</div>`;
  enhancePickers(app, icon);
  syncAppearance();
  bindCalendar(app);
}
function iconInlineInfo() {
  return '<span aria-hidden="true">ⓘ</span>';
}
function pageContent() {
  return (
    {
      overview: overviewPage,
      plan: () => pageHead(t('AI 个性化训练计划'), t('先选择可训练的日期和偏好，再核对 AI 将使用的数据。')) + planner.view(),
      records: recordsPage,
      progress: () => pageHead(t('训练进步与个人纪录'), t('选择动作，回顾每一次个人纪录（PR）和最近的变化。'), addButton(t('记录运动'), 'training')) +
        progressView(state, { today: today(), icon, esc }),
      calendar: () => pageHead(t('训练日历'), t('选一天查看或补记。绿色表示训练时长，蓝色表示休息日。')) +
        calendarView(state, { today: today(), icon, dateLabel, recordRows }),
      body: bodyPage,
      trends: trendsPage,
      ai: aiPage,
      goals: goalsPage,
      settings: settingsPage,
      admin: adminPage
    }[state.page] || overviewPage
  )();
}
function stat(label, value, unit, symbol, color, foot, badge = '') {
  return `<article class="card stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon ${color}">${icon(symbol)}</span></div><div class="stat-value">${value}<small>${unit}</small></div><div class="stat-foot">${badge ? `<span class="trend">${badge}</span>` : ''}${foot}</div></article>`;
}
function dailyHeading() {
  const date = today();
  const name = state.user?.name;
  const greeting = name ? (language === 'en' ? `Hello, ${esc(name)}` : `${esc(name)}，你好`) : t('你好');
  const line = dailyMessage(state.user?.id, date);
  return `<section class="daily-heading" aria-labelledby="daily-quote">
    <div class="daily-meta">
      <span class="daily-name">${greeting}</span><span class="daily-rule"></span>
      <time datetime="${date}">${dateLabel(date)}</time>
    </div>
    <h1 id="daily-quote" lang="en" data-daily-message>${esc(line)}</h1>
    ${addButton()}
  </section>`;
}

function overviewPage() {
  const body = latestBody(),
    s = dailyStats(),
    w = weeklyTraining();
  const reminder =
    !state.demo && !state.reminderDismissed && (!body || body.date <= dayAgo(7))
      ? `<div class="notice reminder-banner"><span>${body ? t('大约一周了，有空时更新一下身体指标吧。') : t('开始前，先添加你的身高和体重，让空间更了解你。')}</span><div><button class="button ghost small" data-action="add" data-kind="body">${t('更新指标')}</button><button class="text-button" data-action="dismiss-reminder">${t('稍后')}</button></div></div>`
      : '';
  return `${dailyHeading()}${reminder}${todayPlan(state.plans, today(), esc, icon)}<section class="stats" aria-label="${t('今日数据')}">${stat(t('当前体重'), num(body?.data.weight), 'kg', 'weight', '', body ? (language === 'en' ? `Updated ${dateLabel(body.date, true)}` : `${dateLabel(body.date, true)} 更新`) : t('添加你的第一条身体记录'), body ? t('最近测量') : '')}${stat(t('今日摄入'), num(s.calories, 0), 'kcal', 'fire', 'orange', s.calories != null ? t('来自已记录饮食 · 可能含估算') : t('还没有摄入数据'))}${stat(t('昨晚睡眠'), num(s.sleep), t('小时'), 'moon', 'purple', state.goal.sleepHours ? `${t('目标')} ${num(state.goal.sleepHours)} ${t('小时')}` : t('记录睡眠，了解自己的状态'))}${stat(t('近 7 天运动'), num(w, 0), language === 'en' && w === 1 ? 'session' : t('次'), 'dumbbell', 'blue', state.goal.weeklyTraining ? `${t('每周目标')} ${countLabel(state.goal.weeklyTraining, '次')}` : t('每一次行动都值得记录'))}</section><section class="grid-main"><article class="card"><div class="card-head"><div><h2 class="card-title">${t('身体变化')}</h2><div class="card-subtitle">${t('看见趋势，关注长期的自己')}</div></div>${rangeTabs()}</div>${chartSummary()}${chart('weight', state.chartDays)}<div class="chart-legend"><span><i class="legend-dot"></i>${t('体重记录')}</span><span><i class="legend-dot muted"></i>${t('缺失日期保留空白')}</span></div></article>${coachCard(state, daily(), { esc, icon })}</section><section class="grid-bottom"><article class="card"><div class="card-head"><h2 class="card-title">${t('今天的记录')} <span class="card-subtitle">${countLabel(daily().filter((e) => e.kind !== 'body').length)}</span></h2><button class="button ghost small" data-page="records">${t('全部记录')} ${icon('chevron')}</button></div>${recordTabs(false)}<div class="records-list">${recordRows(
    daily()
      .filter((e) => e.kind !== 'body' && (state.recordTab === 'all' || e.kind === state.recordTab))
      .sort((a, b) => (b.data.time || '00:00').localeCompare(a.data.time || '00:00'))
      .slice(0, 5)
  )}</div></article>${goalCard()}</section>`;
}
function rangeTabs() {
  return `<div class="tabs" aria-label="${t('图表时间范围')}">${[7, 30, 90].map((d) => `<button class="tab ${state.chartDays === d ? 'active' : ''}" data-range="${d}">${d} ${t('天')}</button>`).join('')}</div>`;
}
function chartSummary() {
  const records = state.entries
    .filter((e) => e.kind === 'body' && e.date >= dayAgo(state.chartDays - 1))
    .sort((a, b) => a.date.localeCompare(b.date));
  const latest = records.at(-1)?.data.weight,
    first = records[0]?.data.weight,
    change = latest != null ? latest - first : null;
  return `<div class="chart-summary"><div><span class="label">${t('最近体重')}</span><strong>${num(latest)}<small>kg</small></strong></div><div><span class="label">${t('本时段变化')}</span><strong style="color:#7b9c83">${change != null && change > 0 ? '+' : ''}${num(change)}<small>kg</small></strong></div></div>`;
}
function metricMeta() {
  return {
    weight: [t('体重'), 'kg'],
    bodyFat: [t('体脂率'), '%'],
    waist: [t('腰围'), 'cm'],
    sleep: [t('睡眠时长'), t('小时')],
    calories: [t('摄入热量'), 'kcal'],
    protein: [t('蛋白质'), 'g'],
    training: [t('运动时长'), t('分钟')],
    heartRate: [t('静息心率'), t('次/分')]
  };
}
function chart(metric, days) {
  const points = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = dayAgo(i);
    let value;
    if (['weight', 'bodyFat', 'waist', 'heartRate'].includes(metric))
      value = [...daily(date)]
        .filter((e) => e.kind === 'body' && e.data[metric] != null)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))[0]?.data[metric];
    else value = dailyStats(date)[metric];
    points.push({ date, value: value == null ? null : Number(value) });
  }
  const values = points.filter((p) => p.value != null).map((p) => p.value),
    width = 640,
    height = 207,
    left = 47,
    right = 18,
    top = 26,
    bottom = 33;
  if (!values.length)
    return `<div class="record-empty" style="padding:50px 20px">${icon('chart')}${t('这一时段还没有')} ${metricMeta()[metric][0]} ${t('记录')}<br><small>${t('添加真实记录后，趋势会显示在这里。')}</small></div>`;
  const min = Math.min(...values),
    max = Math.max(...values),
    padding = Math.max((max - min) * 0.35, metric === 'weight' ? 0.4 : metric === 'calories' ? 100 : 0.5),
    low = Math.max(0, min - padding),
    high = max + padding;
  const px = (i) => left + (i / Math.max(1, points.length - 1)) * (width - left - right),
    py = (v) => top + ((high - v) / (high - low || 1)) * (height - top - bottom);
  let grid = '';
  for (let i = 0; i < 4; i++) {
    const y = top + (i / 3) * (height - top - bottom);
    grid += `<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" stroke="#edf1ec" stroke-dasharray="3 5"/><text x="${left - 10}" y="${y + 3}" text-anchor="end">${num(high - (i / 3) * (high - low), metric === 'calories' ? 0 : 1)}</text>`;
  }
  const indexes = [
    ...new Set([
      0,
      Math.round((days - 1) / 4),
      Math.round((days - 1) / 2),
      Math.round((days - 1) * 0.75),
      days - 1
    ])
  ];
  grid += indexes
    .map(
      (i) =>
        `<text x="${px(i)}" y="${height - 9}" text-anchor="middle">${points[i].date.slice(5).replace('-', '/')}</text>`
    )
    .join('');
  let line = '',
    started = false;
  points.forEach((p, i) => {
    if (p.value == null) {
      started = false;
      return;
    }
    line += `${started ? 'L' : 'M'}${px(i).toFixed(2)},${py(p.value).toFixed(2)} `;
    started = true;
  });
  const dots = points
    .map((p, i) =>
      p.value == null
        ? ''
        : `<circle class="chart-dot" cx="${px(i)}" cy="${py(p.value)}" r="3.2" fill="#fff" stroke="#619a7c" stroke-width="1.8" tabindex="0" role="img" aria-label="${p.date}${t('：')}${num(p.value)} ${metricMeta()[metric][1]}"></circle>`
    )
    .join('');
  return `<div class="chart-wrap"><svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="group" aria-label="${t('最近')} ${days} ${t('天')} ${metricMeta()[metric][0]} ${t('趋势，')} ${values.length} ${t('个测量值，最低')} ${num(min)}${t('，最高')} ${num(max)} ${metricMeta()[metric][1]}">${grid}<path class="trend-path" d="${line}" fill="none" stroke="#619a7c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg></div>`;
}
function recordTabs(includeBody = true) {
  return `<div class="record-tabs" aria-label="${t('记录分类')}">${[['all', t('全部'), 'book'], ['training', t('运动'), 'dumbbell'], ['nutrition', t('饮食'), 'food'], ['sleep', t('睡眠'), 'moon'], ...(includeBody ? [['body', t('身体'), 'body']] : [])].map(([key, label, sym]) => `<button class="record-tab ${state.recordTab === key ? 'active' : ''}" data-record-tab="${key}">${key === 'all' ? '' : icon(sym)}${label}</button>`).join('')}</div>`;
}
function entryDescription(e) {
  const d = e.data;
  if (e.kind === 'training')
    return {
      title: d.name,
      detail: `${t(d.type)} · ${d.part || t('未标注部位')} · ${num(d.duration, 0)} ${t('分钟')}${d.weight != null ? ' · ' + num(d.weight) + ' kg' : ''}`,
      badge: intensityLabels()[d.intensity - 1],
      time: d.time || ''
    };
  if (e.kind === 'nutrition')
    return {
      title: `${t(d.meal)} · ${d.food}`,
      detail: `${d.portion}${d.calories != null ? ' · ' + num(d.calories, 0) + ' kcal' : ''}${d.protein != null ? ` ${t('· 蛋白')} ` + num(d.protein) + 'g' : ''}${d.supplement ? ` ${t('· 补剂：')}` + d.supplement : ''}`,
      badge: t(d.source),
      time: d.time || ''
    };
  if (e.kind === 'sleep')
    return {
      title: `${t('睡眠')} ${num(d.duration)} ${t('小时')}`,
      detail: `${t('主观质量')} ${d.quality} ${t('/ 5 · 按完整日期计算')}`,
      badge: t('睡眠记录'),
      time: t('夜间')
    };
  if (e.kind === 'body')
    return {
      title: `${t('体重')} ${num(d.weight)} kg`,
      detail: `${t('身高')} ${num(d.height)} cm${d.waist != null ? ` ${t('· 腰围')} ` + num(d.waist) + ' cm' : ''}${d.bodyFat != null ? ` ${t('· 体脂')} ` + num(d.bodyFat) + '%' : ''}`,
      badge: t('身体指标'),
      time: ''
    };
  return {
    title: `${t('恢复感受 ·')} ${d.part || t('整体状态')}`,
    detail: `${t('疲劳')} ${d.fatigue}${t('/5 · 酸痛')} ${d.soreness}/5${d.pain ? ` ${t('· 疼痛：')}` + d.pain : ''}${d.note ? ' · ' + d.note : ''}`,
    badge: t('主观记录'),
    time: ''
  };
}
function recordRows(entries, dates = false) {
  if (!entries.length)
    return `<div class="record-empty">${icon('book')}${t('这里还没有记录')}<br><button class="button ghost small" data-action="add">${t('从一条小小的记录开始')} ${icon('plus')}</button></div>`;
  const favorites = new Map(state.favorites.map(f => [exerciseKey(f.data), f.id]));
  return entries
    .map((e) => {
      const d = entryDescription(e);
      return `<div class="record-row"><div class="record-symbol ${e.kind}">${icon(kindIcons[e.kind])}</div><div class="record-info"><strong>${esc(d.title)}</strong><p>${esc(d.detail)}</p></div><span class="time">${dates ? esc(dateLabel(e.date, true)) : esc(d.time)}</span><span class="record-badge">${esc(d.badge)}</span><div class="record-actions">${favoriteButton(e, favorites, esc)}<button data-action="edit-entry" data-tip="${t('修改记录')}" data-id="${esc(e.id)}" aria-label="${t('修改')} ${esc(d.title)}">${icon('edit')}</button><button data-action="delete-entry" data-tip="${t('删除记录')}" data-id="${esc(e.id)}" aria-label="${t('删除')} ${esc(d.title)}">${icon('trash')}</button></div></div>`;
    })
    .join('');
}
function goalCard() {
  const body = latestBody(),
    goal = state.goal,
    weight = body?.data.weight,
    initial = state.entries.filter((e) => e.kind === 'body').sort((a, b) => a.date.localeCompare(b.date))[0]
      ?.data.weight;
  const progress =
    initial != null && goal.targetWeight != null && initial !== goal.targetWeight
      ? Math.max(0, Math.min(100, ((weight - initial) / (goal.targetWeight - initial)) * 100))
      : 0;
  return `<article class="card"><div class="card-head"><h2 class="card-title">${t('目标，一步一步来')}</h2><button class="button ghost small" data-action="goal-form" aria-label="${t('编辑目标')}">${icon('edit')}</button></div><div class="goal-content"><div class="goal-heading">${t('体重目标')} ${goal.mode ? `<span class="goal-mode">${esc(t(goal.mode))}</span>` : ''}</div><div class="goal-numbers"><strong>${num(weight)}</strong><small>kg</small><span class="goal-arrow">→</span><strong>${num(goal.targetWeight)}</strong><small>kg</small></div><div class="goal-progress"><span style="width:${progress}%"></span></div><div class="goal-progress-label"><span>${goal.targetWeight ? t('按首条测量与目标计算') : t('设定一个属于你的目标')}</span><span>${num(progress, 0)}%</span></div><div class="goal-mini"><span class="goal-mini-label">${icon('dumbbell')}${t('近 7 天训练')}</span><div class="week-dots">${Array.from({ length: goal.weeklyTraining || 4 }, (_, i) => `<span class="week-dot ${i < weeklyTraining() ? 'done' : ''}">${i < weeklyTraining() ? '✓' : i + 1}</span>`).join('')}</div></div><div class="goal-mini"><span class="goal-mini-label">${icon('moon')}${t('睡眠目标')}</span><strong>${num(goal.sleepHours)} ${t('小时 / 天')}</strong></div></div></article>`;
}
function recordsPage() {
  const filtered = state.entries
    .filter(
      (e) =>
        (state.recordTab === 'all' || e.kind === state.recordTab) &&
        (!state.recordFilter || e.date === state.recordFilter)
    )
    .sort((a, b) => b.date.localeCompare(a.date) || (b.created_at || '').localeCompare(a.created_at || ''));
  return `${pageHead(t('记录，让身体被看见'), t('不必完美记录，只需如实记下。过去的记录也可以补充和修改。'), addButton(t('添加记录')))}${['all', 'training'].includes(state.recordTab) ? favoriteShelf(state, esc, icon) : ''}<article class="card">${recordTabs()}<div class="toolbar" style="padding:0 24px"><div class="filter-group"><label for="record-date" style="color:var(--muted);font-size:11px">${t('按日期查看')}</label><input id="record-date" type="date" value="${state.recordFilter}" max="${today()}"><button class="text-button" data-action="clear-filter" style="font-size:11px;color:var(--green)">${t('全部日期')}</button></div><span class="card-subtitle">${countLabel(filtered.length)}</span></div><div class="records-list">${recordRows(filtered, true)}</div></article>`;
}
function bodyPage() {
  const entry = latestBody(),
    b = entry?.data || {},
    bmi = b.weight && b.height ? b.weight / (b.height / 100) ** 2 : null,
    ratio = b.waist && b.height ? b.waist / b.height : null;
  const metrics = [
    [t('身高'), b.height, 'cm'],
    [t('体重'), b.weight, 'kg'],
    [t('体脂率'), b.bodyFat, '%'],
    [t('腰围'), b.waist, 'cm'],
    [t('静息心率'), b.heartRate, t('次/分')],
    [t('臀围'), b.hip, 'cm'],
    [t('胸围'), b.chest, 'cm'],
    [t('大腿围'), b.thigh, 'cm'],
    [t('上臂围'), b.arm, 'cm'],
    ['BMI', bmi, t('系统计算')],
    [t('腰高比'), ratio, t('系统计算')]
  ];
  const records = state.entries.filter((e) => e.kind === 'body').sort((a, b) => b.date.localeCompare(a.date));
  return `${pageHead(t('身体档案'), t('了解变化，也尊重身体自己的节奏。身高和体重必填，其余均可选填。'), addButton(t('更新身体指标'), 'body'))}<div class="notice">${entry ? `${t('最近更新于')} ${esc(entry.date)}${t('。')}` : t('还没有身体记录。')} ${t('建议大约每周更新一次，可跳过提醒；身高沿用已有值。每次测量尽量保持相同条件。')}</div><div class="measurement-grid">${metrics.map(([label, value, unit]) => `<article class="card measurement"><span>${label}</span><strong>${num(value, label === t('腰高比') ? 2 : 1)}</strong><small>${unit}</small></article>`).join('')}</div><div class="notice info">${t('BMI 不能区分脂肪与肌肉；体脂秤测量会受水分影响。指标用于观察变化，不作为疾病诊断或单次训练恢复结论。')}</div><article class="card"><div class="card-head"><h2 class="card-title">${t('测量历史')}</h2><span class="card-subtitle">${countLabel(records.length)}</span></div><div class="records-list">${recordRows(records, true)}</div></article>`;
}
let previewSnapshot;
function trendsPage() {
  const meta = metricMeta()[state.chartMetric];
  return `${pageHead(t('变化，值得被看见'), t('按天查看真实记录，留意长期趋势。没有记录的日期不会被当作零。'), addButton())}${weeklyEntry(weekSnapshot(state.entries, state.goal, today()), icon)}<div class="toolbar"><div class="metric-picker">${Object.entries(
    metricMeta()
  )
    .map(
      ([key, [label]]) =>
        `<button data-metric="${key}" class="${state.chartMetric === key ? 'active' : ''}">${label}</button>`
    )
    .join(
      ''
    )}</div>${rangeTabs()}</div><article class="card"><div class="card-head" style="padding-bottom:25px"><h2 class="card-title">${meta[0]} ${t('趋势')}</h2><span class="card-subtitle">${t('单位：')}${meta[1]} ${t('· 最近')} ${state.chartDays} ${t('天')}</span></div>${chart(state.chartMetric, state.chartDays)}<div class="chart-legend"><span><i class="legend-dot"></i>${t('每日实际记录')}${['calories', 'protein'].includes(state.chartMetric) ? t('，包含用户标注的估算值') : ''}</span></div></article><div class="notice">${t('图表中的测量点可悬停查看数值。身体指标同一天有多条时取最后录入值；睡眠和摄入按记录日期汇总，运动时长按当天累计。')}</div><article class="card section-card"><h2>${t('图表数据明细')}</h2><div class="table-scroll"><table class="history-table"><thead><tr><th>${t('日期')}</th><th>${meta[0]}${t('（')}${meta[1]}${t('）')}</th><th>${t('说明')}</th></tr></thead><tbody>${trendTableRows()}</tbody></table></div></article>`;
}
function trendTableRows() {
  const metric = state.chartMetric,
    rows = [];
  for (let i = 0; i < state.chartDays; i++) {
    const date = dayAgo(i);
    let value, explanation;
    if (['weight', 'bodyFat', 'waist', 'heartRate'].includes(metric)) {
      const entry = daily(date)
        .filter((e) => e.kind === 'body' && e.data[metric] != null)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))[0];
      value = entry?.data[metric];
      explanation = (state.demo ? t(entry?.data.source) : entry?.data.source) || t('手动测量');
    } else {
      value = dailyStats(date)[metric];
      explanation = ['calories', 'protein'].includes(metric)
        ? t('来自已记录饮食；可能含估算')
        : t('当天记录汇总');
    }
    if (value != null)
      rows.push(`<tr><td>${date}</td><td>${num(value)}</td><td>${esc(explanation)}</td></tr>`);
  }
  return rows.join('') || `<tr><td colspan="3">${t('这一时段还没有数据。')}</td></tr>`;
}
let chatPreview;
function aiPage() {
  chatPreview = chatSnapshot(state, today());
  return (
    pageHead(t('AI 健身助手'), t('结合你的记录，聊聊下一步怎么练、怎么吃、怎么休息。')) +
    coachView(state, { snapshot: chatPreview, esc, icon })
  );
}
function scrollChat() {
  const chat = $('#chat-body');
  if (chat && (state.messages.length || state.busy)) chat.scrollTop = chat.scrollHeight;
}
function goalsPage() {
  const g = state.goal;
  return `${pageHead(t('我的目标'), t('明确方向，也为变化留出空间。每次调整都保留历史。'), '<button class="button" data-action="goal-form">' + icon('edit') + `${t('调整目标')}</button>`)}<div class="goal-hero">${icon('target')}<div><h2>${g.mode ? `${t('当前方向：')}${esc(t(g.mode))}` : t('为自己设定第一个目标')}</h2><p>${t('目标可以调整，持续的行动同样值得肯定。')}</p></div></div><div class="goal-detail-grid">${[
    [t('目标体重'), g.targetWeight, 'kg'],
    [t('目标腰围'), g.targetWaist, 'cm'],
    [t('每周运动'), g.weeklyTraining, t('次')],
    [t('每日睡眠'), g.sleepHours, t('小时')],
    [t('每日蛋白质'), g.protein, 'g'],
    [t('每日热量'), g.calories, 'kcal']
  ]
    .map(
      ([label, value, unit]) =>
        `<article class="card goal-detail"><span>${label}</span><strong>${num(value)}<small>${unit}</small></strong></article>`
    )
    .join(
      ''
    )}</div><div class="notice">${t('营养目标由你填写，系统不会仅凭体重自动下达摄入要求。AI 提出的新计划需要你确认后，才会成为正式目标。')}</div><article class="card section-card"><h2>${t('目标调整历史')}</h2>${state.goalHistory.length ? `<div class="table-scroll"><table class="history-table"><thead><tr><th>${t('修改日期')}</th><th>${t('方向')}</th><th>${t('体重目标')}</th><th>${t('每周运动')}</th></tr></thead><tbody>${state.goalHistory.map((h) => `<tr><td>${esc(h.created_at.slice(0, 10))}</td><td>${esc(t(h.data.mode))}</td><td>${num(h.data.targetWeight)} kg</td><td>${countLabel(h.data.weeklyTraining, '次')}</td></tr>`).join('')}</tbody></table></div>` : `<p>${t('保存目标后，这里会记录每一次调整。')}</p>`}</article>`;
}
function settingsPage() {
  return `${pageHead(t('个人设置'), t('你的空间，你的数据，也由你决定。'))}${appearancePanel(icon)}${outbox.offlinePanel(account(), pendingCount)}${installPanel()}<div class="page-grid"><article class="card section-card"><h2>${t('账户与数据')}</h2><p>${state.user ? esc(state.user.email) : t('当前为示例体验，尚未登录。')}</p><div class="settings-list"><div class="setting-row"><div><strong>${esc(state.user?.name || t('体验用户'))}</strong><p>${state.user ? t('账户已登录 · 数据保存在当前服务器') : t('注册后即可拥有独立记录')}</p></div><button class="button secondary small" data-action="${state.user ? 'logout' : 'auth'}">${state.user ? t('退出登录') : t('注册 / 登录')}</button></div><div class="setting-row"><div><strong>${t('导出我的数据')}</strong><p>${t('下载身体记录、日常记录、目标和 AI 对话。')}</p></div><button class="button secondary small" data-action="export">${icon('download')}${t('导出')}</button></div><div class="setting-row"><div><strong>${t('修改密码')}</strong><p>${t('修改后会退出其他已登录会话。')}</p></div><button class="button secondary small" data-action="password">${t('修改')}</button></div><div class="setting-row"><div><strong>${t('删除账户与撤回同意')}</strong><p>${t('永久删除账户、记录和 AI 对话，无法恢复。')}</p></div><button class="button secondary small" data-action="delete-account">${t('删除')}</button></div></div></article><article class="card section-card"><h2>${t('AI 与试用')}</h2><p>${t('当前为邀请试用阶段，暂不收费。')}</p><div class="setting-row"><div><strong>${t('本月剩余额度')}</strong><p>${t('按北京时间每月重置；失败请求不扣额度。')}</p></div><strong>${state.usage.remaining} / ${state.usage.limit}</strong></div><div class="setting-row"><div><strong>${t('AI 服务状态')}</strong><p>${state.config.aiConfigured ? t('已配置服务接口') : t('等待开发者在服务器配置 API 密钥')}</p></div><span class="tag">${state.config.aiConfigured ? t('已连接配置') : t('未配置')}</span></div><div class="notice">${state.demo ? t('示例数据不属于真实账户；注册后不会复制这些示例。') : t('记录保存在当前服务器。换设备访问同一网址并登录后，才能使用同一份数据；各自启动本地程序不会同步。')}</div><button class="button ghost" data-action="privacy">${t('查看隐私与健康数据处理说明')} ${icon('arrow')}</button></article></div>`;
}
function adminPage() {
  if (state.user?.role !== 'admin')
    return `${pageHead(t('管理后台'), t('此页面仅向管理员开放。'))}<div class="notice">${t('你没有管理员权限。')}</div>`;
  return `${pageHead(t('管理后台'), t('只读查看试用用户。每次查看操作都会留下访问记录。'), `<button class="button secondary" data-action="load-admin">${t('刷新用户列表')}</button>`)}<article class="card section-card"><div class="toolbar"><h2>${t('试用用户')}</h2><input id="admin-search" type="search" placeholder="${t('搜索姓名或邮箱')}" aria-label="${t('搜索用户')}"></div><div class="table-scroll"><table class="history-table"><thead><tr><th>${t('用户')}</th><th>${t('邮箱')}</th><th>${t('记录数')}</th><th>${t('身份')}</th><th>${t('操作')}</th></tr></thead><tbody id="admin-rows">${adminRows()}</tbody></table></div></article>`;
}
function adminRows(query = '') {
  return (
    state.adminUsers
      .filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(query.toLowerCase()))
      .map(
        (u) =>
          `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.entry_count}</td><td>${u.role === 'admin' ? t('管理员') : t('试用用户')}</td><td><button class="button ghost small" data-action="admin-detail" data-id="${esc(u.id)}">${t('查看资料 →')}</button></td></tr>`
      )
      .join('') || `<tr><td colspan="5">${t('暂无匹配用户。')}</td></tr>`
  );
}

function openModal(title, html) {
  const switching = dialog.open;
  if (!switching) lastFocus = document.activeElement;
  dialog.innerHTML = `<div class="modal-head"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-action="close-modal" aria-label="${t('关闭对话框')}">${icon('close')}</button></div><div class="modal-body">${html}</div>`;
  dialog.scrollTop = 0;
  enhancePickers(dialog, icon);
  modal.enter();
  if (switching) dialog.querySelector('button')?.focus({ preventScroll: true });
}
function closeModal() {
  modal.exit();
}
function modalFooter(label = t('保存记录')) {
  return `<div class="form-error" role="alert"></div><div class="form-footer"><button type="button" class="button secondary" data-action="close-modal">${t('取消')}</button><button type="submit" class="button">${icon('check')}${label}</button></div>`;
}
function field(name, label, type = 'text', value = '', attrs = '', placeholder = '') {
  if (type === 'password') {
    const id = `password-field-${++passwordFieldSequence}`;
    const creating = attrs.includes('new-password');
    return `<div class="field"><label for="${id}">${label}</label><div class="password-field"><input id="${id}" name="${name}" ${creating ? `aria-describedby="${id}-rule"` : ''} type="password" value="${esc(value ?? '')}" ${attrs} placeholder="${esc(placeholder)}"><button class="password-toggle" type="button" data-action="toggle-password" data-password-label="${esc(label)}" aria-controls="${id}" aria-label="${t('显示')}${language === 'en' ? ' ' : ''}${esc(label)}" aria-pressed="false">${icon('eye')}</button></div>${creating ? `<small class="password-rule" id="${id}-rule">${t('密码请使用 10 至 128 个字符。')}</small>` : ''}</div>`;
  }
  return `<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value ?? '')}" ${attrs} placeholder="${esc(placeholder)}"></label>`;
}
function selectField(name, label, options, value) {
  return `<label class="field">${label}<select name="${name}">${options
    .map((o) => {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t(l))}</option>`;
    })
    .join('')}</select></label>`;
}
function requireLogin() {
  if (state.demo) {
    openAuth();
    return false;
  }
  return true;
}
function emailCodeFields(purpose) {
  return `${field('emailCode', t('邮箱验证码'), 'text', '', 'required inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="one-time-code"', t('邮件中的 6 位数字'))}<button type="button" class="button secondary small" data-action="send-email-code" data-purpose="${purpose}">${t('获取验证码')}</button><p class="modal-intro">${t('验证码 10 分钟有效，请同时检查垃圾邮件。')}</p>`;
}
function openAuth(mode = 'register') {
  openModal(
    mode === 'register' ? t('开始你的循练之旅') : t('欢迎回到循练'),
    `<p class="modal-intro">${t('记录真实的自己，让每一次努力有迹可循。')}</p><div class="auth-switch"><button data-auth-mode="register" class="${mode === 'register' ? 'active' : ''}">${t('创建账户')}</button><button data-auth-mode="login" class="${mode === 'login' ? 'active' : ''}">${t('登录账户')}</button></div><form id="auth-form" data-mode="${mode}">${mode === 'register' ? field('name', t('怎么称呼你'), 'text', '', 'required maxlength="40" autocomplete="nickname"', t('你的名字或昵称')) : ''}${field('email', t('邮箱'), 'email', '', 'required maxlength="254" autocomplete="email"', 'you@example.com')}${field('password', t('密码'), 'password', '', `required minlength="${mode === 'register' ? '10' : '1'}" maxlength="128" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}"`, mode === 'register' ? t('至少 10 个字符') : t('请输入密码'))}${mode === 'register' && state.config.inviteRequired ? field('inviteCode', t('朋友邀请码'), 'text', '', 'required maxlength="128" autocomplete="off"', t('由邀请你的朋友提供')) : ''}${mode === 'register' && state.config.emailVerificationRequired ? emailCodeFields('register') : ''}${mode === 'register' ? `<label class="consent"><input type="checkbox" name="adult" required><span>${t('我已年满 18 岁。')}</span></label><label class="consent"><input type="checkbox" name="consent" required><span>${t('我单独同意保存和分析我的身体、运动、饮食及睡眠记录，用于 AI 健身指导；管理员可在提供服务和排查问题时查看相关记录与对话。')}<button type="button" class="text-button" data-action="privacy">${t('查看健康数据处理说明')}</button></span></label>` : `<p class="modal-intro">${t('忘记密码？')}${state.config.mailConfigured ? t('使用邮箱验证码') : t('联系管理员获取一次性令牌后')} <button type="button" class="text-button" data-action="reset-password" style="color:var(--green)">${t('重置密码')}</button>${t('。')}</p>`}<div class="form-error" role="alert"></div><button class="button full" style="margin-top:15px" type="submit">${mode === 'register' ? t('创建我的空间') : t('登录')} ${icon('arrow')}</button><div class="auth-end">${t('小范围免费试用 · 不包含付费订阅')}</div></form>`
  );
}
function openReset(useToken = false) {
  if (state.config.mailConfigured && !useToken) {
    openModal(
      t('通过邮箱重置密码'),
      `<p class="modal-intro">${t('验证邮箱后设置新密码，原有登录会话将退出。')}</p><form id="reset-form">${field('email', t('注册邮箱'), 'email', '', 'required maxlength="254" autocomplete="email"')}${emailCodeFields('reset')}${field('password', t('新密码'), 'password', '', 'required minlength="10" maxlength="128" autocomplete="new-password"')}${modalFooter(t('重置密码'))}</form><button type="button" class="text-button" data-action="reset-with-token">${t('使用管理员提供的令牌')}</button>`
    );
    return;
  }
  openModal(
    t('重置密码'),
    `<p class="modal-intro">${t('管理员核实身份后可提供一次性重置令牌，30 分钟内有效。')}</p><form id="reset-form">${field('token', t('一次性重置令牌'), 'text', '', 'required minlength="64" maxlength="64" autocomplete="off"')}${field('password', t('新密码'), 'password', '', 'required minlength="10" maxlength="128" autocomplete="new-password"')}${modalFooter(t('重置密码'))}</form>`
  );
}
function calendarDate() { return state.calendarDate || today(); }
function recordChoices() {
  return `<div class="record-choice-grid">${Object.entries(
      kindNames()
    )
      .map(
        ([key, label]) =>
          `<button class="record-choice" data-action="record-form" data-kind="${key}">${icon(kindIcons[key])}<strong>${label}</strong><small>${{ training: t('健身、跑步与篮球'), nutrition: t('饮食份量与补剂'), sleep: t('入睡、起床和质量'), recovery: t('疲劳、酸痛与感受'), body: t('身体测量与变化') }[key]}</small></button>`
      )
      .join('')}</div>`;
}
function recordChooser() {
  if (!requireLogin()) return;
  openModal(
    state.page === 'calendar' ? calendarDate() + ' · ' + t('选择记录类型') : t('今天，想记录些什么？'),
    `<p class="modal-intro">${t('也可以选择过去的日期，补充之前的记录。')}</p>${favoriteChoices(state.favorites, esc)}${recordChoices()}`
  );
}
function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
    .format(d)
    .replace(' ', 'T');
}
function openRecord(kind, existing = null) {
  if (!requireLogin()) return;
  editEntry = existing;
  const d = existing?.data || {},
    b = latestBody()?.data || {},
    date = existing?.date || (state.page === 'calendar' && calendarDate()) || (state.page === 'records' && state.recordFilter) || today();
  let fields = field('date', t('记录日期 *'), 'date', date, `required max="${today()}"`);
  if (kind === 'training')
    fields += `<div class="field-grid">${selectField('type', t('运动类型 *'), ['健身', '跑步', '篮球', '其他'], d.type || '健身')}${field('time', t('开始时间'), 'time', d.time ?? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit' }).format(new Date()))}${field('name', t('动作 / 运动名称 *'), 'text', d.name, 'required maxlength="80"', t('例如：深蹲、轻松跑、半场篮球'))}${field('part', t('训练部位'), 'text', d.part, 'maxlength="40"', t('例如：腿部、全身'))}${field('weight', t('使用重量（kg，可选）'), 'number', d.weight, 'min="0" max="1000" step="0.5"', t('跑步或篮球可留空'))}${field('duration', t('运动时长（分钟）*'), 'number', d.duration, 'required min="1" max="1440" step="1"')}${selectField(
      'intensity',
      t('主观强度 *'),
      intensityLabels().map((v, i) => [i + 1, `${i + 1} · ${v}`]),
      d.intensity || 3
    )}</div><div class="notice">${t('如实描述自己的感受即可。重量表示器械或负重重量，非体重。')}</div>`;
  if (kind === 'nutrition')
    fields += `<div class="field-grid">${selectField('meal', t('餐次 *'), ['早餐', '午餐', '晚餐', '加餐'], d.meal || '午餐')}${field('time', t('进食时间'), 'time', d.time || '12:00')}<div class="wide">${field('food', t('吃了什么 *'), 'text', d.food, 'required maxlength="1000"', t('例如：米饭、鸡胸肉、青菜'))}</div><div class="wide">${field('portion', t('大致份量 *'), 'text', d.portion, 'required maxlength="300"', t('例如：一碗饭、一掌肉、两拳蔬菜'))}</div>${field('calories', t('热量（kcal，可选）'), 'number', d.calories, 'min="0" max="15000" step="1"')}${field('protein', t('食物蛋白质（g，可选）'), 'number', d.protein, 'min="0" max="1000" step="0.1"')}${selectField('source', t('营养数值来源'), ['手动填写', '包装标签', '估算'], d.source || '手动填写')}<div class="wide">${field('supplement', t('补剂名称、份量和标签（可选）'), 'text', d.supplement, 'maxlength="300"', t('例如：乳清粉 30g，每份含蛋白质 24g'))}</div>${field('supplementProtein', t('补剂实际提供的蛋白质（g，可选）'), 'number', d.supplementProtein, 'min="0" max="500" step="0.1"')}</div><div class="notice">${t('不知道营养数值可以留空，不会当作零。食物蛋白质与补剂蛋白质分开填写，避免重复计算。')}</div>`;
  if (kind === 'sleep')
    fields += `${field('start', t('入睡日期与时间 *'), 'datetime-local', toLocalInput(d.start) || `${moveDay(date, -1)}T23:00`, 'required')}${field('end', t('起床日期与时间 *'), 'datetime-local', toLocalInput(d.end) || `${date}T07:00`, 'required')}${selectField(
      'quality',
      t('主观睡眠质量 *'),
      [
        [1, t('1 · 很差')],
        [2, t('2 · 较差')],
        [3, t('3 · 一般')],
        [4, t('4 · 较好')],
        [5, t('5 · 很好')]
      ],
      d.quality || 3
    )}<div class="notice">${t('按北京时间记录，支持跨天睡眠。建议把记录归在起床当天；时长根据完整日期时间自动计算。')}</div>`;
  if (kind === 'recovery')
    fields += `<div class="field-grid">${selectField(
      'fatigue',
      t('疲劳程度 *'),
      [
        [1, t('1 · 精力充沛')],
        [2, t('2 · 稍有疲劳')],
        [3, t('3 · 一般疲劳')],
        [4, t('4 · 明显疲劳')],
        [5, t('5 · 非常疲劳')]
      ],
      d.fatigue || 2
    )}${selectField(
      'soreness',
      t('肌肉酸痛程度 *'),
      [
        [0, t('0 · 没有酸痛')],
        [1, t('1 · 很轻微')],
        [2, t('2 · 轻微')],
        [3, t('3 · 中等')],
        [4, t('4 · 明显')],
        [5, t('5 · 严重')]
      ],
      d.soreness || 0
    )}<div class="wide">${field('part', t('酸痛部位'), 'text', d.part, 'maxlength="80"', t('例如：腿部、肩背'))}</div><div class="wide">${field('pain', t('是否出现疼痛？请描述（可选）'), 'text', d.pain, 'maxlength="500"', t('与普通酸胀不同的疼痛、部位及情况'))}</div><label class="field wide">${t('其他感受')}<textarea name="note" rows="3" maxlength="500" placeholder="${t('今天的身体感觉怎么样？')}">${esc(d.note)}</textarea></label></div>`;
  if (kind === 'body')
    fields += `<div class="field-grid">${field('height', t('身高（cm）*'), 'number', d.height ?? b.height, 'required min="80" max="250" step="0.1"')}${field('weight', t('体重（kg）*'), 'number', d.weight, 'required min="20" max="400" step="0.1"')}${[
      ['bodyFat', t('体脂率（%）'), 1, 75],
      ['waist', t('腰围（cm）'), 20, 250],
      ['heartRate', t('静息心率（次/分）'), 20, 250],
      ['hip', t('臀围（cm）'), 20, 250],
      ['chest', t('胸围（cm）'), 20, 250],
      ['thigh', t('大腿围（cm）'), 10, 150],
      ['arm', t('上臂围（cm）'), 5, 100]
    ]
      .map(([key, label, min, max]) =>
        field(key, label + t('，可选'), 'number', d[key], `min="${min}" max="${max}" step="0.1"`)
      )
      .join(
        ''
      )}<div class="wide">${field('source', t('测量方式 / 设备（可选）'), 'text', d.source, 'maxlength="100"', t('例如：家用体脂秤、软尺、手表'))}</div></div><div class="notice">${t('身高和体重必填，其余可留空。可选指标不自动沿用旧测量值；BMI、腰高比根据本次有效数据计算。')}</div>`;
  openModal(
    `${existing ? t('修改') : t('添加')} ${kindNames()[kind]}${language === 'en' ? '' : '记录'}`,
    `<form id="record-form" data-kind="${kind}">${kind === 'training' && !existing ? favoriteChoices(state.favorites, esc) : ''}${fields}${kind === 'training' ? saveOption() : ''}${modalFooter()}</form>`
  );
}
function openGoal() {
  if (!requireLogin()) return;
  const g = state.goal;
  openModal(
    t('设定你的目标'),
    `<p class="modal-intro">${t('不急着一步到位，目标也可以随着你一起调整。')}</p><form id="goal-form"><div class="field-grid">${selectField('mode', t('当前方向 *'), ['减脂', '增肌', '保持状态'], g.mode || '减脂')}${field('targetWeight', t('目标体重（kg，可选）'), 'number', g.targetWeight, 'min="20" max="400" step="0.1"')}${field('targetWaist', t('目标腰围（cm，可选）'), 'number', g.targetWaist, 'min="20" max="250" step="0.1"')}${field('weeklyTraining', t('每周运动次数 *'), 'number', g.weeklyTraining || 3, 'required min="1" max="14" step="1"')}${field('sleepHours', t('每日睡眠目标（小时）*'), 'number', g.sleepHours || 8, 'required min="4" max="12" step="0.5"')}${field('protein', t('每日蛋白质目标（g，可选）'), 'number', g.protein, 'min="0" max="500" step="1"')}${field('calories', t('每日热量目标（kcal，可选）'), 'number', g.calories, 'min="500" max="10000" step="1"')}<label class="field wide">${t('目标备注')}<textarea name="note" rows="3" maxlength="500">${esc(g.note)}</textarea></label></div><div class="notice">${t('营养目标可先留空。若由 AI 建议，请先确认依据和个人适用性，再填写保存。')}</div>${modalFooter(t('保存目标'))}</form>`
  );
}
function privacy() {
  openModal(
    t('隐私与健康数据处理说明'),
    `<div class="privacy-content"><div class="notice ${state.config.operatorConfigured ? '' : 'warning'}">${state.config.operatorConfigured ? `${t('运营者：')}${esc(state.config.operatorName)}${t('；联系方式：')}${esc(state.config.operatorContact)}${t('。')}` : t('当前为开发试用版本。正式邀请朋友填写真实健康数据前，需要补全运营者联系方式、AI 服务商信息与正式隐私说明。')}</div><h3>${t('收集与用途')}</h3><p>${t('账户包含昵称、邮箱及加密密码校验信息。你主动填写的身体、训练、饮食、补剂、睡眠、恢复感受与目标，用于保存历史、展示趋势、提供个性化 AI 指导。可选指标可以不填。')}</p><p>${t('常用动作按账户单独保存，随数据导出和账户删除。取消收藏或删除原记录不会影响另一项。')}</p><h3>${t('管理员能够查看什么')}</h3><p>${t('管理员可在提供服务和排查问题时查看你的业务资料、健康记录、目标和 AI 对话。每次后台查看会留下操作记录；管理员无法查看密码原文。普通用户不能访问其他用户的数据。')}</p><h3>${t('AI 服务')}</h3><p><strong>${t('普通问答')}</strong> · ${t('每次发送前单独确认。服务商将收到问题、当前目标、最近 8 条对话消息、最近 6 次身体测量，以及近 30 天最多 120 条日常记录。长记录会截短范围。系统不附加账户邮箱或密码，请勿在问题和备注里填写这些信息。当前')}${state.config.aiConfigured ? t('已配置服务接口') : t('尚未配置 AI，不会发送任何健康记录至 AI 平台')}${t('。')}</p><p><strong>${t('AI 训练计划')}</strong> · ${t('生成前单独确认偏好、可训练日期与七天运动、睡眠和恢复摘要。疼痛仅传是否填写。草稿与正式计划按账户保存，可单独删除，随账户导出和删除。')}</p><p><strong>${t('AI 周报')}</strong> · ${t('确认后仅发送预览中的七天数据和目标方向，不发送原始记录、备注或对话历史。报告保存在 AI 对话中。')}</p><p>${t('AI 服务商：')}${esc(t(state.config.aiProviderName) || t('尚未填写'))}${t('。')}${state.config.aiPrivacyUrl ? `<a href="${esc(state.config.aiPrivacyUrl)}" target="_blank" rel="noopener noreferrer">${t('查看服务商隐私说明')}</a>` : t('服务商隐私说明尚待配置。')} ${t('AI 服务商可能按其规则处理和保留发送的信息，本站无法替代服务商承诺删除或不留存。')}</p><h3>${t('邮箱验证')}</h3><p>${t('发信服务：')}${esc(t(state.config.mailProviderName) || t('尚未配置'))}${t('。仅发送收件邮箱与验证码邮件，不发送健康记录。验证码有效期 10 分钟，数据库只保存校验值，最多尝试 5 次。')}</p><h3>${t('存储与保留')}</h3><p>${t('存储位置：')}${esc(t(state.config.storageLocation) || t('开发者本机'))}${t('。是否已部署公网，以实际访问网址为准。账户存续期间保存你主动记录的数据，以便持续查看；删除单条记录或账户后，活动数据库中的相应数据会删除。管理访问审计用于安全排查，保留 30 天。')}${state.config.cloudStorage ? t('云端由 Cloudflare 提供数据库恢复能力。已删除的内容在恢复保留期内可能仍存在于受限的恢复历史中，恢复前需要核对已删除数据。') : t('部署版加密备份保留 7 天，删除记录可能在到期前仍存在于受限备份中；备份不供日常查询，恢复前需要核对已删除数据。')}</p><h3>${t('你的选择')}</h3><p>${t('你可以修改、删除单条记录，在个人设置导出数据、删除账户并撤回同意。删除账户会删除关联记录和对话。未同意 AI 发送时，不调用外部 AI。选填指标不影响基础记录功能。')}</p><p>${t('版本：')}${esc(state.config.privacyVersion || '2026-10-25-v2')}${t('。请确认运营者、存储位置与服务商信息已填写且与你同意的处理范围一致。')}</p></div><div class="form-footer"><button class="button" data-action="privacy-return">${t('我已了解')}</button></div>`
  );
}

let pendingFavorite = false;
async function toggleFavorite(button) {
  if (!requireLogin() || pendingFavorite) return;
  const { favorite, entry } = button.dataset;
  const owner = state.user;
  pendingFavorite = true;
  button.disabled = true;
  try {
    const result = favorite
      ? await api('/api/favorites/' + encodeURIComponent(favorite), 'DELETE', {})
      : await api('/api/favorites', 'POST', { entryId: entry });
    if (state.user !== owner) return;
    state.favorites = result.favorites;
    if (button.isConnected) {
      const oldTop = button.getBoundingClientRect().top;
      render();
      const updated = entry && Array.from(document.querySelectorAll('[data-entry]'))
        .find(el => el.dataset.entry === entry);
      if (updated) {
        window.scrollBy({top: updated.getBoundingClientRect().top - oldTop, behavior: 'instant'});
        updated.classList.add('favorite-changed');
      }
      (updated || $('.favorites button'))?.focus({preventScroll:true});
    }
    toast(favorite ? t('已取消收藏，历史记录不变。') : t('已添加到常用动作。'));
  } catch (error) {
    if (error.status === 404 && owner === state.user) {
      await loadState();
      render();
    }
    throw error;
  } finally {
    pendingFavorite = false;
    button.disabled = false;
  }
}

document.addEventListener('click', async (event) => {
  const button = event.target.closest('button, a[data-action]');
  if (!button || (dialog.dataset.closing && dialog.contains(button))) return;
  if (button.dataset.planEdit || button.dataset.planRemove) {
    planner.action(button);
    return;
  }
  if (button.dataset.action === 'language') {
    planner.remember($('#plan-setup'));
    const search = $('#admin-search')?.value;
    const chatPosition = $('#chat-body')?.scrollTop;
    const sampleId = state.demo && state.progressKey
      ? state.entries.find(e => e.kind === 'training' && exerciseKey(e.data) === state.progressKey)?.id
      : null;
    setLanguage(language === 'zh' ? 'en' : 'zh');
    island.refresh();
    if (state.demo) {
      // Rebuild the fictional entries in this language without resetting navigation or a draft.
      fillSamples();
      const match = sampleId && state.entries.find(e => e.id === sampleId);
      if (match) state.progressKey = exerciseKey(match.data);
    }
    render();
    if (search && $('#admin-search')) {
      $('#admin-search').value = search;
      $('#admin-rows').innerHTML = adminRows(search);
    }
    if (chatPosition) $('#chat-body').scrollTop = chatPosition;
    $('[data-action="language"]').focus({ preventScroll: true });
    return;
  }
  if (button.dataset.action === 'weekly-preview') {
    previewSnapshot = weekSnapshot(state.entries, state.goal, today());
    openModal(t('近 7 天报告'), weeklyPreview(previewSnapshot, state, esc));
    return;
  }
  if (button.dataset.prKey || button.dataset.prMetric) {
    const scroll = $('.pr-choices');
    const position = [scroll.scrollLeft, scroll.scrollTop];
    if (button.dataset.prKey) state.progressKey = button.dataset.prKey;
    state.progressMetric = button.dataset.prMetric || null;
    render();
    $('.pr-choices').scrollTo(...position);
    const focus = button.dataset.prKey ? '.pr-choices' : '.pr-toggle';
    $(focus + ' [aria-pressed=true]').focus({ preventScroll: true });
    return;
  }
  if (button.dataset.page) {
    planner.remember($('#plan-setup'));
    if (button.dataset.prDate) state.calendarDate = button.dataset.prDate;
    if (button.dataset.suggestion && !state.draft && !state.busy) state.draft = button.dataset.suggestion;
    state.page = button.dataset.page;
    state.recordTab = 'all';
    if (state.page === 'admin') {
      try {
        state.adminUsers = (await api('/api/admin/users')).users;
      } catch (e) {
        notifyError(e.message);
      }
    }
    render();
    $('#main')?.classList.add('page-arrive');
    if (state.page === 'ai') scrollChat();
    if (button.dataset.suggestion) $('#chat-question')?.focus();
    else window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }
  if (button.dataset.range) {
    state.chartDays = Number(button.dataset.range);
    render();
    return;
  }
  if (button.dataset.metric) {
    state.chartMetric = button.dataset.metric;
    render();
    return;
  }
  if (button.dataset.recordTab) {
    state.recordTab = button.dataset.recordTab;
    render();
    return;
  }
  if (button.dataset.authMode) {
    openAuth(button.dataset.authMode);
    return;
  }
  if (button.dataset.prompt) {
    state.draft = button.dataset.prompt;
    const input = $('#chat-question');
    input.value = state.draft;
    input.focus();
    return;
  }
  const action = button.dataset.action;
  try {
    if (action === 'theme' || button.dataset.modeChoice) {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      setAppearance('mode', button.dataset.modeChoice || next);
      return;
    }
    if (button.dataset.day || button.dataset.jump) {
      const annual = button.closest('.cal-year');
      const selector = button.dataset.jump
        ? '[data-jump][aria-label="' + button.getAttribute('aria-label') + '"]'
        : '[aria-pressed="true"]';
      state.calendarDate = button.dataset.day || button.dataset.jump;
      render();
      const section = $(annual ? '.cal-year' : '.cal-month');
      (section.querySelector(selector + ':enabled') || section.querySelector('[aria-pressed="true"]'))?.focus({ preventScroll: true });
      return;
    }
    if (action === 'rest') {
      if (!requireLogin()) return;
      const date = button.dataset.date;
      const owner = state.user;
      button.disabled = true;
      try {
        const method = state.restDays.includes(date) ? 'DELETE' : 'PUT';
        const result = await api('/api/rest-days', method, { date });
        if (state.user !== owner) return;
        state.restDays = result.restDays;
        if (state.page === 'calendar') render();
        toast(t('已更新休息日。'));
      } finally {
        button.disabled = false;
      }
      return;
    }
    if (action === 'install') {
      await installApp(openModal);
      return;
    }
    if (action === 'favorite') {
      await toggleFavorite(button);
      return;
    }
    if (action === 'use-favorite') {
      if (!requireLogin()) return;
      const favorite = state.favorites.find(f => f.id === button.dataset.id);
      if (!favorite) return;
      if (!dialog.open || !$('#record-form')) openRecord('training');
      fillTraining($('#record-form'), favorite);
      return;
    }
    if (action === 'reconnect') return location.reload();
    if (action === 'sync-now') {
      if (!navigator.onLine) return toast(t('尚未同步，请联网后重试。'), 'warning');
      return synchronize(true);
    }
    if (action === 'offline-toggle' && state.user) {
      const owner = account();
      if (enabled()) {
        await recount(owner);
        if (pendingCount) {
          openModal(t('关闭离线记录'), `<p>${t('关闭将删除本机尚未同步的记录，已同步记录不受影响。')}</p>
            <button class="button secondary" data-action="close-modal">${t('取消')}</button>
            <button class="button danger" data-action="discard-pending">${t('删除待同步记录并关闭')}</button>`);
          return;
        }
        await outbox.forget(owner);
      } else {
        if (!navigator.onLine || !window.indexedDB || !crypto.subtle || !crypto.randomUUID) return notifyError(t('请联网并允许本机存储后再开启。'));
        await outbox.enable(owner);
      }
      render();
      return;
    }
    if (action === 'discard-pending' && state.user) {
      await outbox.forget(account());
      pendingCount = 0;
      closeModal();
      render();
      return;
    }
    if (action === 'retry-load') {
      button.disabled = true;
      button.textContent = t('正在连接…');
      await start();
      return;
    }
    if (action === 'toggle-password') {
      const input = document.getElementById(button.getAttribute('aria-controls'));
      if (!input) return;
      const show = input.type === 'password';
      const start = input.selectionStart,
        end = input.selectionEnd;
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(show));
      button.setAttribute(
        'aria-label',
        `${show ? t('隐藏') : t('显示')}${language === 'en' ? ' ' : ''}${button.dataset.passwordLabel || t('密码')}`
      );
      button.innerHTML = icon(show ? 'eyeOff' : 'eye');
      input.focus({ preventScroll: true });
      if (start !== null && end !== null) input.setSelectionRange(start, end);
      return;
    }
    if (action === 'close-modal') closeModal();
    if (action === 'dismiss-reminder') {
      state.reminderDismissed = true;
      render();
    }
    if (action === 'menu') {
      const expanded = $('.sidebar').classList.toggle('open');
      const menu = $('.mobile-toggle');
      menu.setAttribute('aria-expanded', String(expanded));
      menu.setAttribute('aria-label', expanded ? t('关闭导航') : t('展开导航'));
      if (expanded && event.detail === 0) $('.sidebar .active')?.focus({ preventScroll: true });
      if (!expanded) menu.focus({ preventScroll: true });
    }
    if (action === 'auth') openAuth();
    if (action === 'reset-password') openReset();
    if (action === 'reset-with-token') openReset(true);
    if (action === 'send-email-code') {
      const form = button.closest('form');
      const email = form.elements.email;
      if (!email.reportValidity()) return;
      button.disabled = true;
      try {
        const result = await api('/api/auth/email-code', 'POST', {
          email: email.value,
          purpose: button.dataset.purpose,
          inviteCode: form.elements.inviteCode?.value,
          language
        });
        const status = $('.form-error', form);
        status.classList.add('code-sent');
        status.textContent = responseText(result.message);
        button.textContent = t('60 秒后可重新获取');
        setTimeout(() => {
          if (button.isConnected) {
            button.disabled = false;
            button.textContent = t('重新获取验证码');
          }
        }, 60000);
      } catch (error) {
        $('.form-error', form).classList.remove('code-sent');
        $('.form-error', form).textContent = error.message;
        button.disabled = false;
      }
    }
    if (action === 'settings') {
      state.page = 'settings';
      render();
    }
    if (action === 'add') button.dataset.kind ? openRecord(button.dataset.kind) : recordChooser();
    if (action === 'record-form') openRecord(button.dataset.kind);
    if (action === 'edit-entry') {
      const entry = state.entries.find((e) => e.id === button.dataset.id);
      if (entry) openRecord(entry.kind, entry);
    }
    if (action === 'delete-entry') {
      if (!requireLogin()) return;
      const id = button.dataset.id;
      openModal(
        t('删除这条记录？'),
        `<p class="modal-intro">${t('删除后图表与后续 AI 分析将使用更新后的记录。此操作无法撤回。')}</p><form id="delete-entry-form" data-id="${esc(id)}">${modalFooter(t('确认删除'))}</form>`
      );
    }
    if (action === 'goal-form') openGoal();
    if (action === 'clear-filter') {
      state.recordFilter = '';
      render();
    }
    if (action === 'privacy') {
      state.authReturn = $('#auth-form')?.dataset.mode || null;
      privacy();
    }
    if (action === 'privacy-return') {
      const mode = state.authReturn;
      state.authReturn = null;
      if (mode) openAuth(mode);
      else closeModal();
    }
    if (action === 'about')
      openModal(
        t('循练 · Find your rhythm'),
        `<div class="privacy-content"><p>${t('把每一天的运动、饮食和睡眠，变成更了解自己的开始。')}</p><p>${t('为减脂、增肌与热爱运动的人设计。当前支持健身、跑步和篮球，小范围免费试用。')}</p><p>${t('注册后可保存自己的记录，查看长期变化，并随时导出数据。使用 AI 前，你可以先查看本次分析会参考哪些记录。')}</p></div>`
      );
    if (action === 'reminder') {
      const b = latestBody();
      island.show({ kind: 'info', title: '身体指标提醒', icon: 'bell', expanded: true,
        page: 'body', link: '查看身体档案', detail: () => !b || b.date <= dayAgo(7)
          ? t('大约一周了，有空时可以更新身体指标；也可以稍后再记。')
          : `${t('身体指标已于')} ${b.date} ${t('更新，目前没有待办提醒。')}`
      });
    }
    if (action === 'logout') {
      await api('/api/auth/logout', 'POST', {});
      state.user = null;
      state.page = 'overview';
      demoData();
      render();
      toast(t('已安全退出，当前展示示例数据。'));
    }
    if (action === 'export') {
      if (!requireLogin()) return;
      const data = await api('/api/export');
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `${t('循练-我的数据-')}${today()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(t('数据已导出。'));
    }
    if (action === 'password') {
      if (!requireLogin()) return;
      openModal(
        t('修改密码'),
        `<form id="password-form">${field('oldPassword', t('原密码'), 'password', '', 'required autocomplete="current-password" maxlength="128"')}${field('password', t('新密码'), 'password', '', 'required minlength="10" maxlength="128" autocomplete="new-password"')}${modalFooter(t('更新密码'))}</form>`
      );
    }
    if (action === 'delete-account') {
      if (!requireLogin()) return;
      openModal(
        t('删除账户与全部个人记录'),
        `<p class="modal-intro">${t('这会撤回数据处理同意，并永久删除账户、身体指标、日常记录、目标及 AI 对话。请先导出需要保留的数据。')}</p><form id="delete-account-form">${field('password', t('账户密码'), 'password', '', 'required maxlength="128" autocomplete="current-password"')}${field('confirm', t('输入“删除我的账户”确认'), 'text', '', 'required')}${modalFooter(t('永久删除'))}</form>`
      );
    }
    if (action === 'load-admin') {
      state.adminUsers = (await api('/api/admin/users')).users;
      render();
    }
    if (action === 'admin-detail') {
      const data = await api('/api/admin/users/' + encodeURIComponent(button.dataset.id));
      openModal(
        `${t('用户资料 ·')} ` + esc(data.user.name),
        `<div class="privacy-content"><p>${t('邮箱：')}${esc(data.user.email)}<br>${t('注册日期：')}${esc(data.user.created_at.slice(0, 10))}<br>${t('同意日期：')}${esc(data.user.consent_at.slice(0, 10))}<br>${t('目标：')}${esc(t(data.goal.mode) || t('未设置'))}<br>${t('AI 剩余额度：')}${data.usage.remaining} / ${data.usage.limit}</p><form id="admin-quota-form" data-user-id="${esc(data.user.id)}">${field('limit', t('每月 AI 试用额度（0 表示停用）'), 'number', data.usage.limit, 'required min="0" max="1000" step="1"')}${modalFooter(t('更新额度'))}</form><h3>${t('个人记录（')}${data.entries.length} ${t('条）')}</h3>${
          data.entries
            .map((e) => {
              const d = entryDescription(e);
              return `<p><strong>${esc(e.date)} · ${esc(d.title)}</strong><br>${esc(d.detail)}</p>`;
            })
            .join('') || `<p>${t('暂无记录。')}</p>`
        }<h3>${t('完整身体测量与目标')}</h3><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:10px">${esc(JSON.stringify({ bodyMeasurements: data.entries.filter((e) => e.kind === 'body'), goal: data.goal, goalHistory: data.goalHistory }, null, 2))}</pre><h3>${t('AI 对话')}</h3>${data.messages.map((m) => `<p><strong>${m.role === 'user' ? t('用户') : 'AI'}</strong><br>${esc(m.content)}</p>`).join('') || `<p>${t('暂无对话。')}</p>`}<div class="notice">${t('只读查看。此次访问已记入审计记录。')}</div></div>`
      );
    }
  } catch (e) {
    notifyError(e.message);
  }
});
document.addEventListener('change', (event) => {
  if (event.target.id === 'reduce-motion') setAppearance('motion', event.target.checked ? 'reduced' : 'auto');
  if (event.target.id === 'record-date') {
    state.recordFilter = event.target.value;
    render();
  }
});
document.addEventListener('input', (event) => {
  if (event.target.id === 'admin-search') $('#admin-rows').innerHTML = adminRows(event.target.value);
  if (event.target.id === 'chat-question') state.draft = event.target.value;
});
document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (dialog.dataset.closing && dialog.contains(form)) return event.preventDefault();
  if (form.matches('#plan-setup,#plan-preview,#plan-edit,#plan-remove')) {
    event.preventDefault();
    try { await planner.submit(form); } catch (error) { notifyError(error.message); }
    return;
  }
  if (
    !form.matches(
      '#auth-form,#record-form,#goal-form,#chat-form,#weekly-form,#delete-entry-form,#password-form,#delete-account-form,#reset-form,#admin-quota-form'
    )
  )
    return;
  event.preventDefault();
  const button = $('button[type="submit"]', form),
    error = $('.form-error', form),
    data = Object.fromEntries(new FormData(form));
  if (error) {
    error.classList.remove('code-sent');
    error.textContent = '';
  }
  button.disabled = true;
  try {
    if (form.id === 'auth-form') {
      data.consent = data.consent === 'on';
      data.adult = data.adult === 'on';
      const result = await api('/api/auth/' + form.dataset.mode, 'POST', data);
      planner.reset();
      state.user = result.user;
      state.progressKey = state.progressMetric = null;
      state.calendarDate = null;
      state.chartDays = 7;
      state.page = state.page === 'plan' ? 'plan' : state.draft ? 'ai' : 'overview';
      closeModal();
      try {
        await loadState();
      } catch {
        showLoadError();
        return;
      }
      await connectOutbox();
      render();
      if (state.page === 'ai') scrollChat();
      if (pendingCount && !dialog.open) synchronize();
      toast(
        form.dataset.mode === 'register'
          ? t('你的空间已创建，开始记录真实的自己吧。')
          : t('欢迎回来，记录已同步。')
      );
    }
    if (form.id === 'record-form') {
      const kind = form.dataset.kind,
        date = data.date;
      const saveFavorite = kind === 'training' && data.saveFavorite === 'on';
      delete data.saveFavorite;
      delete data.date;
      if (kind === 'sleep') {
        data.start += ':00+08:00';
        data.end += ':00+08:00';
      }
      const owner = account();
      const item = { kind, date, saveFavorite, data };
      const queueable = !editEntry && enabled();
      if (Object.values(data).some(value => typeof value === 'string' && value.length && !value.trim()))
        throw Error(t('请勿只填写空格。'));
      if (queueable) Object.assign(item, { ownerId: owner, submissionId: crypto.randomUUID() });
      if (offlineOwner && !queueable) throw Error(t('请先联网登录并开启离线记录。'));
      if (kind === 'sleep' && (Date.parse(data.end) <= Date.parse(data.start) ||
          Date.parse(data.end) > Date.now() || Date.parse(data.end) - Date.parse(data.start) > 86400000))
        throw Error(t('请填写有效的入睡与起床日期时间，睡眠时长应在 0 至 24 小时之间。'));
      let saved;
      try {
        if (queueable && (!navigator.onLine || offlineOwner)) throw { network: true };
        saved = await api('/api/entries' + (editEntry ? '/' + editEntry.id : ''), editEntry ? 'PUT' : 'POST', item);
      } catch (e) {
        if (!queueable || !e.network || owner !== account()) throw e;
        await outbox.enqueue(owner, item);
        await recount(owner);
        closeModal();
        render();
        toast(t('已暂存到本机，等待同步。'), 'info');
        return;
      }
      closeModal();
      await loadState();
      if (state.page === 'calendar') state.calendarDate = date;
      if (state.page === 'progress' && kind === 'training') {
        state.progressKey = exerciseKey(data);
        state.progressMetric = Number(data.weight) > 0 ? 'weight' : 'duration';
      }
      render();
      const pr = !editEntry && kind === 'training' && newRecord(state.entries, saved.id, today());
      if (pr) {
        const exercise = exerciseKey(data);
        island.show({
          kind: 'record', icon: 'trophy', title: pr === 'weight' ? '刷新重量纪录' : '刷新时长纪录',
          detail: () => [data.name, data[pr] + ' ' + (pr === 'weight' ? 'kg' : t('分钟')), t('运动已保存')].join(' · '),
          page: 'progress', link: '查看个人纪录', expanded: true,
          onOpen() { state.progressKey = exercise; state.progressMetric = pr; }
        });
      } else {
        island.show({ kind: 'success', title: saveFavorite ? '记录和常用动作已保存。' : editEntry ? '记录已修改' : '记录已保存。',
          page: 'records', link: '查看记录' });
      }
      editEntry = null;
    }
    if (form.id === 'goal-form') {
      await api('/api/goal', 'PUT', data);
      await loadState();
      closeModal();
      render();
      toast(t('目标已更新，修改历史已保留。'));
    }
    if (form.id === 'delete-entry-form') {
      await api('/api/entries/' + form.dataset.id, 'DELETE', {});
      await loadState();
      closeModal();
      render();
      toast(t('记录已删除。'));
    }
    if (form.id === 'admin-quota-form') {
      await api('/api/admin/users/' + encodeURIComponent(form.dataset.userId) + '/quota', 'PUT', data);
      await loadState();
      closeModal();
      render();
      toast(t('该用户的月度 AI 额度已更新。'));
    }
    if (form.id === 'reset-form') {
      await api('/api/auth/reset', 'POST', data);
      openAuth('login');
      toast(t('密码已重置，请使用新密码登录。'));
    }
    if (form.id === 'password-form') {
      await api('/api/password', 'PUT', data);
      closeModal();
      toast(t('密码已更新，其他会话已退出。'));
    }
    if (form.id === 'delete-account-form') {
      await api('/api/account', 'DELETE', { ...data, language });
      await outbox.forget(account()).catch(() => outbox.detach());
      state.user = null;
      state.page = 'overview';
      demoData();
      closeModal();
      render();
      toast(t('账户与个人记录已删除。'));
    }
    if (form.id === 'chat-form' || form.id === 'weekly-form') {
      const weekly = form.id === 'weekly-form';
      if (state.demo) {
        openAuth('login');
        return;
      }
      if (state.busy) return;
      if (!state.config.aiConfigured) throw Error(t('AI 暂未启用，问题未发送。'));
      if (data.aiConsent !== 'on') throw Error(t('请先确认本次 AI 分析的数据发送。'));
      const snapshot = weekly ? previewSnapshot : chatPreview;
      if (weekly && !snapshot) return;
      const question = weekly ? reportTitle(snapshot, language) : data.question.trim();
      if (!question) return;
      const owner = state.user;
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
        const result = await api('/api/ai/chat', 'POST', { ...payload, aiConsent: true, language, stream: true }, text => {
          if (state.user !== owner) return;
          state.partial = text;
          if (painting) return;
          painting = true;
          requestAnimationFrame(() => {
            painting = false;
            const box = $('#chat-body'), bubble = $('#partial-answer');
            if (!bubble || !box || state.user !== owner || !state.busy) return;
            const following = box.scrollHeight - box.clientHeight - box.scrollTop < 65;
            bubble.innerHTML = formatAnswer(state.partial);
            if (following) scrollChat();
          });
        });
        if (state.user !== owner) return;
        state.usage = result.usage;
        finish({ kind: 'success', title: weekly ? '周报已生成' : 'AI 已回答', page: 'ai', link: '查看对话' });
        for (const message of result.messages) {
          if (!state.messages.some((m) => m.id === message.id)) state.messages.push(message);
        }
      } catch (e) {
        if (state.user !== owner) return;
        finish({ kind: 'error', title: weekly ? '周报未生成' : '回答未生成', detail: e.message,
          page: weekly ? 'trends' : 'ai', link: '返回核对' });
        if (!weekly) state.draft = question;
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
  } catch (e) {
    if (error?.isConnected) error.textContent = e.message;
    else notifyError(e.message);
  } finally {
    if (button.isConnected) button.disabled = false;
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.defaultPrevented && !dialog.open && $('.sidebar.open')) {
    event.preventDefault();
    $('.mobile-toggle').click();
  }
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal();
  }
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  previewSnapshot = null;
  if (pendingCount && !syncing) synchronize();
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
});
function showLoadError() {
  app.innerHTML = `<main class="loading-screen" id="main">
    <section class="card load-error" role="alert">
      <h1>${t('暂时无法加载你的空间')}</h1>
      <p>${t('请检查网络连接后重试。重新加载不会更改已保存的记录。')}</p>
      <button class="button" data-action="retry-load">${t('重新加载')}</button>
    </section>
  </main>`;
}
async function start() {
  try {
    state.config = await api('/api/config');
    state.user = (await api('/api/me')).user;
    if (state.user) {
      await loadState();
      await connectOutbox();
    } else demoData();
  } catch (e) {
    if (e.network && outbox.deviceOwner()) {
      offlineOwner = outbox.deviceOwner();
      state.demo = false;
      await recount(offlineOwner).catch(() => {});
      render();
    } else showLoadError();
    return;
  }
  render();
  if (pendingCount) synchronize();
}
window.addEventListener('online', () => synchronize());
function refreshDailyGreeting() {
  const date = today();
  if (date === greetingDate) return;
  greetingDate = date;
  if (['calendar', 'progress', 'plan', 'overview'].includes(state.page) && !dialog.open) {
    if (state.demo) fillSamples();
    render();
  }
  const heading = $('.daily-heading');
  if (heading) heading.outerHTML = dailyHeading();
  const dateElement = $('[data-live-date]');
  if (dateElement) dateElement.textContent = headerDate();
  const weekday = $('.header-weekday');
  if (weekday)
    weekday.textContent = new Intl.DateTimeFormat(locale(), {
      weekday: 'short',
      timeZone: 'Asia/Shanghai'
    }).format(new Date());
}
setInterval(refreshDailyGreeting, 30000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    refreshDailyGreeting();
    if (pendingCount) synchronize();
  }
});
start();
