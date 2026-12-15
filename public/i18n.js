import { english } from './en.js';

const preference = 'xunlian.language';
export let language = 'zh';

export function setLanguage(value) {
  language = value === 'en' ? 'en' : 'zh';
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale();
  document.title = t('FormLoop · 循练｜让进步有迹可循');
  document.querySelector('meta[name="apple-mobile-web-app-title"]').content = t('FormLoop · 循练');
  document.querySelector('meta[name="description"]').content = language === 'en'
    ? 'FormLoop tracks workouts, nutrition and sleep. Explore your progress and get personalized AI coaching.'
    : 'FormLoop · 循练，记录运动、饮食与睡眠，回顾身体变化，获取个性化 AI 训练建议。';
  document.querySelector('link[rel="manifest"]').href = language === 'en' ? '/manifest.en.webmanifest' : '/manifest.webmanifest';
  document.querySelector('.skip-link').textContent = t('跳到主要内容');
  try {
    localStorage.setItem(preference, language);
  } catch {
    /* In-memory preference only. */
  }
}

export function initLanguage() {
  let saved;
  try {
    saved = localStorage.getItem(preference);
  } catch {
    /* Storage may be disabled. */
  }
  setLanguage(saved);
  document.querySelector('.loading-screen').textContent = t('FormLoop · 循练 · 正在准备你的空间…');
}

export function locale() {
  return language === 'en' ? 'en-US' : 'zh-CN';
}

// Translate only interface labels and known values. Keep the original API tokens on submit.
export function t(key) {
  if (language !== 'en' || typeof key !== 'string') return key;
  return Object.hasOwn(english, key) ? english[key] : key;
}

export function responseText(message) {
  if (language !== 'en') return message;
  const range = /^数值应在 (.+) 至 (.+) 之间。$/.exec(message);
  return range ? `Enter a value between ${range[1]} and ${range[2]}.` : t(message);
}

export function countLabel(count, unit = '条') {
  if (language === 'zh') return `${count} ${unit}`;
  const singular = { 条: 'entry', 次: 'session', 天: 'day' };
  return `${count} ${count === 1 ? singular[unit] : t(unit)}`;
}
