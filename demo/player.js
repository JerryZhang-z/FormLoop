const player = document.querySelector('video');
const error = document.querySelector('[role="alert"]');
const download = document.querySelector('#download');
const captions = document.querySelector('#captions');
const release = new URL('.', download.href);
const choices = document.querySelectorAll('nav a');

function selectVideo() {
  const chinese = new URLSearchParams(location.search).get('lang') === 'zh-CN';
  const lang = chinese ? 'zh-CN' : 'en';
  const base = 'FormLoop-' + lang;
  const time = player.currentTime;
  const resume = !player.paused;
  document.documentElement.lang = lang;
  document.title = chinese ? 'FormLoop · 循练演示短片' : 'FormLoop · Product demo';
  document.querySelector('nav').ariaLabel = chinese ? '语言' : 'Language';
  for (const link of choices) {
    if (link.lang === lang) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.querySelector('footer span').textContent = chinese
    ? '01:15 · 虚构账户与模拟 AI 回答'
    : '01:15 · Fictional account and simulated AI responses';
  download.href = new URL(base + '.mp4', release);
  download.textContent = chinese ? '下载 MP4' : 'Download MP4';
  captions.href = new URL(base + '.srt', release);
  captions.textContent = chinese ? '下载中文字幕' : 'English captions';
  error.hidden = true;
  error.textContent = chinese ? '视频加载失败，请使用下方的 MP4 下载链接。'
    : 'Could not load the video. Use the MP4 download below.';
  player.ariaLabel = document.title;
  player.poster = 'demo-' + lang + '.png';
  player.src = base + '.mp4';
  if (time > 0) player.currentTime = time;
  if (resume) player.play().catch(() => { /* Browser may require a new play gesture. */ });
}

player.addEventListener('error', () => { error.hidden = false; });
for (const link of choices) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.lang === document.documentElement.lang) return;
    history.pushState(null, '', link.href);
    selectVideo();
  });
}
window.addEventListener('popstate', selectVideo);
selectVideo();
