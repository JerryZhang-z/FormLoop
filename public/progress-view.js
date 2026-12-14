import { t, countLabel, locale, language } from './i18n.js';
import { trainingProgress } from './progress.js';

const number = value => value.toLocaleString(locale(), { maximumFractionDigits: 2 });
const unit = metric => metric === 'weight' ? 'kg' : t('分钟');
const metricTitle = metric => metric === 'weight' ? t('最高记录重量') : t('最长单次时长');

function trend(points, metric, esc) {
  const recent = points.slice(-12);
  if (recent.length < 2) return `<p class="pr-empty">${t('再记录一次同一动作，就能看到变化。')}</p>`;
  const values = recent.map(p => p.value);
  const min = Math.min(...values), max = Math.max(...values);
  const x = i => 51 + i * 412 / (recent.length - 1);
  const y = value => max === min ? 82 : 144 - (value - min) * 124 / (max - min);
  const line = recent.map(({ value }, i) => `${x(i)},${y(value)}`).join(' ');
  const ticks = min === max ? [min] : [max, (min + max) / 2, min];
  return `<div class="chart-wrap pr-chart">
    <svg class="chart-svg" viewBox="0 0 482 166" role="group" aria-label="${t('近期训练变化')}">
      <defs><linearGradient id="pr-fill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".19"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs>
      ${ticks.map(value => `<path d="M51 ${y(value)}H463" stroke="var(--line)" stroke-dasharray="4 4"/>
        <text x="42" y="${y(value) + 4}" text-anchor="end">${number(value)}</text>`).join('')}
      <polygon points="51,163 ${line} 463,163" fill="url(#pr-fill)"/>
      <polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/>
      ${recent.map(({ entry, improvement, value }, i) => {
        const label = [entry.date, entry.data.time, number(value) + ' ' + unit(metric), improvement && 'PR'].filter(Boolean).join(' · ');
        return `<circle class="chart-dot${improvement ? ' pr-high' : ''}" cx="${x(i)}" cy="${y(value)}" r="${improvement ? 5 : 4}"
          fill="${improvement ? 'var(--pr-gold)' : 'var(--bg)'}" stroke="currentColor" stroke-width="2"
          tabindex="0" role="img" aria-label="${esc(label)}"/>`;
      }).join('')}
    </svg>
    <div class="pr-axis"><span>${recent[0].entry.date}</span><span>${t('按训练顺序')} · ${countLabel(recent.length, '次')}</span><span>${recent.at(-1).entry.date}</span></div>
  </div>`;
}

function exercisePanel(item, metric, icon, esc) {
  const { points, best, change, latest } = item[metric];
  const label = unit(metric);
  const delta = change == null ? '—' : (change > 0 ? '+' : '') + number(change);
  const metricButton = key => `<button data-pr-metric="${key}" aria-pressed="${key === metric}"
      ${!item[key].best ? 'disabled' : ''}>${key === 'weight' ? t('重量') : t('时长')}</button>`;
  return `<article class="card pr-main">
    <div class="pr-head"><h2>${esc(item.last.data.name)}</h2>
      <div class="pr-toggle">${metricButton('weight')}${metricButton('duration')}</div>
    </div>
    <div class="pr-measures">
      <div><span>${icon('trophy')}${metricTitle(metric)}</span><b>${number(best.value)}</b> ${label}</div>
      <div><span>${t('最近一次有效值')}</span><b>${number(latest.value)}</b> ${label}</div>
      <div><span>${t('最近与首次之差')}</span><b>${delta}</b> ${change == null ? '' : label}</div>
    </div>
    ${trend(points, metric, esc)}
    <div class="pr-caption">${t('金色圆点表示刷新纪录。图中最多展示最近 12 次有效记录。')}</div>
    <div class="pr-head pr-log-title"><h3>${t('训练明细')}</h3><small>${t('点击日期查看当天记录')}</small></div>
    <div class="pr-log">${[...points].reverse().map(({entry, value, improvement}, i) =>
      `<button data-page="calendar" data-pr-date="${entry.date}">
        <time>${entry.date} ${esc(entry.data.time)}</time>
        <span>${i === points.length - 1 ? t('首次') : improvement ? `<em>PR +${number(improvement)}</em>` : ''}</span>
        <strong>${number(value)} ${label}</strong>${icon('chevron')}
      </button>`).join('')}
    </div>
  </article>`;
}

export function progressView(state, { today, esc, icon }) {
  const { exercises, days, recent, monthMinutes } = trainingProgress(state.entries, today);
  const target = state.goal.weeklyTraining;
  const active = exercises.find(item => item.key === state.progressKey) || exercises[0];
  const metric = active?.weight.best && state.progressMetric !== 'duration' ? 'weight' : 'duration';
  const stats = [
    [t('近 7 天训练'), recent, (target ? '/ ' + target : '') + (language === 'zh' ? ' 次' : ''), 'target'],
    [t('本月运动时长'), monthMinutes, t('分钟'), 'clock'],
    [t('累计训练天数'), days, language === 'zh' ? t('天') : '', 'calendar']
  ];
  return `<section class="progress-page">
    <div class="pr-stats">${stats.map(([title, value, suffix, symbol]) =>
      `<article class="card"><span>${icon(symbol)} ${title}</span><b>${number(value)}</b> ${suffix}</article>`).join('')}
    </div>
    ${active ? `<div class="pr-layout">
      <article class="card pr-list">
        <div class="pr-head"><h2>${t('我的动作')}</h2><small>${t('历史最佳')}</small></div>
        <div class="pr-choices">${exercises.map(item => {
          const key = item.weight.best ? 'weight' : 'duration';
          const best = item[key].best;
          return `<button data-pr-key="${esc(item.key)}" aria-pressed="${active === item}">
            <span><strong>${esc(item.last.data.name)}</strong>
            <small>${esc(t(item.last.data.type))} · ${best.entry.date}</small></span>
            <b>${number(best.value)} ${unit(key)}</b></button>`;
        }).join('')}</div>
      </article>
      ${exercisePanel(active, metric, icon, esc)}
    </div>
    <p class="pr-note">${t('同类型、同名动作单独比较。首次为基准，超过上一最佳才算 PR。重量只反映记录的负重，时长不代表速度或训练质量。')}</p>`
    : `<article class="card pr-empty">${icon('trophy')}<h2>${t('从第一条运动记录开始')}</h2>
      <p>${t('记录运动时长，力量训练还可以填重量。')}</p></article>`}
  </section>`;
}
