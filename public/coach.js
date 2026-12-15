import { formatAnswer } from './answer.js';
import { t, language } from './i18n.js';
import { threadBar } from './threads.js';
import { chatSnapshot, threadMessages } from './ai-context.js';

function suggestions() {
  return [
    ['food', t('今天吃了这些，还需要补蛋白粉吗？')],
    ['dumbbell', t('下午练了腿，什么时候适合再练？')],
    ['moon', t('最近的睡眠会影响训练吗？')],
    ['heart', t('结合我的目标，明天可以怎么练？')]
  ];
}

function welcome(esc, icon) {
  return `<div class="chat-welcome">
    <div class="ai-avatar">${icon('spark')}</div>
    <h2>${t('今天，想聊聊什么？')}</h2>
    <p>${t('选择一个问题，再补充你今天的感受。')}</p>
    <div class="prompt-grid">
      ${suggestions()
        .map(
          ([symbol, question]) => `
        <button class="prompt" data-prompt="${esc(question)}">
          ${icon(symbol)}${esc(question)}
        </button>`
        )
        .join('')}
    </div>
  </div>`;
}

function dataDetails({ goal, records, history }, esc) {
  const labels = {
    mode: '目标', targetWeight: '目标体重 (kg)', targetWaist: '目标腰围 (cm)', weeklyTraining: '每周训练次数',
    sleepHours: '睡眠目标 (h)', protein: '蛋白质 (g)', calories: '热量 (kcal)', note: '备注',
    type: '运动类型', name: '动作', part: '部位', time: '时间', weight: '重量 (kg)', duration: '时长',
    intensity: '主观强度', meal: '餐次', food: '食物', portion: '份量', source: '来源',
    supplement: '补剂', supplementProtein: '补剂蛋白质 (g)', start: '入睡 (UTC)', end: '起床 (UTC)',
    quality: '睡眠质量', fatigue: '疲劳', soreness: '酸痛', pain: '疼痛', height: '身高 (cm)',
    bodyFat: '体脂率 (%)', waist: '腰围 (cm)', heartRate: '静息心率', hip: '臀围 (cm)',
    chest: '胸围 (cm)', thigh: '大腿围 (cm)', arm: '上臂围 (cm)'
  };
  const kinds = { training: t('运动'), nutrition: t('饮食'), sleep: t('睡眠'), recovery: t('恢复'), body: t('身体指标') };
  const describe = (data, kind) => Object.entries(data)
    .filter(([, value]) => value != null && value !== '')
    .map(([key, value]) => {
      const unit = key === 'duration' ? (kind === 'sleep' ? ' h' : ' min') : '';
      return esc(t(labels[key] || key)) + ' ' + esc(value) + unit;
    }).join(' · ');
  const section = (title, content) => `<div><strong>${title}</strong><p>${content}</p></div>`;
  return [
    section(t('当前目标'), describe(goal) || t('未设置')),
    ...[...records.recentRecords, ...records.bodyMeasurements].map(({ date, kind, data }) =>
      section(esc(date) + ' · ' + kinds[kind], describe(data, kind))),
    ...history.map(message => section(message.role === 'user' ? t('你') : t('FormLoop · 循练 AI'), esc(message.content)))
  ].join('');
}

function preview(state, snapshot, esc) {
  const { recentRecords, bodyMeasurements, contextTruncated } = snapshot.records;
  const count = (kind) => recentRecords.filter((r) => r.kind === kind).length;
  const rows = [
    [t('当前目标'), t(state.goal.mode) || t('未设置')],
    [t('身体测量'), bodyMeasurements.length + (language === 'zh' ? ' 条' : '')],
    [t('运动 / 饮食'), count('training') + ' / ' + count('nutrition') + (language === 'zh' ? ' 条' : '')],
    [t('睡眠 / 恢复'), count('sleep') + ' / ' + count('recovery') + (language === 'zh' ? ' 条' : '')],
    [t('近期对话'), snapshot.history.length + (language === 'zh' ? ' 条' : '')]
  ];
  return `<article class="card">
    <h3>${state.demo ? t('分析范围示例') : t('本次预计参考')}</h3>
    ${rows
      .map(
        ([label, value]) => `
      <div class="context-item"><span>${label}</span><strong>${esc(value)}</strong></div>`
      )
      .join('')}
    <p>${t('日常记录取近 30 天，身体测量另取最近 6 次。')}${contextTruncated ? t('记录较多，已优先选取较新的内容。') : ''}${t('仅参考当前对话最近 8 条消息。')}</p>
    <p>${state.demo ? t('示例数据不会发送给 AI。') : t('记录包含备注。请避免填写姓名、联系方式等隐私信息。')}</p>
    ${state.demo ? '' : `<details class="chat-preview">
      <summary>${t('查看发送明细')}</summary>
      <div class="shared-data" tabindex="0">${dataDetails(snapshot, esc)}</div>
    </details>`}
  </article>`;
}

export function coachView(state, { today, snapshot = chatSnapshot(state, today), esc, icon }) {
  const { demo, config, busy, usage } = state;
  const visible = threadMessages(state);
  const messages = busy
    ? [...visible, { role: 'user', content: state.pendingQuestion }]
    : visible;
  const provider =
    config.aiProviderName && config.aiProviderName !== '尚未填写'
      ? esc(t(config.aiProviderName))
      : t('AI 服务');
  const canSend = !demo && config.aiConfigured && usage.remaining > 0;
  const status = demo
    ? t('示例预览')
    : !config.aiConfigured
      ? t('暂未启用')
      : `${t('本月剩余')} ` + usage.remaining + (language === 'zh' ? ' 次' : '');
  const consent = `<label><input type="checkbox" name="aiConsent" ${busy ? 'disabled' : ''}>
      ${t('仅本次允许将问题、目标、相关记录和近期对话发送给')} ${provider}</label>`;
  const help = demo
    ? t('登录后可用自己的记录提问')
    : !config.aiConfigured
      ? t('AI 暂未启用，仍可记录和查看趋势。')
      : t('本月额度已用完，下月重置。');
  return `<div class="chat-layout">
    <article class="card chat-card">
      <div class="chat-head">
        <div class="chat-identity"><span class="ai-avatar">${icon('spark')}</span>
          <div><strong>${t('FormLoop · 循练 AI')}</strong><small>${t('训练 · 饮食 · 恢复')}</small></div>
        </div>
        <span class="tag">${status}</span>
      </div>
      ${threadBar(state, esc, icon)}
      <div class="chat-body" id="chat-body" role="log" aria-label="${t('对话')}">
        ${
          messages.length
            ? messages
                .map(
                  (m) => `
          <div class="message ${m.role === 'user' ? 'user' : ''}">
            <div class="message-label">${m.role === 'user' ? t('你') : t('FormLoop · 循练 AI')}</div>
            ${m.role === 'user' ? '<div class="bubble">' + esc(m.content) + '</div>' :
              '<div class="bubble answer">' + formatAnswer(m.content) + '</div>'}
          </div>`
                )
                .join('')
            : welcome(esc, icon)
        }
        ${busy ? `<div class="message"><div class="bubble answer" id="partial-answer" aria-busy="true">${state.partial ? formatAnswer(state.partial) : t('正在结合你的记录思考…')}</div></div>` : ''}
      </div>
      <form id="chat-form" class="chat-composer">
        <textarea name="question" id="chat-question" maxlength="2000" required
          placeholder="${t('问问今天的训练、饮食或恢复…')}" aria-label="${t('向 AI 提问')}" ${busy ? 'disabled' : ''}>${esc(state.draft)}</textarea>
        <div class="composer-bottom">
          ${canSend ? consent : `<small>${help}</small>`}
          <button class="button small" type="submit" ${busy || (!demo && !canSend) ? 'disabled' : ''} ${demo ? 'formnovalidate' : ''}>
            ${demo ? t('登录提问') : busy ? t('分析中') : t('发送')} ${icon('arrow')}
          </button>
        </div>
      </form>
    </article>
    <aside class="chat-side">
      ${preview(state, snapshot, esc)}
      <article class="card">
        <h3>${t('参考资料')}</h3>
        <p>${t('大致份量只能用于估算。AI 建议无法替代诊断，如有疼痛或异常症状，请寻求专业评估。')}</p>
        ${(config.sources || []).map((s) => `<a class="source-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(t(s.title))} ↗</a>`).join('')}
      </article>
    </aside>
  </div>`;
}

export function dailyQuestion(records) {
  const kinds = new Set(records.map((r) => r.kind));
  if (kinds.has('training')) return t('今天练完了，下次训练怎么安排？');
  if (kinds.has('nutrition')) return t('按今天记录的饮食，蛋白质够吗？');
  if (kinds.has('sleep') || kinds.has('recovery')) return t('根据今天的状态，适合怎样的运动？');
  return t('想让训练更有规律，第一周怎么安排？');
}

export function coachCard(state, records, { esc, icon }) {
  const question = state.draft || dailyQuestion(records);
  const labels = { training: t('运动'), nutrition: t('饮食'), sleep: t('睡眠'), recovery: t('恢复') };
  const summary = Object.entries(labels).flatMap(([kind, name]) => {
    const count = records.filter((record) => record.kind === kind).length;
    return count
      ? ['<span class="coach-chip">' + name + ' ' + count + (language === 'zh' ? ' 条' : '') + '</span>']
      : [];
  });
  const heading = state.busy ? t('正在分析你的记录…') : state.draft ? t('继续刚才的问题') : question;
  const caption = summary.length
    ? t('今天已记录以下内容。提问前可以补充感受，确认后才会发送。')
    : t('可以先聊目标，也可以记录一次运动，让提问更具体。');
  return `<article class="card coach-card">
    <div class="coach-head">
      <div class="coach-title">${icon('spark')} ${t('AI 健身助手')}</div>
      <span class="tag">${state.demo ? t('示例问题') : t('今日提问')}</span>
    </div>
    <h3>${esc(heading)}</h3>
    <p>${caption}</p>
    <div class="coach-chips">${summary.join('')}</div>
    <button class="button" data-page="ai" data-suggestion="${state.busy ? '' : esc(question)}">
      ${state.busy ? t('查看对话') : state.draft ? t('继续编辑') : t('带着问题去聊聊')} ${icon('arrow')}
    </button>
    <div class="coach-orbit"></div>
  </article>`;
}
