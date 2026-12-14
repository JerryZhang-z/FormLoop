import { t } from './i18n.js';

const root = document.documentElement;
const modes = ['system', 'light', 'dark'];

export function themeButton(icon) {
  return `<button type="button" class="icon-button theme-button" data-action="theme">
    ${icon('moon')}${icon('sun')}
  </button>`;
}

export function appearancePanel(icon) {
  const choices = [t('跟随系统'), t('浅色'), t('深色')];
  return `<section class="card appearance-panel">
    <div><h2>${t('外观')}</h2><p>${t('此浏览器会记住你的选择。')}</p></div>
    <div class="theme-picker" role="group" aria-label="${t('外观')}">
      ${modes.map((mode, index) => `
        <button type="button" data-mode-choice="${mode}" aria-pressed="${mode === root.dataset.mode}">
          ${icon(['monitor', 'sun', 'moon'][index])}${choices[index]}
        </button>`).join('')}
    </div>
    <label class="motion-control"><input type="checkbox" id="reduce-motion"
      ${root.dataset.motion === 'reduced' ? 'checked' : ''}>${t('减少动态效果')}</label>
  </section>`;
}

export function syncAppearance() {
  const dark = root.dataset.theme === 'dark';
  const button = document.querySelector('.theme-button');
  if (button) {
    button.title = dark ? t('切换至浅色模式') : t('切换至深色模式');
    button.setAttribute('aria-label', button.title);
  }
  for (const button of document.querySelectorAll('[data-mode-choice]')) {
    button.setAttribute('aria-pressed', String(root.dataset.mode === button.dataset.modeChoice));
  }
  const toggle = document.querySelector('#reduce-motion');
  if (toggle) toggle.checked = root.dataset.motion === 'reduced';
}

export function setAppearance(key, value) {
  root.dataset[key] = value;
  try { localStorage.setItem('xunlian.' + key, value); } catch { /* Keep this tab usable. */ }
  window.dispatchEvent(new Event('xunlian:theme'));
  syncAppearance();
}

new MutationObserver(syncAppearance).observe(root, {
  attributes: true, attributeFilter: ['data-theme', 'data-mode', 'data-motion']
});
