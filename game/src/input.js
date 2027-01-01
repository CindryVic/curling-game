// Criterion 3: keyboard + mouse feel — aim, wheel weight, hold-to-sweep.
export function attachKeyboardAndMouse(canvas, handlers) {
  const toCanvas = (ev) => {
    const r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * (canvas.width / r.width),
             y: (ev.clientY - r.top) * (canvas.height / r.height) };
  };
  canvas.addEventListener('mousemove', (ev) => handlers.onMove(toCanvas(ev)));
  canvas.addEventListener('mousedown', (ev) => handlers.onDown(toCanvas(ev)));
  window.addEventListener('mouseup', () => handlers.onUp());
  canvas.addEventListener('wheel', (ev) => { ev.preventDefault(); handlers.onWheel(Math.sign(ev.deltaY)); }, { passive: false });
  window.addEventListener('keydown', (ev) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) ev.preventDefault();
    if (!ev.repeat) handlers.onKey(ev.code, true);
  });
  window.addEventListener('keyup', (ev) => handlers.onKey(ev.code, false));
}
export function pointInRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}
