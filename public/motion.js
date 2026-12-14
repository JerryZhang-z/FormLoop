// Advance only while a surface is moving. Preserve velocity on a change of destination.
export function advance(axis, target, seconds) {
  let dt = Math.min(seconds, 0.064);
  while (dt > 0) {
    const step = Math.min(dt, 1 / 180);
    axis.speed += (390 * (target - axis.value) - 30 * axis.speed) * step;
    axis.value += axis.speed * step;
    dt -= step;
  }
  if (Math.abs(axis.speed) > 0.6 || Math.abs(axis.value - target) > 0.05) return false;
  axis.value = target;
  axis.speed = 0;
  return true;
}

export const still = () => document.documentElement.dataset.motion === 'reduced' ||
  matchMedia('(prefers-reduced-motion: reduce)').matches;

export function spring(initial, paint) {
  const axes = initial.map(value => ({ value, speed: 0 }));
  let goal, last, frame;
  function draw(now) {
    frame = 0;
    const snap = still() || document.hidden;
    let settled = true;
    const values = axes.map((axis, i) => {
      if (snap) Object.assign(axis, { value: goal[i], speed: 0 });
      else if (!advance(axis, goal[i], (now - last) / 1000)) settled = false;
      return axis.value;
    });
    last = now;
    paint(values, settled);
    if (!settled) frame = requestAnimationFrame(draw);
  }
  return target => {
    goal = target;
    if (frame) return;
    last = performance.now();
    draw(last);
  };
}

export function modalMotion(dialog) {
  let animation;
  function enter() {
    animation?.cancel();
    delete dialog.dataset.closing;
    if (dialog.open) return;
    dialog.showModal();
    if (!still() && dialog.animate) {
      animation = dialog.animate([
        { opacity: 0, transform: 'translateY(9px) scale(.966)' },
        { opacity: 1, transform: 'translateY(-1px) scale(1.004)', offset: .72 },
        { opacity: 1, transform: 'none' }
      ], { duration: 290, easing: 'cubic-bezier(.22,.76,.32,1)' });
    }
  }
  function exit() {
    if (!dialog.open || dialog.dataset.closing) return;
    if (still() || !dialog.animate) return dialog.close();
    dialog.dataset.closing = 'true';
    const { opacity, transform } = getComputedStyle(dialog);
    animation?.cancel();
    animation = dialog.animate([{ opacity, transform }, { opacity: 0, transform: 'translateY(5px) scale(.975)' }],
      { duration: 145, easing: 'ease-in' });
    animation.onfinish = () => {
      delete dialog.dataset.closing;
      dialog.close();
    };
  }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    exit();
  });
  return { enter, exit };
}
