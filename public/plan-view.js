import { t, locale, language } from './i18n.js';
import { statusLabel } from './session-view.js';
import { adjustmentSnapshot, movableDates, timingMismatch, choices, planSnapshot, preferences, weekDates } from './plan.js';
import { previewId } from './ai-context.js';

const dayLabel = date => new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' }).format(new Date(date));
const short = date => date.slice(5).replace('-', '/');
const summary = settings => [settings.focus, settings.sport, settings.experience, settings.equipment].map(t).join(' · ');
const minutes = value => value + ' ' + t('分钟');

function recent(days) {
  const labels = [t('日期'), t('运动'), t('强度'), t('睡眠'), t('疲劳'), t('酸痛'), t('疼痛描述')];
  return `<div class="week-preview plan-data">
    <table aria-label="${t('近 7 天摘要')}"><thead><tr>${labels.map((label, i) =>
      `<th scope="col">${label}<small>${['', 'min', '1–5', 'h', '1–5', '0–5', ''][i]}</small></th>`).join('')}</tr></thead>
    <tbody>${days.map(day => `<tr><th scope="row">${short(day.date)}</th>
      ${[day.exerciseMinutes, day.effort, day.sleepHours, day.fatigue, day.soreness, day.painReported ? t('已填') : null]
        .map(value => `<td>${value ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${days.some(day => day.sports.length) ? `<p class="plan-sports">${days.filter(day => day.sports.length).map(day =>
      `<span>${short(day.date)} · ${day.sports.map(t).join(' / ')}</span>`).join('')}</p>` : ''}
    <p>${t('横线表示未记录。强度与酸痛取当天最高值，疲劳取最后一次。疼痛只标记是否填写。')}</p>
  </div>`;
}

function setup(state, options, ui) {
  const { today, selectField, field, icon } = ui;
  const latest = state.plans.active?.settings;
  const count = Math.min(7, state.goal.weeklyTraining || 3);
  const dates = weekDates(today());
  const selected = options?.dates ?? Array.from({ length: count }, (_, n) => dates[Math.floor(n * 7 / count)]);
  const labels = { focus: t('本次目标'), sport: t('运动偏好'), experience: t('训练经验'), equipment: t('可用器械') };
  const defaults = { ...latest, focus: state.goal.mode || latest?.focus, ...options };
  const snapshot = planSnapshot(state.entries, {}, today());
  return `<section class="plan-grid">
    <form class="card plan-panel" id="plan-setup">
      <h2>${icon('calendar')}${t('安排未来 7 天')}</h2>
      <p>${t('选出可以训练的日期，至少一天。未选日期留作休息。')}</p>
      <div class="plan-dates" role="group" aria-label="${t('可训练日期')}">
        ${dates.map(day => `<label><input type="checkbox" name="dates" value="${day}" ${selected.includes(day) ? 'checked' : ''}>
          <span>${dayLabel(day)}<b>${short(day)}</b></span></label>`).join('')}
      </div>
      <div class="field-grid">${Object.entries(choices).map(([name, values]) =>
        selectField(name, labels[name], values, defaults[name] || values[0])).join('')}</div>
      ${field('minutes', t('每次最多训练多久（10–180 分钟）'), 'number', defaults.minutes ?? 45, 'required min="10" max="180" step="1"')}
      <p>${t('本次偏好不改变已保存的个人目标。')}</p>
      <div class="form-error" role="alert"></div>
      <button type="submit" class="button full">${t('预览发送数据')}${icon('arrow')}</button>
    </form>
    <aside class="card plan-panel">
      <h2>${icon('pulse')}${t('近 7 天摘要')}</h2>
      <p>${snapshot.days[0].date} – ${snapshot.days.at(-1).date} · ${t('北京时间')}</p>
      ${recent(snapshot.days)}
      <div class="notice">${t('预览免费。确认生成后使用 1 次 AI 额度，失败不扣。草稿需再次确认才会生效。')}</div>
      ${state.demo ? `<button class="text-button" data-action="auth">${t('登录后生成个人计划')} →</button>` : ''}
    </aside>
  </section>`;
}

function preview(snapshot, state, esc) {
  const s = snapshot.settings;
  const reason = state.demo ? t('示例数据不会发送给 AI。') : !state.config.aiConfigured ? t('AI 暂未启用，仍可记录和查看趋势。')
    : state.busy ? t('请等待本次回答完成。') : !state.usage.remaining ? t('本月额度已用完，下月重置。') : '';
  const provider = state.config.aiProviderName === '尚未填写' ? t('AI 服务') : state.config.aiProviderName;
  return `<form id="plan-preview">
    <strong>${summary(s)} · ${minutes(s.minutes)}</strong>
    <p>${s.dates.join(' · ')}</p>
    <h3>${t('近 7 天摘要')} · ${snapshot.days[0].date} – ${snapshot.days.at(-1).date}</h3>
    ${recent(snapshot.days)}
    ${snapshot.schedule ? `<h3>${t('原计划与执行情况')}</h3>
      <div class="plan-sports">${snapshot.schedule.map(row => `<span>${row.date} · ${minutes(row.minutes)} · ${statusLabel(row.status)}</span>`).join('')}</div>
      <p>${t('发送上方偏好、可调整日期、七天摘要和原计划的日期、分钟数及标记。不发送标题、训练说明或对话。')}</p>
      <p class="notice">${t('仅调整今天起未标记的训练。过去、完成、跳过和休息的安排保持原样。')}</p>`
      : `<p>${t('仅发送所选偏好、训练日期和上述七天摘要。不发送备注、疼痛原文、身体测量或对话。')}</p>`}
    ${snapshot.days.at(-1).painReported && snapshot.days.at(-1).fatigue >= 4 ?
      `<p class="notice">${t('今天同时记录了高疲劳和疼痛描述。为了先核实情况，今天和明天选中的训练日将安排休息。')}</p>` : ''}
    <div class="form-error" role="alert"></div>
    ${reason ? `<div class="notice">${reason}</div>` :
      `<label class="report-consent"><input name="consent" type="checkbox" required>
       <span>${t('我同意将以上数据发送至')} ${esc(provider)}${t('，用于生成计划草稿。成功使用 1 次 AI 额度。')}</span></label>`}
    <div class="form-footer"><button type="button" class="button secondary" data-action="close-modal">${t('返回调整')}</button>
      ${reason ? '' : `<button class="button" type="submit">${t('生成草稿')}</button>`}</div>
  </form>`;
}

function timingNote(row) {
  return timingMismatch(row)
    ? '<p class="notice warning">' + t('分段时间或动作轮数与标注时长不一致，请核对休息和转换时间。') + '</p>'
    : '';
}

function schedule(plan, slot, ui, state, generating) {
  const { esc, today } = ui;
  const draft = slot === 'draft';
  const days = weekDates(plan.start);
  const expired = days.at(-1) < today();
  const current = state.plans.active;
  const stale = plan.sourceId && (current?.id !== plan.sourceId || plan.sessions.some(row => row.date < today()));
  const canAdjust = !draft && !state.plans.draft && !generating &&
    plan.sessions.some(row => row.minutes > 0 && row.date >= today() && !plan.statuses?.[row.date]);
  return `<article class="card plan-panel plan-schedule">
    <div class="plan-line"><h2>${plan.sourceId ? t('调整草稿') : draft ? t('待确认草稿') : expired ? t('上次计划') : t('当前计划')}</h2>
      <span class="tag">${plan.start} – ${days.at(-1)}</span></div>
    <p>${summary(plan.settings)}</p>
    ${stale ? `<p class="notice">${t('原计划或日期已变化，请丢弃草稿再重新调整。')}</p>` : ''}
    ${(plan.sourceId ? plan.settings.dates : days).map(date => {
      const row = plan.sessions.find(item => item.date === date);
      const prior = plan.sourceId && current?.sessions.find(item => item.date === date);
      const status = plan.statuses?.[date];
      return `<div class="plan-session ${date === today() ? 'current' : ''}">
        <time>${dayLabel(date)}<br>${short(date)}</time>
        <div><strong>${row ? esc(row.title) : t('休息日')}</strong>
          ${status ? `<span class="tag">${statusLabel(status)}</span>` : ''}
          ${row ? `<p>${esc(row.details)}</p>${timingNote(row)}` : ''}
          ${prior && !stale ? `<details><summary>${t('原安排')} · ${minutes(prior.minutes)}</summary>${esc(prior.title)} · ${esc(prior.details)}</details>` : ''}
        </div>
        <div class="plan-links">${row ? `<b>${minutes(row.minutes)}</b>` : ''}
          ${draft ? '' : `<button class="text-button" data-page="calendar" data-plan-date="${date}">${t('日历')} ↗</button>`}
        </div>
      </div>`;
    }).join('')}
    <p>${t('计划仅供参考，不会自动记为训练。如有伤痛，请先寻求专业评估。')}</p>
    ${canAdjust ? `<div class="plan-adjust">
      <div><strong>${t('接下来怎么练？')}</strong><p>${t('结合执行情况、运动、睡眠和恢复，先预览再生成调整草稿。')}</p></div>
      <button class="button secondary small" data-plan-adjust="preview">${ui.icon('spark')}${t('调整后续训练')}</button>
    </div>` : ''}
    <div class="plan-line">
      <button class="text-button" data-plan-remove="${slot}">${draft ? t('丢弃草稿') : t('删除计划')}</button>
      ${expired || stale ? '' : `<button class="button" data-plan-edit="${slot}">${draft ? t('调整并确认') : t('修改计划')}</button>`}
    </div>
  </article>`;
}

function editor(plan, replacing, ui) {
  const { esc, field, modalFooter } = ui;
  return `<form id="plan-edit">
    <p class="notice">${t('每项可修改标题、分钟数和内容。0 分钟表示休息。每次最多')} ${minutes(plan.settings.minutes)}。</p>
    ${plan.sessions.map((row, i) => `<fieldset><legend>${row.date} · ${dayLabel(row.date)}</legend>
      ${timingNote(row)}
      ${field('title' + i, t('训练主题'), 'text', row.title, 'required maxlength="60"')}
      ${field('minutes' + i, t('分钟'), 'number', row.minutes, 'required min="0" max="' + plan.settings.minutes + '"')}
      <label class="field">${t('训练内容')}<textarea name="details${i}" maxlength="400" rows="3" required>${esc(row.details)}</textarea></label>
    </fieldset>`).join('')}
    ${plan.sourceId ? `<p class="notice">${t('仅修改以上日期，其余安排和实际记录不变。')}</p>` : replacing ? `<p class="notice">${t('确认后将替换当前计划，实际训练记录不会改变。')}</p>` : ''}
    ${modalFooter(plan.sourceId ? t('确认调整') : replacing ? t('确认替换计划') : t('确认保存计划'))}
  </form>`;
}

export function todayPlan(plans, today, esc, icon) {
  const plan = plans.active;
  const found = plan?.sessions.find(row => row.date === today);
  const inWeek = plan && weekDates(plan.start).includes(today);
  const title = inWeek ? t('今日安排') : t('AI 训练计划');
  const text = inWeek ? (found ? esc(found.title) + ' · ' + minutes(found.minutes) : t('休息日'))
    : plans.draft ? t('你有一份待确认的计划草稿。') : t('按目标、时间和恢复情况安排接下来一周。');
  return `<section class="card plan-line plan-today">
    <div><strong>${icon('calendar')} ${title}</strong><p>${text}${plan?.statuses?.[today] ? ' · ' + statusLabel(plan.statuses[today]) : ''}</p></div>
    <button data-page="plan" class="button secondary small">${inWeek || plans.draft ? t('查看计划') : t('制定计划')}${icon('arrow')}</button>
  </section>`;
}

export function createPlanner(state, ui) {
  const { today, api, esc, render, toast, island, openModal, closeModal, modalFooter, loadState } = ui;
  let options, pending, sourceId, editing, generating = false;
  function view() {
    const { draft, active } = state.plans;
    return (generating ? `<section role="status" class="card plan-panel">${t('正在生成计划草稿…')}</section>` : '')
      + (draft ? schedule(draft, 'draft', ui, state, generating) : '')
      + (active ? schedule(active, 'active', ui, state, generating) : '')
      + (!draft && !generating ? setup(state, options, ui) : '');
  }
  async function updateSession(owner, input) {
    try {
      const result = await api('/api/plan/session', 'PUT', input);
      if (owner !== state.user) return;
      state.plans = result.plans;
      if (input.moveTo) {
        closeModal();
        state.calendarDate = input.moveTo;
      }
      render();
      toast(t('训练计划已更新。'));
    } catch (e) {
      if (owner !== state.user) return;
      if (e.status === 409) {
        if (input.moveTo) closeModal();
        await loadState();
        render();
      }
      throw e;
    }
  }
  function action(button) {
    const active = state.plans.active;
    if (button.dataset.session) {
      const date = state.calendarDate || today();
      const status = button.dataset.session;
      if (status === 'move') {
        editing = { date, id: active.id };
        const dates = movableDates(active, date, today());
        return openModal(t('改期'), `<form id="plan-move">
          <p>${date} · ${t('仅可改到本计划内尚未安排的日期。')}</p>
          ${ui.selectField('moveTo', t('新日期'), dates, dates[0])}
          ${modalFooter(t('确认改期'))}</form>`);
      }
      button.disabled = true;
      return updateSession(state.user, { id: active.id, date, status }).finally(() => { button.disabled = false; });
    }
    if (button.dataset.planAdjust) {
      pending = adjustmentSnapshot(state.entries, active, today());
      if (!pending) return toast(t('计划已变更，请刷新后重试。'), 'error');
      sourceId = active.id;
      return openModal(t('调整后续训练'), preview(pending, state, esc));
    }
    const slot = button.dataset.planEdit || button.dataset.planRemove;
    const plan = state.plans[slot];
    editing = { slot, plan, activeId: state.plans.active?.id ?? null };
    if (button.dataset.planEdit) {
      openModal(t('核对训练安排'), editor(plan, slot === 'draft' && state.plans.active, ui));
    } else {
      openModal(slot === 'draft' ? t('丢弃草稿') : t('删除计划'),
        `<form id="plan-remove"><p>${t('只删除这份安排，不会清除训练记录。')}</p>${modalFooter(t('确认删除'))}</form>`);
    }
  }
  function remember(form) {
    if (!form) return;
    const fields = new FormData(form);
    options = { ...Object.fromEntries(fields), minutes: Number(fields.get('minutes')), dates: fields.getAll('dates') };
  }
  async function submit(form) {
    const owner = state.user;
    const fields = new FormData(form);
    const submitter = form.querySelector('[type=submit]');
    const error = form.querySelector('.form-error');
    const fail = message => { if (form.isConnected && error) error.textContent = message; else toast(message, 'error'); };
    if (form.id === 'plan-setup') {
      remember(form);
      const settings = preferences(options, today());
      if (!settings) return fail(t('请检查计划偏好和可训练日期。'));
      options = settings;
      sourceId = undefined;
      pending = planSnapshot(state.entries, settings, today());
      error.textContent = '';
      openModal(t('核对计划数据'), preview(pending, state, esc));
      return;
    }
    if (!owner || !submitter || submitter.disabled) return;
    const generatingNow = form.id === 'plan-preview';
    if (generatingNow && (generating || !fields.has('consent'))) return;
    submitter.disabled = true;
    if (form.id === 'plan-move') {
      try { await updateSession(owner, { ...editing, moveTo: fields.get('moveTo') }); }
      catch (e) { if (owner === state.user) fail(e.message); }
      finally { submitter.disabled = false; }
      return;
    }
    let finish;
    try {
      let result;
      if (generatingNow) {
        generating = true;
        const snapshot = pending, source = sourceId;
        const provider = state.config.aiProviderName;
        const lang = language;
        closeModal();
        render();
        const id = await previewId(snapshot, owner.id, provider);
        if (owner !== state.user) return;
        finish = island.start({ title: '正在生成训练计划', page: 'plan', link: '查看计划' });
        result = await api('/api/ai/plan', 'POST', { sourceId: source, settings: snapshot.settings, previewId: id, aiConsent: true, language: lang });
      } else {
        const { slot, plan, activeId } = editing;
        const remove = form.id === 'plan-remove';
        const body = { slot, id: plan.id, activeId };
        if (!remove) {
          body.confirm = true;
          body.sessions = plan.sessions.map(({ date }, i) => ({
            date, title: fields.get('title' + i), minutes: Number(fields.get('minutes' + i)), details: fields.get('details' + i)
          }));
        }
        result = await api('/api/plan', remove ? 'DELETE' : 'PUT', body);
        if (form.isConnected) closeModal();
      }
      if (owner !== state.user) return;
      state.plans = result.plans;
      if (result.usage) state.usage = result.usage;
      if (state.page === 'plan') window.scrollTo({ top: 0, behavior: 'instant' });
      if (finish) finish({ kind: 'success', title: '训练计划已生成', detail: '草稿已生成，请核对后确认。',
        page: 'plan', link: '查看草稿', expanded: true });
      else toast(t('训练计划已更新。'));
    } catch (e) {
      if (owner !== state.user) return;
      finish?.({ kind: 'error', title: '计划未生成', detail: e.message, page: 'plan', link: '返回核对' });
      if (e.status === 409) {
        if (form.isConnected) closeModal();
        const config = await api('/api/config');
        if (owner !== state.user) return;
        state.config = config;
        await loadState();
      }
      if (!finish && owner === state.user) fail(e.message);
    } finally {
      if (owner === state.user && generatingNow) generating = false;
      if (owner === state.user && ['overview', 'plan', 'calendar'].includes(state.page)) render();
      submitter.disabled = false;
    }
  }
  return { view, action, submit, remember, reset() { options = pending = editing = null; sourceId = undefined; generating = false; } };
}
