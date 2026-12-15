import { t } from './i18n.js';
import { movableDates, weekDates } from './plan.js';

export function statusLabel(status) {
  return ({ done: t('已完成'), skipped: t('已跳过'), rest: t('休息日') })[status] || t('未标记');
}

export function sessionCard(plan, date, today, esc) {
  if (!plan || !weekDates(plan.start).includes(date)) return '';
  const row = plan.sessions.find(item => item.date === date);
  const status = row?.minutes ? plan.statuses?.[date] : 'rest';
  const canMark = row?.minutes && date <= today && weekDates(plan.start).at(-1) >= today;
  return `<section class="session-card">
    <div class="plan-line"><strong>${t('计划安排')}</strong>
      <span class="tag">${statusLabel(status)}</span></div>
    ${row ? `<h3>${esc(row.title)} · ${row.minutes} ${t('分钟')}</h3><p>${esc(row.details)}</p>` : ''}
    ${canMark ? `<p>${t('标记只更新计划。实际训练请另加记录。')}</p>` : ''}
    <div class="session-actions">
      ${canMark ? status ? `<button class="button secondary small" data-session="unmarked">${t('撤销标记')}</button>`
        : `<button class="button small" data-session="done">${t('标记完成')}</button>
          <button class="button secondary small" data-session="skipped">${t('跳过本次')}</button>` : ''}
      ${movableDates(plan, date, today).length ? `<button class="text-button" data-session="move">${t('改期')}</button>` : ''}
      <button class="text-button" data-page="plan">${t('查看计划')} →</button>
    </div>
  </section>`;
}
