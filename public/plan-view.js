import { t, locale, language } from './i18n.js';
import { timingMismatch, choices, planSnapshot, preferences, weekDates } from './plan.js';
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
    <p>${t('仅发送所选偏好、训练日期和上述七天摘要。不发送备注、疼痛原文、身体测量或对话。')}</p>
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

function schedule(plan, slot, ui) {
  const { esc, today } = ui;
  const draft = slot === 'draft';
  const days = weekDates(plan.start);
  const expired = days.at(-1) < today();
  return `<article class="card plan-panel plan-schedule">
    <div class="plan-line"><h2>${draft ? t('待确认草稿') : expired ? t('上次计划') : t('当前计划')}</h2>
      <span class="tag">${plan.start} – ${days.at(-1)}</span></div>
    <p>${summary(plan.settings)}</p>
    ${days.map(date => {
      const row = plan.sessions.find(item => item.date === date);
      return `<div class="plan-session ${date === today() ? 'current' : ''}">
        <time>${dayLabel(date)}<br>${short(date)}</time>
        <div><strong>${row ? esc(row.title) : t('休息日')}</strong>${row ? `<p>${esc(row.details)}</p>${timingNote(row)}` : ''}</div>
        ${row ? `<b>${minutes(row.minutes)}</b>` : ''}
      </div>`;
    }).join('')}
    <p>${t('计划仅供参考，不会自动记为训练。如有伤痛，请先寻求专业评估。')}</p>
    <div class="plan-line">
      <button class="text-button" data-plan-remove="${slot}">${draft ? t('丢弃草稿') : t('删除计划')}</button>
      ${expired ? '' : `<button class="button" data-plan-edit="${slot}">${draft ? t('调整并确认') : t('修改计划')}</button>`}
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
    ${replacing ? `<p class="notice">${t('确认后将替换当前计划，实际训练记录不会改变。')}</p>` : ''}
    ${modalFooter(replacing ? t('确认替换计划') : t('确认保存计划'))}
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
    <div><strong>${icon('calendar')} ${title}</strong><p>${text}</p></div>
    <button data-page="plan" class="button secondary small">${inWeek || plans.draft ? t('查看计划') : t('制定计划')}${icon('arrow')}</button>
  </section>`;
}

export function createPlanner(state, ui) {
  const { today, api, esc, render, toast, island, openModal, closeModal, modalFooter, loadState } = ui;
  let options, pending, editing, generating = false;
  function view() {
    const { draft, active } = state.plans;
    return (generating ? `<section role="status" class="card plan-panel">${t('正在生成计划草稿…')}</section>` : '')
      + (draft ? schedule(draft, 'draft', ui) : '')
      + (active ? schedule(active, 'active', ui) : '')
      + (!draft && !generating ? setup(state, options, ui) : '');
  }
  function action(button) {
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
      pending = planSnapshot(state.entries, settings, today());
      error.textContent = '';
      openModal(t('核对计划数据'), preview(pending, state, esc));
      return;
    }
    if (!owner || !submitter || submitter.disabled) return;
    const generatingNow = form.id === 'plan-preview';
    if (generatingNow && (generating || !fields.has('consent'))) return;
    submitter.disabled = true;
    let finish;
    try {
      let result;
      if (generatingNow) {
        generating = true;
        const snapshot = pending;
        const provider = state.config.aiProviderName;
        const lang = language;
        closeModal();
        render();
        const id = await previewId(snapshot, owner.id, provider);
        if (owner !== state.user) return;
        finish = island.start({ title: '正在生成训练计划', page: 'plan', link: '查看计划' });
        result = await api('/api/ai/plan', 'POST', { settings: snapshot.settings, previewId: id, aiConsent: true, language: lang });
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
      if (owner === state.user && ['overview', 'plan'].includes(state.page)) render();
      submitter.disabled = false;
    }
  }
  return { view, action, submit, remember, reset() { options = pending = editing = null; generating = false; } };
}
