// A tiny, static normal map. Only the bevel samples a displaced backdrop.
// Text and controls are painted above it and never pass through this filter.
export function enableLens() {
  if (!window.chrome || !CSS.supports('backdrop-filter', 'url("#rim") blur(1px)') ||
      !window.SVGFEDisplacementMapElement || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const map = ctx.createImageData(canvas.width, canvas.height);
  function normal(p, size) {
    const edge = Math.min(p, size - 1 - p);
    return 128 + (p < size / 2 ? 1 : -1) * Math.max(0, 1 - edge / 7) ** 2 * 124;
  }
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      map.data.set([normal(x, canvas.width), normal(y, canvas.height), 128, 255], 4 * (y * canvas.width + x));
    }
  }
  ctx.putImageData(map, 0, 0);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.innerHTML = `<defs><filter id="rim" color-interpolation-filters="sRGB" x="0%" y="0%" width="100%" height="100%">
    <feImage href="${canvas.toDataURL()}" preserveAspectRatio="none" result="edge"/>
    <feDisplacementMap in="SourceGraphic" in2="edge" scale="7" xChannelSelector="R" yChannelSelector="G"/>
  </filter></defs>`;
  document.body.append(svg);
  document.documentElement.classList.add('edge-lens');
}
