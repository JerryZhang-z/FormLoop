import { language, t } from './i18n.js';
import { loggedDays } from './week.js';

export function weeklyEntry(snapshot, icon) {
  return `<section class="card weekly-entry">
    <div class="weekly-info">
      <span class="ai-avatar">${icon('spark')}</span>
      <div>
        <h2>${t('近 7 天报告')}</h2>
        <p>${snapshot.days[0].date} – ${snapshot.days[6].date} · ${t('有记录的天数')} ${loggedDays(snapshot)}/7</p>
      </div>
    </div>
    <button class="button secondary small" data-action="weekly-preview">${t('预览周报数据')} ${icon('arrow')}</button>
  </section>`;
}

export function weeklyPreview(snapshot, state, esc) {
  const count = loggedDays(snapshot);
  const provider =
    state.config.aiProviderName && state.config.aiProviderName !== '尚未填写'
      ? t(state.config.aiProviderName)
      : t('AI 服务');
  const reason = state.demo
    ? t('示例仅供预览，登录后可用自己的记录生成报告。')
    : !count
      ? t('近 7 天还没有记录，请先添加一条。')
      : !state.config.aiConfigured
        ? t('AI 暂未启用，仍可记录和查看趋势。')
        : state.busy
          ? t('请等待本次回答完成。')
          : !state.usage.remaining
            ? t('本月额度已用完，下月重置。')
            : '';
  const labels = [t('日期'), t('运动'), t('饮食'), t('睡眠'), t('体重'), t('疲劳')];
  const units = ['', t('分钟'), language === 'en' ? 'logs' : '条', 'h', 'kg', '1–5'];
  return `<div class="week-preview">
    <p class="week-range">${snapshot.days[0].date} – ${snapshot.days[6].date} · ${t('当前目标')} · ${esc(t(snapshot.focus) || t('未设置'))}</p>
    <table aria-label="${t('近 7 天报告')}">
      <thead><tr>${labels.map((label, i) => `<th scope="col">${label}<small>${units[i]}</small></th>`).join('')}</tr></thead>
      <tbody>${snapshot.days
        .map(
          (day) => `<tr>
        <th scope="row">${day.date.slice(5).replace('-', '/')}</th>
        ${[day.exerciseMinutes, day.mealEntries, day.sleepHours, day.weightKg, day.fatigue]
          .map((value) => (value == null ? '<td class="no-log">—</td>' : `<td>${esc(value)}</td>`))
          .join('')}
      </tr>`
        )
        .join('')}</tbody>
    </table>
    <p>${t('空白用短横线表示。运动和睡眠按日累计，饮食仅统计记录条数。体重与疲劳取当天最后一次填写。')}</p>
    <p>${t('周报仅发送上方汇总和目标方向，不发送原始记录、备注或对话历史。报告保存在当前 AI 对话中。')}</p>
    ${
      reason
        ? `<div class="notice">${reason}</div>`
        : `
      <form id="weekly-form">
        <label class="report-consent"><input name="aiConsent" type="checkbox" required>
          <span>${t('我同意将以上数据发送至')} ${esc(provider)}${t('，仅生成本次周报。成功使用 1 次 AI 额度，失败不扣次。')}</span>
        </label>
        <div class="form-footer">
          <button type="button" class="button secondary" data-action="close-modal">${t('取消')}</button>
          <button type="submit" class="button">${t('生成周报')} · ${language === 'en' ? '1 credit' : '1 次'}</button>
        </div>
      </form>`
    }
  </div>`;
}
