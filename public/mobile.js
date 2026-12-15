import { t } from './i18n.js';

let installPrompt;
const standalone = matchMedia('(display-mode: standalone)');
const installed = () => standalone.matches || navigator.standalone === true;

function updateInstall() {
  const button = document.querySelector('[data-action="install"]');
  if (button) button.textContent = installPrompt ? t('安装 FormLoop · 循练') : t('查看安装方法');
  const panel = document.querySelector('.install-panel');
  if (panel) panel.hidden = installed();
}

export function initMobile() {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      console.warn('Offline screen unavailable');
    });
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    updateInstall();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    document.querySelector('.install-panel')?.remove();
  });
  standalone.addEventListener('change', updateInstall);
  const network = () => document.documentElement.toggleAttribute('data-offline', !navigator.onLine);
  window.addEventListener('online', network);
  window.addEventListener('offline', network);
  network();
}

export function installPanel() {
  if (installed()) return '';
  return `<section class="card install-panel">
    <img src="/icon-180.png" alt="" width="42" height="42">
    <div><h2>${t('添加到主屏幕')}</h2>
      <p>${t('从桌面独立打开 FormLoop · 循练。可在个人设置中开启离线记录。')}</p></div>
    <button class="button ghost small" data-action="install">${installPrompt ? t('安装 FormLoop · 循练') : t('查看安装方法')}</button>
  </section>`;
}

export async function installApp(openModal) {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    updateInstall();
    await prompt.prompt();
    return;
  }
  openModal(t('添加到主屏幕'), `<div class="install-help">
    <h3>iPhone / iPad</h3><p>${t('在 Safari 中打开 FormLoop · 循练，轻点分享，选择“添加到主屏幕”。如果出现“作为网页 App 打开”，请将它开启。')}</p>
    <h3>Android / Chrome / Edge</h3><p>${t('打开浏览器菜单，选择“安装应用”或“添加到主屏幕”。可用选项由浏览器决定。')}</p>
    <p class="notice">${t('请在要安装的设备上打开 HTTPS 网址。本机预览地址仅供当前电脑使用。')}</p>
  </div>`);
}

export function mobileNav(page, icon) {
  const items = [
    ['overview', 'home', t('概览')],
    ['calendar', 'calendar', t('日历')],
    ['', 'plus', t('记一笔')],
    ['progress', 'trophy', t('进步')],
    ['ai', 'spark', 'AI']
  ];
  return `<nav class="mobile-dock" aria-label="${t('快捷导航')}">
    ${items.map(([key, symbol, label]) => `<button ${key ? `data-page="${key}"` : 'data-action="add"'}
      ${key === page ? 'aria-current="page"' : ''}><span>${icon(symbol)}</span>${label}</button>`).join('')}
  </nav>`;
}
