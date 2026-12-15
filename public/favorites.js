import { exerciseKey } from './exercise.js';
import { t } from './i18n.js';

const star = `<svg class="icon favorite-star" aria-hidden="true" viewBox="0 0 24 24">
  <path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9Z"/>
</svg>`;

export function favoriteButton(entry, favorites, esc) {
  if (entry.kind !== 'training') return '';
  const id = favorites.get(exerciseKey(entry.data));
  const hint = id ? t('取消收藏') : t('收藏动作');
  return `<button type="button" class="star-toggle" data-action="favorite"
    data-entry="${esc(entry.id)}" data-favorite="${esc(id)}" aria-pressed="${Boolean(id)}"
    data-tip="${hint}" aria-label="${hint} · ${esc(entry.data.name)}">${star}</button>`;
}

function tile({ id, data }, esc, icon) {
  const summary = [t(data.type), data.part, data.weight != null ? data.weight + ' kg' : '',
    data.duration + ' ' + t('分钟')].filter(Boolean).join(' · ');
  return `<div class="favorite-tile">
    <button type="button" class="favorite-fill" data-action="use-favorite" data-id="${esc(id)}"
      aria-label="${t('使用收藏')} · ${esc(data.name)}">
      <span class="favorite-mark">${icon('dumbbell')}</span>
      <span><strong>${esc(data.name)}</strong><small>${esc(summary)}</small></span>
    </button>
    <button type="button" class="star-toggle" data-action="favorite" data-favorite="${esc(id)}"
      aria-label="${t('取消收藏')} · ${esc(data.name)}" data-tip="${t('取消收藏')}" aria-pressed="true">${star}</button>
  </div>`;
}

export function favoriteShelf(state, esc, icon) {
  const list = state.favorites;
  const hint = list.length ? t('选择动作，填入新记录。') : t('点运动记录旁的星标，下次直接套用。');
  return `<section class="card favorites">
    <div class="favorites-head">
      <div><h2>${t('常用动作')} <small>${list.length}</small></h2><p>${hint}</p></div>
      <button type="button" class="button small secondary" data-action="add" data-kind="training">
        ${icon('plus')}${t('记运动')}
      </button>
    </div>
    ${list.length ? `<div class="favorite-grid">${list.map(f => tile(f, esc, icon)).join('')}</div>` : ''}
  </section>`;
}

export function favoriteChoices(favorites, esc) {
  if (!favorites.length) return '';
  return `<div class="favorite-choices">
    <h3>${star}${t('常用动作')}</h3>
    <div>${favorites.map(({id, data}) => `
      <button type="button" data-action="use-favorite" data-id="${esc(id)}" aria-pressed="false">
        ${esc(data.name)}<small>${t(data.type)}</small>
      </button>`).join('')}</div>
  </div>`;
}

export function saveOption() {
  return `<label class="favorite-option">
    <input type="checkbox" name="saveFavorite">
    <span>${star}${t('同时收藏此动作')}</span>
    <small>${t('同类同名动作会更新模板，不影响历史。')}</small>
  </label>`;
}

export function fillTraining(form, favorite) {
  const {data, id} = favorite;
  for (const key of ['type', 'name', 'part', 'weight', 'duration', 'intensity']) {
    const input = form.elements.namedItem(key);
    input.value = data[key] ?? '';
    if (input.tagName === 'SELECT') input.dispatchEvent(new Event('change'));
  }
  form.elements.saveFavorite.checked = false;
  for (const choice of form.querySelectorAll('[data-action="use-favorite"]')) {
    choice.setAttribute('aria-pressed', String(choice.dataset.id === id));
  }
  form.querySelector('.field-grid').classList.add('filled');
}
