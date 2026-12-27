// Only a deliberate, single-finger horizontal stroke can change the question.
export function swipeStep(dx, dy, elapsed, width) {
  if (elapsed > 650 || Math.abs(dx) < Math.max(64, Math.min(110, width * .2))) return 0;
  if (Math.abs(dy) > Math.abs(dx) * .4) return 0;
  return dx < 0 ? 1 : -1;
}

export function bindSwipe(panel, position, navigate) {
  let start;
  panel.addEventListener('touchstart', event => {
    start = null;
    const current = position();
    if (current == null || event.touches.length !== 1 ||
        event.target.closest('a, input, textarea, select, label, [contenteditable], .matching, pre, math, .question-tools, nav')) return;
    const {clientX:x, clientY:y} = event.touches[0];
    if (x < 26 || x > innerWidth - 26) return;
    start = { x, y, time:event.timeStamp, current };
  }, { passive:true });
  panel.addEventListener('touchmove', event => {
    if (!start) return;
    const finger = event.touches[0];
    const dy = Math.abs(finger.clientY - start.y);
    const dx = Math.abs(finger.clientX - start.x);
    if (event.touches.length !== 1 || (dy > 12 && dy > dx)) start = null;
    else if (dx > 15 && dx > dy * 2 && event.cancelable) event.preventDefault();
  }, { passive:false });
  panel.addEventListener('touchcancel', () => { start = null; });
  panel.addEventListener('touchend', event => {
    const origin = start;
    start = null;
    if (!origin || event.touches.length) return;
    const finger = event.changedTouches[0];
    const dx = finger.clientX - origin.x;
    const dy = finger.clientY - origin.y;
    if (Math.abs(dx) < 16) return;
    if (event.cancelable) event.preventDefault(); // Do not synthesize a click on the old or new answer.
    const step = swipeStep(dx, dy, event.timeStamp - origin.time, panel.clientWidth);
    if (step && position() === origin.current && !window.getSelection()?.toString()) navigate(step);
  }, { passive:false });
}
