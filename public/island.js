import { t } from './i18n.js';
import { spring, still } from './motion.js';

// One visible item. Transient confirmations can interrupt a task without losing it.
// A late response only completes its own task, never a replacement or a new session.
export function activities(change) {
  const pending = new Map();
  let current, session = 0;
  function update(key, item) {
    pending.delete(key);
    if (item?.kind === 'loading' || item?.kind === 'error') pending.set(key, item);
    current = item ?? [...pending.values()].at(-1);
    change(current);
  }
  return {
    show(item, key = Symbol()) { update(key, item); },
    start(item) {
      const key = Symbol(), owner = session;
      let completed = false;
      update(key, { ...item, kind: 'loading' });
      return result => {
        if (owner !== session || completed) return;
        completed = true;
        update(key, result);
      };
    },
    dismiss() {
      for (const [key, item] of pending) if (item === current) pending.delete(key);
      update(null);
    },
    clear() { session++; pending.clear(); update(null); }
  };
}

export function createIsland(root, icon, dialog) {
  const panel = root.querySelector('.island-panel');
  const toggle = panel.querySelector('.island-toggle');
  const mark = toggle.querySelector('.island-mark');
  const title = toggle.querySelector('strong');
  const body = panel.querySelector('.island-body');
  const detail = body.querySelector('p');
  const action = body.querySelector('.island-action');
  const dismiss = body.querySelector('.island-dismiss');
  const announce = document.querySelector('#announcement');
  let item, expanded, hovered, timer, deadline, remaining, transition;
  const closed = [65, 20, 10, 0];
  const resize = spring(closed, ([width, height, radius, opacity], settled) => {
    root.style.width = width + 'px';
    root.style.height = height + 'px';
    root.style.borderRadius = radius + 'px';
    root.style.opacity = Math.max(0, Math.min(1, opacity));
    if (settled && !item) root.hidden = true;
  });

  function layout() {
    if (!item || dialog.open) return;
    root.hidden = false;
    const available = document.documentElement.clientWidth - 24;
    panel.style.width = expanded ? Math.min(354, available) + 'px' : 'max-content';
    toggle.setAttribute('aria-expanded', String(expanded));
    body.hidden = !expanded;
    const width = Math.min(panel.offsetWidth, available);
    panel.style.width = width + 'px';
    resize([width, panel.offsetHeight, expanded ? 25 : 23, 1]);
  }

  function schedule() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
      remaining = Math.max(0, deadline - performance.now());
    }
    if (!item || document.hidden || dialog.open || hovered || root.contains(document.activeElement) ||
        item.kind === 'error' || item.kind === 'loading') return;
    deadline = performance.now() + remaining;
    timer = setTimeout(() => queue.dismiss(), remaining);
  }

  function refresh() {
    if (!item) return;
    const kind = item.kind;
    const label = t(item.title);
    root.dataset.kind = kind;
    mark.innerHTML = icon(item.icon || ({ loading: 'clock', error: 'info', warning: 'info', info: 'bell' }[kind] || 'check'));
    title.textContent = label;
    detail.textContent = typeof item.detail === 'function' ? item.detail() : t(item.detail || '');
    detail.hidden = !item.detail;
    action.hidden = !item.page;
    action.textContent = t(item.link || '查看详情');
    dismiss.textContent = kind === 'loading' ? t('隐藏通知') : t('关闭通知');
    announce.textContent = [label, kind === 'error' && detail.textContent].filter(Boolean).join(' ');
    layout();
  }

  const queue = activities(next => {
    clearTimeout(timer);
    timer = null;
    item = next;
    root.inert = !next;
    transition?.cancel();
    if (!item) {
      hovered = false;
      announce.textContent = '';
      return resize(closed);
    }
    expanded = item.kind === 'error' || !!item.expanded;
    if (body.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    remaining = expanded ? 6800 : 4200;
    refresh();
    if (!still() && panel.animate && !dialog.open) {
      transition = panel.animate([{ opacity: .35, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }],
        { duration: 185, easing: 'ease-out' });
    }
    schedule();
  });

  toggle.addEventListener('click', () => {
    expanded = !expanded;
    layout();
    clearTimeout(timer);
    timer = null;
    remaining = 5500;
    schedule();
  });
  dismiss.addEventListener('click', queue.dismiss);
  action.addEventListener('click', () => {
    const page = item.page;
    item.onOpen?.();
    queue.dismiss();
    document.querySelector('.sidebar [data-page="' + page + '"]')?.click();
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      queue.dismiss();
    }
  });
  root.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') { hovered = true; schedule(); }
  });
  root.addEventListener('pointerleave', () => { hovered = false; schedule(); });
  root.addEventListener('focusin', schedule);
  root.addEventListener('focusout', () => queueMicrotask(schedule));
  document.addEventListener('visibilitychange', schedule);
  new MutationObserver(() => {
    if (dialog.open) {
      hovered = false;
      root.hidden = true;
    } else layout();
    schedule();
  }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  window.addEventListener('resize', layout);
  window.addEventListener('offline', () => queue.show({
    kind: 'warning', title: '网络已断开', detail: '离线时仅支持已开启离线记录的设备新增记录。'
  }));
  window.addEventListener('online', () => queue.show({ kind: 'success', title: '网络已恢复' }));
  return { ...queue, refresh };
}
