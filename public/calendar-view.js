import { sessionCard } from './session-view.js';
import { weekDates } from './plan.js';
import { language, locale, t, countLabel } from './i18n.js';
import { mondayOffset, moveMonth, trainingIndex, level, totals, yearDays } from './calendar.js';

const weekdays = () => language === 'zh'
  ? ['一', '二', '三', '四', '五', '六', '日']
  : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function monthLabel(date, short = false) {
  return new Intl.DateTimeFormat(locale(), {
    month: short ? 'short' : 'long', year: short ? undefined : 'numeric', timeZone: 'UTC'
  }).format(new Date(date));
}

function description(day) {
  if (!day) return t('未记运动');
  if (day.rest) return t('休息日');
  return countLabel(day.sessions, '次') + ' · ' + Number(day.minutes.toFixed(1)) + ' ' + t('分钟');
}

function navigation(selected, today, annual, icon) {
  const step = annual ? 12 : 1;
  const before = moveMonth(selected, -step);
  const after = moveMonth(selected, step);
  const last = selected.slice(0, annual ? 4 : 7) === today.slice(0, annual ? 4 : 7);
  const previous = annual ? t('上一年') : t('上个月');
  const next = annual ? t('下一年') : t('下个月');
  return `<div class="cal-nav">
    <button data-jump="${before}" aria-label="${previous}" ${before.startsWith('0000') ? 'disabled' : ''}>${icon('chevron')}</button>
    <strong>${annual ? selected.slice(0, 4) : monthLabel(selected)}</strong>
    <button data-jump="${after > today ? today : after}" aria-label="${next}" ${last ? 'disabled' : ''}>${icon('chevron')}</button>
  </div>`;
}

function dayButton(date, index, selected, today, annual, planDays, sessions) {
  const day = index.get(date);
  const future = date > today;
  const planned = sessions.has(date);
  const label = date + ' · ' + (future ? t('未来日期') : description(day)) + (planned ? ' · ' + t('计划训练') : '');
  return `<button class="${annual ? 'heat-cell' : 'cal-day'}"
    data-day="${date}" data-level="${future ? 'future' : level(day)}"
    aria-label="${label}" aria-pressed="${selected === date}"
    ${date === today ? 'aria-current="date"' : ''} ${future && !planDays.includes(date) ? 'disabled' : ''}
    ${planned && !annual ? 'data-planned' : ''}
    tabindex="${selected === date ? 0 : -1}">${annual ? '' : Number(date.slice(-2))}</button>`;
}

function summary({ days, minutes, sessions }) {
  return `<div class="cal-totals">
    <span><b>${days}</b> ${t('训练天数')}</span>
    <span><b>${sessions}</b> ${t('训练次数')}</span>
    <span><b>${Number(minutes.toFixed(1)).toLocaleString(locale())}</b> ${t('分钟')}</span>
  </div>`;
}

function annualCard(dates, index, selected, today, icon, planDays, sessions, last) {
  const offset = mondayOffset(dates[0]);
  const columns = Math.ceil((dates.length + offset) / 7);
  const labels = dates.map((date, i) => {
    if (!date.endsWith('-01')) return '';
    const column = Math.floor((i + offset) / 7) + 1;
    return `<span style="grid-column:${column}/span 3">${monthLabel(date, true)}</span>`;
  }).join('');
  return `<article class="card cal-year">
    <div class="cal-head"><h2>${t('年度运动热力图')}</h2>${navigation(selected, last, true, icon)}</div>
    ${summary(totals(index, selected.slice(0, 4)))}
    <div class="heat-wrap">
      <div class="heat-week">${weekdays().map((name, i) => `<span>${i % 2 ? '' : name}</span>`).join('')}</div>
      <div class="heat-scroll"><div class="heat-inner" style="--weeks:${columns}">
        <div class="heat-months">${labels}</div>
        <div class="heat-grid" role="group" aria-label="${t('年度运动热力图')}">
          ${'<i></i>'.repeat(offset)}${dates.map(date => dayButton(date, index, selected, today, true, planDays, sessions)).join('')}
        </div>
      </div></div>
    </div>
    <div class="cal-foot">
      <span class="heat-info">${selected} · ${selected > today ? t('未来日期') : description(index.get(selected))}</span>
      <div class="heat-legend">
        <span><i data-level="empty"></i>${t('未记运动')}</span>
        <span><i data-level="rest"></i>${t('休息日')}</span>
        <span>${t('分钟')} <i data-level="1"></i>&lt;30 <i data-level="2"></i>30+ <i data-level="3"></i>60+ <i data-level="4"></i>90+</span>
      </div>
    </div>
  </article>`;
}

export function calendarView(state, { today, icon, dateLabel, recordRows, esc }) {
  const plan = state.plans?.active;
  const planDays = plan ? weekDates(plan.start) : [];
  const sessions = new Set(plan?.sessions.filter(row => row.minutes).map(row => row.date));
  const last = planDays.at(-1) > today ? planDays.at(-1) : today;
  const selected = state.calendarDate && state.calendarDate <= last ? state.calendarDate : today;
  const future = selected > today;
  const dates = yearDays(selected.slice(0, 4));
  const month = selected.slice(0, 7);
  const current = dates.filter(date => date.startsWith(month));
  const index = trainingIndex(state.entries, state.restDays, today);
  const entries = state.entries.filter(entry => entry.date === selected);
  const day = index.get(selected);
  return `<section class="calendar">
    ${annualCard(dates, index, selected, today, icon, planDays, sessions, last)}
    <div class="cal-columns">
      <article class="card cal-month">
        <div class="cal-head">${navigation(selected, last, false, icon)}
          <button class="button ghost small" data-jump="${today}">${t('今天')}</button>
        </div>
        ${summary(totals(index, month))}
        <div class="cal-grid" role="group" aria-label="${monthLabel(selected)}">
          ${weekdays().map(name => `<span>${name}</span>`).join('')}
          ${'<i></i>'.repeat(mondayOffset(current[0]))}
          ${current.map(date => dayButton(date, index, selected, today, false, planDays, sessions)).join('')}
        </div>
        ${sessions.size ? `<div class="cal-legend">◆ ${t('计划训练')} · ${t('热力图仅统计实际记录')}</div>` : ''}
      </article>
      <article class="card cal-detail">
        <div class="cal-head"><h2 aria-live="polite">${dateLabel(selected)}</h2>
          ${future ? '' : `<button class="button small" data-action="add">${icon('plus')}${t('添加记录')}</button>`}
        </div>
        ${sessionCard(plan, selected, today, esc)}
        ${future ? '' : `<div class="cal-status"><span>${description(day)}</span>
          ${day?.sessions ? '' : `<button class="text-button" data-action="rest" data-date="${selected}">${day?.rest ? t('取消休息标记') : t('标记为休息日')}</button>`}
        </div>`}
        ${future ? '' : entries.length ? recordRows(entries) : `<div class="cal-empty">${icon(day?.rest ? 'moon' : 'calendar')}<p>${day?.rest ? t('已标记休息，仍可补充其他记录。') : t('这一天还没有记录，可在这里补记。')}</p></div>`}
      </article>
    </div>
  </section>`;
}

let heatObserver;
export function bindCalendar(root) {
  heatObserver?.disconnect();
  heatObserver = null;
  const track = root.querySelector('.heat-scroll');
  if (!track) return;
  const active = track.querySelector('[aria-pressed=true]');
  const center = () => { track.scrollLeft = active.offsetLeft - track.clientWidth / 2; };
  center();
  heatObserver = new ResizeObserver(center);
  heatObserver.observe(track);
  const info = root.querySelector('.heat-info');
  const saved = info.textContent;
  const inspect = event => { info.textContent = event.target.getAttribute('aria-label') || saved; };
  track.addEventListener('pointerover', inspect);
  track.addEventListener('focusin', inspect);
  track.addEventListener('pointerleave', () => { info.textContent = saved; });
  track.addEventListener('focusout', () => { info.textContent = saved; });
  for (const grid of root.querySelectorAll('.heat-grid,.cal-grid')) {
    const days = Array.from(grid.querySelectorAll('button:enabled'));
    const horizontal = grid.classList.contains('heat-grid') ? 7 : 1;
    const vertical = 8 - horizontal;
    grid.addEventListener('keydown', event => {
      const delta = { ArrowLeft: -horizontal, ArrowRight: horizontal, ArrowUp: -vertical, ArrowDown: vertical }[event.key];
      if (!delta) return;
      event.preventDefault();
      days[days.indexOf(event.target) + delta]?.focus();
    });
  }
}
