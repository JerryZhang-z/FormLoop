import { t } from './i18n.js';

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

// Accept a small text-only Markdown subset. Never parse provider HTML, images or arbitrary URLs.
function inline(text) {
  const pattern = /\*\*([^*\n]{1,500})\*\*|(?:\[([^\]\n]{1,120})\]\()?(https:\/\/[^\s<>"'()，。；、）]+)\)?/g;
  let html = '', from = 0;
  for (const match of text.matchAll(pattern)) {
    const [all, bold, label, url] = match;
    html += escape(text.slice(from, match.index));
    from = match.index + all.length;
    if (bold) html += '<strong>' + escape(bold) + '</strong>';
    else {
      try {
        const link = new URL(url);
        if (link.username || link.password || !['ods.od.nih.gov', 'www.nice.org.uk', 'www.cdc.gov', 'www.acefitness.org', 'www.nhs.uk'].includes(link.host)) throw Error();
        html += '<a target="_blank" rel="noopener noreferrer" href="' + escape(link.href) + '">' + escape(label || link.host) + '</a>';
      } catch { html += escape(all); }
    }
  }
  return html + escape(text.slice(from));
}

export function formatAnswer(value) {
  let html = '', list = '';
  function close() {
    if (list) html += '</' + list + '>';
    list = '';
  }
  for (const raw of value.split(/\r?\n/)) {
    const line = raw.trim();
    const bullet = line.match(/^([-*•]|\d{1,3}[.)、])\s+(.+)$/);
    const tag = bullet && (/^\d/.test(bullet[1]) ? 'ol' : 'ul');
    if (list && tag !== list) close();
    if (!line) continue;
    if (tag) {
      if (!list) html += '<' + tag + '>';
      list = tag;
      html += '<li>' + inline(bullet[2]) + '</li>';
    } else if (/^#{1,4}\s/.test(line)) html += '<h3>' + inline(line.replace(/^#+\s+/, '')) + '</h3>';
    else html += '<p>' + inline(line) + '</p>';
  }
  close();
  return html;
}

export async function readAnswer(response, onText) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '', text = '';
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        const event = JSON.parse(line);
        if (event.error) throw Error(t(event.error));
        if (event.result) return event.result;
        if (event.delta) onText(text += event.delta);
      }
    }
  } finally { reader.releaseLock(); }
  throw Error(t('回答传输中断，请先核对对话记录。'));
}
