export function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
export function button(text, action, cls = '') {
  const el = node('button', cls, text);
  el.type = 'button';
  el.onclick = action;
  return el;
}

export function showDialog(dialog) {
  // Initial dialog focus is automatic. Tab restores the keyboard indicator.
  dialog.closest('.exam-view')?.classList.remove('exam-keyboard');
  dialog.showModal();
}
