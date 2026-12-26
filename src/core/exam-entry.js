import { node, button, showDialog } from './exam-dom.js';
import { entry, agreement, examRules, examGuide } from './exam-uk.js';

export function formatted(text, tag = 'p') {
  const line = node(tag);
  text.split('**').forEach((part, i) => line.append(i % 2 ? node('b', '', part) : part));
  return line;
}

function entryDialog(title, style) {
  const dialog = node('dialog', style);
  dialog.setAttribute('aria-label', title);
  dialog.append(node('h2', '', title));
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  };
  return dialog;
}

function termsDialog() {
  const dialog = entryDialog(entry.document, 'exam-terms');
  const close = button('×', () => dialog.close(), 'close-terms');
  close.setAttribute('aria-label', entry.close);
  const body = node('div', 'terms-text');
  body.tabIndex = 0;
  body.append(node('p', '', agreement.intro));
  agreement.sections.forEach(([title, lines], i) => {
    const list = node(i === agreement.sections.length - 1 ? 'ol' : 'ul');
    list.append(...lines.map(line => formatted(line, 'li')));
    body.append(node('h3', '', (i + 1) + '. ' + title), list);
  });
  body.append(node('p', '', agreement.contact));
  const footer = node('footer');
  footer.append(button(entry.return, () => dialog.close(), 'red'));
  dialog.append(close, body, footer);
  return dialog;
}

export function loginForm(title, leave, proceed) {
  const form = node('form', 'exam-login');
  const input = node('input');
  Object.assign(input, { type:'text', placeholder:entry.placeholder, maxLength:90, autocomplete:'off', spellcheck:false });
  input.setAttribute('aria-label', entry.description);
  input.oninput = () => input.setCustomValidity('');
  const check = node('input');
  check.type = 'checkbox';
  const terms = termsDialog();
  const consent = node('label', 'exam-consent');
  const copy = node('span', '', entry.consent);
  const link = node('a', '', entry.terms);
  link.href = '#exam-terms';
  link.onclick = event => {
    event.preventDefault();
    event.currentTarget.focus();
    showDialog(terms);
    terms.querySelector('.terms-text').scrollTop = 0;
  };
  copy.append(link);
  consent.append(check, copy);
  const next = node('button', 'red', entry.confirm);
  next.type = 'submit';
  next.disabled = true;
  check.onchange = () => next.disabled = !check.checked;
  form.onsubmit = event => {
    event.preventDefault();
    if (!check.checked) return;
    const value = input.value.trim();
    if (value && !/^[а-щьюяґєії’ʼ‘'-]{2,}(?:\s+[а-щьюяґєії’ʼ‘'-]{2,})+$/iu.test(value)) {
      input.setCustomValidity(entry.invalid);
      input.reportValidity();
      return;
    }
    proceed(value || 'ПІБ');
  };
  form.append(button(entry.back, leave, 'exam-back'), node('h1', '', title + ' — ' + entry.year),
    node('p', '', entry.description), input, consent, next, terms);
  return form;
}

export function rulesPage(accept) {
  const box = node('section', 'exam-rules');
  const dialog = entryDialog(entry.question, 'exam-confirm');
  const yes = button(entry.yes, () => { dialog.close(); accept(); }, 'red');
  const no = button(entry.no, () => dialog.close());
  no.autofocus = true;
  dialog.append(yes, no);
  const footer = node('footer');
  footer.append(button(entry.agree, event => {
    event.currentTarget.focus();
    showDialog(dialog);
  }, 'red'));
  box.append(node('h1', '', entry.welcome), ...examRules.map(text => formatted(text)),
    node('h3', '', entry.instructions), ...examGuide.map(text => formatted(text)), footer, dialog);
  return box;
}

export function examTicket(enter) {
  const box = node('section', 'exam-ticket');
  const row = node('div');
  row.append(node('span', '', entry.schedule(new Date())), button(entry.enter, enter, 'red'));
  box.append(node('h2', '', entry.exams), row);
  return box;
}
