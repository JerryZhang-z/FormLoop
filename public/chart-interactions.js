// Work in screen coordinates so small screens have a larger hit area than the SVG dots.
export function enableChartDetails(root) {
  let active = null;

  function reset() {
    if (!active) return;
    active.dot.classList.remove('inspecting');
    active.label.remove();
    active = null;
  }

  function show(dot) {
    if (dot === active?.dot) return;
    reset();
    const box = dot.closest('.chart-wrap');
    const bounds = box.getBoundingClientRect();
    const point = dot.getBoundingClientRect();
    const label = document.createElement('span');
    label.className = 'chart-readout';
    label.textContent = dot.getAttribute('aria-label');
    label.setAttribute('aria-hidden', 'true');
    box.append(label);
    const x = point.left + point.width / 2 - bounds.left;
    const left = Math.max(0, Math.min(bounds.width - label.offsetWidth, x - label.offsetWidth / 2));
    label.style.left = left + 'px';
    label.style.top = (point.top - bounds.top - label.offsetHeight - 7) + 'px';
    dot.classList.add('inspecting');
    active = {dot, label};
  }

  function inspect(event) {
    const svg = event.target.closest('.chart-svg');
    if (!svg) return reset();
    if (event.target.matches('.chart-dot')) return show(event.target);
    const bounds = svg.getBoundingClientRect();
    const scale = bounds.width / svg.viewBox.baseVal.width;
    const x = event.clientX - bounds.left;
    let nearest, distance = 19;
    for (const dot of svg.querySelectorAll('.chart-dot')) {
      const dx = Math.abs(x - dot.cx.baseVal.value * scale);
      if (dx < distance) {
        nearest = dot;
        distance = dx;
      }
    }
    if (nearest) show(nearest);
    else reset();
  }

  root.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') inspect(event);
  });
  root.addEventListener('pointerdown', inspect);
  root.addEventListener('pointerleave', reset);
  root.addEventListener('focusin', event => {
    if (event.target.matches('.chart-dot')) show(event.target);
  });
  root.addEventListener('focusout', reset);
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') reset();
  });
}
