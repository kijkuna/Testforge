// Internal sorting uses pointer capture. Native drag events remain available for files.
let active = false;

// Prevent the browser from starting a selection outside the captured element.
let captures = 0;
export function guardDrag(start, signal) {
  if (start.cancelable) start.preventDefault();
  document.documentElement.classList.add('drag-active');
  captures++;
  signal.addEventListener('abort', () => {
    if (--captures === 0) document.documentElement.classList.remove('drag-active');
  }, { once: true });
}

export function bindReorder(item, { vertical = false, commit = () => {} } = {}) {
  item.classList.add('reorderable');
  item.addEventListener('pointerdown', start => {
    if (active || start.button !== 0 || !start.isPrimary || start.target.closest('input,label,select')) return;
    const list = item.parentElement;
    const origin = item.getBoundingClientRect();
    const next = item.nextSibling;
    const slot = document.createElement('div');
    const events = new AbortController();
    const options = { signal: events.signal };
    const style = item.style.cssText;
    let moving = false;
    active = true;
    list.setPointerCapture(start.pointerId);
    guardDrag(start, events.signal);

    function move(event) {
      if (event.pointerId !== start.pointerId) return;
      const dx = event.clientX - start.clientX;
      const dy = event.clientY - start.clientY;
      if (!moving) {
        if (Math.hypot(dx, dy) < 4) return;
        moving = true;
        slot.className = 'reorder-slot';
        slot.style.width = origin.width + 'px';
        slot.style.height = origin.height + 'px';
        item.before(slot);
        item.classList.add('is-dragging');
        Object.assign(item.style, {
          position: 'fixed', left: origin.left + 'px', top: origin.top + 'px',
          width: origin.width + 'px', height: origin.height + 'px',
        });
      }
      item.style.transform = 'translate(' + (vertical ? 0 : dx) + 'px,' + dy + 'px)';
      const x = event.clientX;
      const y = event.clientY;
      const nodes = [...list.children].filter(node => node !== item);
      const before = nodes.find(node => {
        const box = node.getBoundingClientRect();
        if (vertical) return y < box.top + box.height / 2;
        return y < box.top - 3 || (y <= box.bottom + 3 && x < box.left + box.width / 2);
      });
      if (before !== slot) list.insertBefore(slot, before || null);
    }

    function end(cancel) {
      events.abort();
      active = false;
      if (list.hasPointerCapture(start.pointerId)) list.releasePointerCapture(start.pointerId);
      if (!moving) return;
      item.classList.remove('is-dragging');
      item.style.cssText = style;
      if (!cancel && slot.parentNode === list) slot.replaceWith(item);
      slot.remove();
      if (!cancel && item.nextSibling !== next) commit();
    }
    list.addEventListener('pointermove', move, options);
    list.addEventListener('pointerup', event => {
      if (event.pointerId === start.pointerId) end(false);
    }, options);
    list.addEventListener('pointercancel', event => { if (event.pointerId === start.pointerId) end(true); }, options);
    list.addEventListener('lostpointercapture', event => {
      if (event.pointerId === start.pointerId) end(true);
    }, options);
    window.addEventListener('blur', () => end(true), options);
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        end(true);
      }
    }, { ...options, capture: true });
  });
}
