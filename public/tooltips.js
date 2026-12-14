// Measure in viewport coordinates so sticky controls and modal buttons share the same layout.
export function tooltipPlacement(rect, size, viewport, preferBelow = false) {
  const gutter = 8, gap = 10;
  const center = rect.left + rect.width / 2;
  const left = Math.max(gutter, Math.min(center - size.width / 2, viewport.width - size.width - gutter));
  const above = rect.top - size.height - gap;
  const below = rect.bottom + gap;
  const useBelow = (preferBelow || above < gutter) && below + size.height <= viewport.height - gutter;
  return {
    left,
    top: useBelow ? below : above,
    side: useBelow ? 'below' : 'above',
    arrow: Math.max(9, Math.min(size.width - 9, center - left))
  };
}

// Prefer the accessible name of an icon. Text controls and headings need no duplicate label.
export function enableTooltips() {
  const tip = document.createElement('div');
  tip.id = 'control-hint';
  tip.role = 'tooltip';
  tip.className = 'control-hint';
  if (tip.showPopover) tip.popover = 'manual';
  let anchor, hovered, focused, timer;
  const observer = new MutationObserver(() => {
    if (!anchor?.isConnected || !tip.isConnected || anchor.disabled) return hide();
    const text = label(anchor);
    if (text && text !== tip.textContent) {
      tip.textContent = text;
      position();
    }
  });

  function label(button) {
    return button.dataset.tip || button.getAttribute('aria-label');
  }

  function target(node) {
    const button = node.closest?.('button:enabled');
    if (!button || !label(button)) return null;
    if (button.matches('[data-tip],.header-avatar,.language-toggle')) return button;
    return !button.textContent.trim() && button.querySelector('svg') ? button : null;
  }

  function hide() {
    clearTimeout(timer);
    observer.disconnect();
    if (!anchor) return;
    const ids = (anchor.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== tip.id);
    if (ids.length) anchor.setAttribute('aria-describedby', ids.join(' '));
    else anchor.removeAttribute('aria-describedby');
    tip.remove();
    anchor = null;
  }

  function position() {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    if (!rect.width || rect.bottom < 0 || rect.top > innerHeight) return hide();
    const placement = tooltipPlacement(rect, tip.getBoundingClientRect(),
      { width: document.documentElement.clientWidth, height: innerHeight }, !!anchor.closest('.topbar'));
    tip.dataset.side = placement.side;
    tip.style.left = placement.left + 'px';
    tip.style.top = placement.top + 'px';
    tip.style.setProperty('--arrow', placement.arrow + 'px');
  }

  function show(button) {
    clearTimeout(timer);
    if (!button?.isConnected || button.disabled) return hide();
    if (anchor === button) return;
    hide();
    anchor = button;
    tip.textContent = label(button);
    (button.closest('dialog') || document.body).append(tip);
    tip.showPopover?.();
    const ids = button.getAttribute('aria-describedby') || '';
    button.setAttribute('aria-describedby', (ids + ' ' + tip.id).trim());
    position();
    observer.observe(document.body, { childList: true, subtree: true });
    observer.observe(button, { attributes: true, attributeFilter: ['aria-label', 'data-tip', 'disabled'] });
  }

  function leave() {
    clearTimeout(timer);
    timer = setTimeout(() => show(hovered || focused), 120);
  }
  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    if (event.target === tip) return clearTimeout(timer);
    hovered = target(event.target);
    if (hovered) show(hovered);
  });
  document.addEventListener('pointerout', event => {
    if (event.pointerType === 'touch' || !anchor) return;
    if (anchor.contains(event.relatedTarget) || event.relatedTarget === tip) return;
    if (anchor.contains(event.target) || event.target === tip) {
      hovered = null;
      leave();
    }
  });
  document.addEventListener('focusin', event => {
    const button = target(event.target);
    focused = button?.matches(':focus-visible') ? button : null;
    if (focused) show(focused);
  });
  document.addEventListener('focusout', event => {
    if (event.target === focused) {
      focused = null;
      if (!hovered) hide();
    }
  });
  function dismiss() {
    hovered = focused = null;
    hide();
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && anchor) {
      event.preventDefault();
      dismiss();
    }
  }, true);
  document.addEventListener('pointerdown', dismiss, true);
  document.addEventListener('close', dismiss, true);
  window.addEventListener('blur', dismiss);
  window.addEventListener('resize', position);
  document.addEventListener('scroll', position, true);
}
