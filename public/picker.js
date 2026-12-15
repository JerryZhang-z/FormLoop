// Keep the native select as the sole form value. Older browsers keep their own picker.
let active, sequence = 0;

export function enhancePickers(container, icon) {
  if (!HTMLElement.prototype.showPopover) return;
  if (!active?.button.isConnected) active?.close();
  for (const select of container.querySelectorAll('label.field > select:not([hidden])')) {
    const label = select.parentElement;
    const id = 'choices-' + ++sequence;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'picker';
    button.setAttribute('role', 'combobox');
    button.setAttribute('aria-label', label.firstChild.textContent.trim());
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', id);
    button.innerHTML = '<span></span>' + icon('down');
    const menu = document.createElement('div');
    menu.className = 'choices';
    menu.id = id;
    menu.popover = 'manual';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', button.getAttribute('aria-label'));
    const rows = [...select.options].map((option, index) => {
      const row = document.createElement('div');
      row.id = id + '-' + index;
      row.setAttribute('role', 'option');
      row.textContent = option.label;
      row.insertAdjacentHTML('beforeend', icon('check'));
      row.addEventListener('click', () => choose(index));
      menu.append(row);
      return row;
    });
    let cursor, search = '', lastKey = 0;
    function sync() {
      button.firstChild.textContent = select.selectedOptions[0]?.label || '';
      rows.forEach((row, i) => row.setAttribute('aria-selected', String(i === select.selectedIndex)));
    }
    function point(i) {
      cursor = Math.max(0, Math.min(rows.length - 1, i));
      rows.forEach((row, n) => row.classList.toggle('pointed', n === cursor));
      button.setAttribute('aria-activedescendant', rows[cursor].id);
      rows[cursor].scrollIntoView({ block: 'nearest' });
    }
    function close() {
      if (active?.button !== button) return;
      active = null;
      if (menu.matches(':popover-open')) menu.hidePopover();
      button.setAttribute('aria-expanded', 'false');
      button.removeAttribute('aria-activedescendant');
    }
    function choose(index) {
      close();
      button.focus({ preventScroll: true });
      if (select.selectedIndex === index) return;
      select.selectedIndex = index;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    function open() {
      active?.close();
      active = { button, menu, close };
      button.setAttribute('aria-expanded', 'true');
      const box = button.getBoundingClientRect();
      menu.style.width = Math.min(innerWidth - 24, Math.max(168, box.width)) + 'px';
      menu.style.left = Math.max(12, Math.min(box.left, innerWidth - parseFloat(menu.style.width) - 12)) + 'px';
      menu.showPopover();
      const above = box.top - 18, below = innerHeight - box.bottom - 18;
      const up = below < Math.min(menu.scrollHeight, 300) && above > below;
      menu.style.maxHeight = Math.min(300, up ? above : below) + 'px';
      menu.style.top = (up ? box.top - menu.offsetHeight - 7 : box.bottom + 7) + 'px';
      menu.style.transformOrigin = up ? 'bottom' : 'top';
      point(select.selectedIndex);
    }
    button.addEventListener('click', () => active?.button === button ? close() : open());
    button.addEventListener('keydown', event => {
      const key = event.key;
      if (key === 'Tab') return close();
      if (['Enter', ' '].includes(key)) {
        event.preventDefault();
        if (active?.button === button) choose(cursor);
        else open();
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
        event.preventDefault();
        if (active?.button !== button) open();
        point(key === 'Home' ? 0 : key === 'End' ? rows.length - 1 : cursor + (key === 'ArrowUp' ? -1 : 1));
      } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (active?.button !== button) open();
        search = (event.timeStamp - lastKey > 650 ? '' : search) + key.toLowerCase();
        lastKey = event.timeStamp;
        const index = rows.findIndex(row => row.textContent.toLowerCase().startsWith(search));
        if (index >= 0) point(index);
      }
    });
    menu.addEventListener('mousedown', e => e.preventDefault());
    select.addEventListener('change', sync);
    select.hidden = true;
    button.id = id + '-trigger';
    label.htmlFor = button.id;
    select.before(button);
    label.after(menu);
    sync();
  }
}

document.addEventListener('pointerdown', e => {
  if (active && !active.button.contains(e.target) && !active.menu.contains(e.target)) active.close();
}, true);
document.addEventListener('keydown', e => {
  if (active && e.key === 'Escape') {
    e.preventDefault();
    active.close();
  }
}, true);
document.addEventListener('scroll', e => {
  if (active && e.target !== active.menu) active.close();
}, true);
window.addEventListener('resize', () => active?.close());
document.addEventListener('close', () => active?.close(), true);
