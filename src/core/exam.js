import { renderMatches } from './exam-matches.js';
import { subjectChoice, openReference, guidePage, finishPrompt, breakPage, strikeScreen } from './exam-screens.js';
import { node, button, showDialog } from './exam-dom.js';
import { formatted, loginForm, rulesPage, examTicket } from './exam-entry.js';
import { maxPoints, rating } from './nmt-score.js';
import { forwardLabel, startCopy, examText as t, entry, instructionsByType } from './exam-uk.js';
import { special, renderFields } from './formats.js';
import { scoreQuestionSelection } from './questions.js';

export function examConfig(data, files = []) {
  const validName = value => typeof value === 'string' && value.trim() && value.length <= 100;
  const validList = list => Array.isArray(list) && list.length > 0 && list.length <= 20;
  if (!validName(data.title) || !Number.isInteger(data.minutes) || data.minutes < 1 || data.minutes > 300 ||
      !validList(data.blocks) || !data.blocks.every(block => validList(block) && block.every(slot =>
        validName(slot) || (validList(slot) && slot.every(validName))))) throw new Error('Invalid exam configuration.');
  const refs = data.references ?? [];
  if (!Array.isArray(refs) || refs.length > 20) throw new Error('Invalid exam references.');
  const references = refs.map(ref => {
    if (!validName(ref?.name) || !validList(ref.pages)) throw new Error('Invalid exam reference.');
    const pages = ref.pages.map(path => {
      const file = files.find(item => item.path === path);
      if (!file || !/\.png$/i.test(path)) throw new Error('Missing PNG in exam package.');
      return new Blob([file.content], { type: 'image/png' });
    });
    return { name:ref.name, pages };
  });
  return { ...data, references };
}

const normalize = text => text.toLowerCase().replace(/[^\p{L}\d]/gu, '');

const points = item => scoreQuestionSelection(item.q, item.saved) * maxPoints(item.q);
const round = n => Math.round(n * 100) / 100;
const total = (items, get) => items.reduce((sum, item) => sum + get(item), 0);
const random = list => list[Math.floor(Math.random() * list.length)];

function card(name, action, path) {
  const el = button(name, action, 'exam-card');
  const icon = node('span');
  icon.innerHTML = '<svg viewBox="0 0 96 96" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" fill="none"><circle cx="48" cy="48" r="46" stroke="none" fill="currentColor" opacity=".08"/><path d="' + path + '"/></svg>';
  el.prepend(icon);
  return el;
}

export function mountExam(root, config, load, write) {
  let phase = 'home', files = [], generation = 0, blocks, blockIndex, deadline, timer, clock;
  let name, strikes, warning, hideTime, expired, slots, active, sessionId;
  const storageKey = 'exam:' + root.ownerId + ':' + root.tabId;
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
  const persist = () => { try { localStorage.setItem(storageKey, JSON.stringify(prefs)); } catch {} };
  const subjects = config.blocks.flat(2);
  const references = config.references.map(ref => ({
    name: ref.name, pages: ref.pages.map(page => URL.createObjectURL(page)),
  }));

  const shell = node('div', 'exam-shell');
  const dialog = node('dialog', 'exam-dialog');
  root.lang = 'uk';
  shell.tabIndex = -1;
  root.append(shell, dialog);
  const events = new AbortController();
  events.signal.addEventListener('abort', () => {
    for (const ref of references) ref.pages.forEach(url => URL.revokeObjectURL(url));
  });
  const options = { signal: events.signal };

  function page(stage, ...parts) {
    phase = stage;
    if (!['exam','review'].includes(stage)) root.classList.remove('tasks-only');
    if (['break','results','failed'].includes(stage) && document.fullscreenElement === root)
      document.exitFullscreen().catch(() => {});
    root.dataset.stage = stage;
    root.onscroll = null;
    root.classList.toggle('marked', stage === 'exam');
    shell.replaceChildren(...parts);
    root.scrollTop = 0;
    if (root.classList.contains('immersive')) shell.focus({ preventScroll:true });
  }
  function panel(title, ...parts) {
    const box = node('section', 'exam-setup');
    box.append(node('h1', '', title), ...parts);
    return box;
  }
  function modal(title, paragraphs, accept, action) {
    const footer = node('footer');
    const close = button(accept ? 'Повернутися' : 'Закрити', () => dialog.close());
    footer.append(close);
    if (accept) footer.append(button(accept, () => { dialog.close(); action(); }, 'red'));
    dialog.replaceChildren(node('h2', '', title), ...paragraphs.map(text => node('p', '', text)), footer);
    showDialog(dialog);
    close.focus();
  }
  function header() {
    const head = node('header');
    const menu = node('details');
    const summary = node('summary', '', name);
    summary.append(node('span', '', ' ▼'));
    menu.append(summary, button('Вийти', () => {
      menu.open = false;
      if (['exam','break'].includes(phase)) modal('Вийти з тесту?', ['Відповіді цієї спроби буде втрачено.'], 'Вийти', leave);
      else leave();
    }));
    head.append(node('strong', '', 'Симуляція НМТ-' + entry.year), menu);
    return head;
  }
  root.addEventListener('click', event => {
    const menu = shell.querySelector('header details[open]');
    if (menu && !menu.contains(event.target)) menu.open = false;
  }, options);
  root.addEventListener('pointerdown', () => root.classList.remove('exam-keyboard'), options);
  root.addEventListener('keydown', event => {
    if (event.key === 'Tab') root.classList.add('exam-keyboard');
    if (event.key !== 'Escape' || root.querySelector('dialog[open]')) return;
    const menu = shell.querySelector('header details[open]');
    if (menu) {
      menu.open = false;
      menu.querySelector('summary').focus();
    } else if (phase === 'break') {
      modal('Вийти з тесту?', ['Відповіді цієї спроби буде втрачено.'], 'Вийти', leave);
    } else if (['ticket','login','elective','ready'].includes(phase)) leave();
  }, options);
  function cleanup() {
    clearInterval(timer);
    dialog.close();
    root.classList.remove('immersive', 'marked');
    if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
    name = '';
    blocks = null;
  }
  function leave() {
    phase = 'home';
    cleanup();
    home();
    shell.querySelector('button').focus();
  }
  function fullscreen() {
    if (!document.fullscreenElement) root.requestFullscreen?.().catch(() => {});
  }
  function guess(file) {
    const value = normalize(file.subject || file.name);
    return subjects.find(s => value.includes(normalize(s))) || file.subject || prefs['map:' + file.name] || '';
  }
  const pool = subject => files.filter(f => guess(f) === subject);
  function buildSlots() {
    const extra = [...new Set(files.map(guess).filter(s => s && !subjects.includes(s)))];
    return config.blocks.flatMap((block,b) => block.map((slot,i) => {
      const key = 'slot:' + b + ':' + i;
      const elective = Array.isArray(slot);
      const names = elective ? [...slot, ...extra] : [slot];
      const available = names.filter(s => pool(s).length);
      const subject = available.includes(prefs[key]) ? prefs[key] : available[0];
      return { b, key, names, elective, subject, enabled: !!subject && prefs[key + ':on'] !== false };
    }));
  }
  async function refresh() {
    if (!['home','setup'].includes(phase)) return;
    const token = ++generation;
    try {
      const sources = await load();
      if (generation !== token || !['home','setup'].includes(phase)) return;
      files = sources.filter(f => f.questions?.length);
      if (phase === 'home') home();
      else setup();
    } catch (error) {
      if (generation === token) shell.replaceChildren(node('p', '', error.message), button('Повторити', refresh));
    }
  }
  function home() {
    const cards = node('div', 'exam-cards');
    cards.append(card('Розпочати тестування', login, 'M26 22H66V74H26Z M35 37L39 41L46 32 M52 37H59 M35 54L39 58L46 49 M52 54H59'),
      card('Панель керування', setup, 'M21 30H32M44 30H75M21 48H53M65 48H75M21 66H36M48 66H75M44 30a6 6 0 1 1-12 0a6 6 0 1 1 12 0M65 48a6 6 0 1 1-12 0a6 6 0 1 1 12 0M48 66a6 6 0 1 1-12 0a6 6 0 1 1 12 0'));
    page('home', cards);
  }
  function setup() {
    const box = panel('Панель керування', node('p', '', 'Додайте CSV або .test.zip через Storage чи Tests. Випадковий варіант обирається на початку спроби.'));
    for (const file of files.filter(f => !f.subject && (!guess(f) || prefs['map:' + f.name]))) {
      const row = node('label', 'exam-map', file.name);
      const assign = node('select');
      assign.add(new Option('Призначити предмет', ''));
      subjects.forEach(s => assign.add(new Option(s, s)));
      assign.value = guess(file);
      assign.onchange = () => { prefs['map:' + file.name] = assign.value; persist(); setup(); };
      row.append(assign);
      box.append(row);
    }
    for (const slot of buildSlots()) {
      if (slot.key.endsWith(':0')) box.append(node('h3', '', 'Блок ' + (slot.b + 1)));
      const row = node('div', 'exam-slot');
      const check = node('input');
      Object.assign(check, {type:'checkbox', checked:slot.enabled, disabled:!slot.subject});
      check.setAttribute('aria-label', slot.elective ? 'Предмет на вибір' : slot.names[0]);
      check.onchange = () => { prefs[slot.key + ':on'] = check.checked; persist(); };
      const subject = node('select');
      subject.setAttribute('aria-label', 'Предмет на вибір');
      if (!slot.subject) subject.add(new Option('Предмет на вибір', ''));
      for (const s of slot.names) {
        const option = new Option(s,s);
        option.disabled = !pool(s).length;
        subject.add(option);
      }
      subject.value = slot.subject || '';
      subject.onchange = () => { prefs[slot.key] = subject.value; persist(); setup(); };
      const file = node('select');
      file.setAttribute('aria-label', 'Файл · ' + (slot.subject || slot.names[0]));
      file.disabled = !slot.subject;
      file.add(new Option(slot.subject ? 'Випадковий варіант' : 'Немає файлів', ''));
      for (const f of pool(slot.subject)) {
        const skipped = f.skippedRows?.length;
        file.add(new Option(f.name + ' · ' + f.questions.length + (skipped ? ' (пропущено: ' + skipped + ')' : ''), f.name));
        if (prefs['file:' + slot.subject] === f.name) file.value = f.name;
      }
      file.onchange = () => { prefs['file:' + slot.subject] = file.value; persist(); };
      row.append(check, slot.elective ? subject : node('span', '', slot.names[0]), file);
      box.append(row);
    }
    const duration = node('input');
    Object.assign(duration, {type:'number', min:1, max:300, required:true, value:prefs.minutes || config.minutes});
    const label = node('label', '', 'Хвилин на блок ');
    label.append(duration);
    duration.oninput = () => { if (duration.validity.valid) { prefs.minutes = duration.valueAsNumber; persist(); } };
    const footer = node('footer');
    footer.append(label, button('Оновити', refresh), button('Готово', () => { if (duration.reportValidity()) home(); }, 'red'));
    box.append(footer);
    page('setup', box);
  }
  function login() {
    slots = buildSlots().filter(s => s.enabled);
    if (!slots.length) return modal('Немає активних предметів', ['Додайте CSV або .test.zip у Storage й увімкніть предмет у панелі керування.'], 'Панель керування', setup);
    root.classList.add('immersive');
    page('login', loginForm(config.title, leave, value => {
      name = value;
      page('rules', header(), rulesPage(() => {
        page('ticket', examTicket(() => elective(0)));
      }));
    }));
  }
  function elective(from) {
    const i = slots.findIndex((slot,j) => j >= from && slot.elective);
    if (i < 0) return prestart();
    const slot = slots[i];
    page('elective', subjectChoice(slot.names, subject => pool(subject).length > 0, subject => {
      slot.subject = subject;
      elective(i + 1);
    }));
  }
  function prestart() {
    const minutes = new Set(slots.map(slot => slot.b)).size * (prefs.minutes || config.minutes);
    const copy = startCopy(slots.map(slot => slot.subject), minutes);
    const box = node('section', 'exam-ready');
    box.append(node('h1', '', copy.title), node('p', '', copy.body), formatted(copy.timer),
      formatted(copy.warning), button(copy.begin, begin, 'red'));
    page('ready', box);
  }
  function begin() {
    fullscreen();
    blocks = config.blocks.map((_, b) => slots.filter(slot => slot.b === b).flatMap(({subject}) => {
      const list = pool(subject);
      const file = list.find(f => f.name === prefs['file:' + subject]) || random(list);
      return file.questions.map((q,i) => ({ q, subject, number:i + 1, saved:[], draft:[] }));
    })).filter(block => block.length);
    blockIndex = strikes = 0;
    warning = hideTime = expired = false;
    sessionId = Math.floor(Math.random() * 90000) + 10000;
    const pattern = '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="113"><text x="0" y="0" transform="translate(90 56) rotate(-45)" text-anchor="middle" dominant-baseline="middle" font-family="Arial" font-weight="bold" font-size="24" fill-opacity=".03">ID:' + sessionId + '</text></svg>';
    root.style.setProperty('--pattern', 'url("data:image/svg+xml,' + encodeURIComponent(pattern) + '")');
    startBlock();
  }
  function violation() {
    if (phase !== 'exam' || warning) return;
    if (Date.now() >= deadline) return finishBlock();
    dialog.close();
    if (++strikes >= 3) {
      clearInterval(timer);
      page('failed', strikeScreen(strikes, () => {
        leave();
        login();
      }));
      return;
    }
    warning = true;
    dialog.replaceChildren(strikeScreen(strikes, () => {
      warning = false;
      dialog.close();
      fullscreen();
    }));
    showDialog(dialog);
  }
  dialog.onclose = () => {
    if (!dialog.open) dialog.replaceChildren();
  };
  dialog.oncancel = () => { warning = false; };
  window.addEventListener('blur', violation, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) violation(); }, options);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) violation(); }, options);
  function startBlock() {
    deadline = Date.now() + (prefs.minutes || config.minutes) * 60000;
    timer = setInterval(tick, 500);
    show(blocks[blockIndex][0].subject);
  }
  function tick() {
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (!seconds) return finishBlock();
    clock.textContent = Math.floor(seconds / 3600) + ':' + [ Math.floor(seconds / 60) % 60, seconds % 60]
      .map(v => String(v).padStart(2, '0')).join(':');
  }
  function confirmFinish() {
    finishPrompt(dialog, blocks, blockIndex, finishBlock);
  }
  function finishBlock() {
    if (phase !== 'exam') return;
    clearInterval(timer);
    warning = false;
    dialog.close();
    expired = Date.now() >= deadline;
    if (++blockIndex === blocks.length) return results();
    const pause = breakPage(blockIndex, () => {
      clearInterval(timer);
      pause.update(0);
    }, () => {
      clearInterval(timer);
      fullscreen();
      startBlock();
    });
    const until = Date.now() + 20 * 60000;
    function update() {
      const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      pause.update(seconds);
      if (!seconds) clearInterval(timer);
    }
    page('break', pause.box);
    timer = setInterval(update, 500);
    update();
  }
  function results() {
    const items = blocks.flat();
    const table = node('table');
    function row(values, tag) {
      const tr = node('tr');
      tr.append(...values.map(value => node(tag, '', value)));
      table.append(tr);
    }
    row(['Назва навчального предмета','Надано та збережено відповідей','Тестовий бал','100–200'], 'th');
    let approximate = false;
    for (const subject of new Set(items.map(item => item.subject))) {
      const group = items.filter(item => item.subject === subject);
      const raw = round(total(group, points));
      const max = total(group, item => maxPoints(item.q));
      const score = rating(subject, raw, max);
      approximate ||= score?.approximate;
      const label = score ? (score.approximate ? '≈ ' : '') + (score.value ?? 'Поріг не подолано') : '—';
      row([subject, group.filter(item => item.saved.length).length + ' з ' + group.length, raw + ' / ' + max, label], 'td');
    }
    const border = node('div', 'exam-result');
    border.append(table);
    const box = panel(expired ? 'Час вичерпано. Роботу завершено.' : 'Ви дочасно завершили роботу над тестом.', border);
    if (approximate) box.append(node('p', '', '≈ Орієнтовно. Частку набраних балів перераховано на максимум предмета НМТ-2026 з округленням.'));
    box.append(node('p', 'exam-warning', 'Не забудьте вийти з системи, клікнувши на своє ПІБ у правому верхньому куті!'));
    const footer = node('footer');
    footer.append(button('Переглянути правильні відповіді ➜', () => show(items[0].subject, true), 'red'), button('Вийти', leave));
    page('results', header(), box, footer);
  }
  function show(subject, review = false) {
    const block = review ? blocks.flat() : blocks[blockIndex];
    const items = block.filter(item => item.subject === subject);
    const tools = node('div', 'exam-tools');
    const guide = guidePage(slots.some(slot => slot.subject === subject && slot.b > 0));
    const examTab = button(review ? 'Перегляд' : 'Іспит', () => switchGuide(false));
    const guideTab = button(t.guide, () => switchGuide(true));
    function switchGuide(visible) {
      guide.hidden = !visible;
      layout.hidden = visible;
      examTab.setAttribute('aria-pressed', String(!visible));
      guideTab.setAttribute('aria-pressed', String(visible));
    }
    tools.append(examTab);
    for (const ref of references) {
      tools.append(button(ref.name + ': довідкові матеріали', event => {
        event.currentTarget.focus();
        openReference(dialog, ref);
      }));
    }
    tools.append(guideTab);
    const info = node('div', 'exam-info');
    clock = node('strong');
    const hint = node('span');
    hint.append(node('em', '', 'Пробний НМТ-' + entry.year), t.hint,
      button('Сховати', () => hint.hidden = true, 'flag'));
    const eye = button('', () => { hideTime = !hideTime; clock.hidden = hideTime; eye.setAttribute('aria-pressed', String(hideTime)); }, 'red eye');
    clock.hidden = hideTime;
    eye.setAttribute('aria-label', 'Показати або сховати таймер');
    eye.setAttribute('aria-pressed', String(hideTime));
    eye.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    if (review) info.append(button('До результатів', results, 'red'));
    else info.append(hint, button('Завершити роботу над тестом', confirmFinish, 'red'), clock, eye);
    const layout = node('div', 'exam-layout');
    const paper = node('section', 'paper');
    const tabs = node('nav');
    const names = [...new Set(block.map(i => i.subject))];
    const nextSubject = names[names.indexOf(subject) + 1];
    for (const name of names) {
      tabs.append(button(name, () => show(name, review), name === subject ? 'active' : ''));
    }
    const path = node('div', 'exam-path', 'Іспит > ');
    path.append(node('span', '', 'Пробний НМТ-' + entry.year), ' > НМТ-' + entry.year);
    const expand = button('⛶', () => {
      root.classList.toggle('tasks-only');
      syncExpand();
    });
    function syncExpand() {
      const expanded = root.classList.contains('tasks-only');
      expand.title = expanded ? t.restore : t.expand;
      expand.setAttribute('aria-label', expand.title);
      expand.setAttribute('aria-pressed', String(expanded));
      expand.textContent = expanded ? '⤡' : '⛶';
    }
    syncExpand();
    path.append(expand);
    const content = node('article');
    const aside = node('aside');
    const grid = node('div', 'exam-grid');
    const flag = button('', () => {
      items[active].flag = !items[active].flag;
      highlight(active);
    }, 'flag');
    function highlight(index) {
      grid.children[active]?.classList.remove('current');
      active = index;
      const jump = grid.children[index];
      jump.classList.add('current');
      jump.textContent = String(index + 1) + (items[index].flag ? ' ★' : '');
      flag.textContent = items[index].flag ? '★ Видалити із закладок' : 'Додати цю сторінку до закладок';
      if (jump.offsetTop < aside.scrollTop || jump.offsetTop + jump.offsetHeight > aside.scrollTop + aside.clientHeight)
        aside.scrollTop = jump.offsetTop - 60;
    }
    content.append(node('h2', '', subject));
    if (!review) content.append(flag);
    let targetIndex;
    const sections = items.map((item, i) => {
      const section = node('section', 'exam-task');
      const jump = button(String(i+1), () => {
        const before = root.scrollTop;
        section.scrollIntoView({block:'start'});
        targetIndex = before !== root.scrollTop ? i : undefined;
        highlight(i);
      });
      grid.append(jump);
      if (item.q.type !== items[i-1]?.q.type) {
        const instruction = formatted(instructionsByType[item.q.type], 'div');
        instruction.className = 'exam-instruction';
        section.append(instruction);
      }
      section.append(node('h3', '', 'Завдання ' + (i+1)));
      section.addEventListener('focusin', () => highlight(i));
      renderItem(section, item, jump, review);
      content.append(section);
      return section;
    });
    if (nextSubject) {
      const footer = node('div', 'exam-forward');
      footer.append(button(forwardLabel(nextSubject), () => show(nextSubject, review), 'red'));
      content.append(footer);
    }
    paper.append(path, tabs, content);
    aside.append(node('h3', '', 'Завдання'), grid);
    layout.append(paper, aside);
    switchGuide(false);
    page(review ? 'review' : 'exam', header(), tools, info, layout, guide);
    highlight(0);
    root.onscroll = () => {
      if (layout.hidden) return;
      if (targetIndex !== undefined) {
        targetIndex = undefined;
        return;
      }
      const line = root.getBoundingClientRect().top + root.clientHeight * .32;
      const index = Math.max(0, sections.findLastIndex(section => section.getBoundingClientRect().top <= line));
      if (index !== active) highlight(index);
    };
    if (!review) tick();
  }
  function renderItem(section, item, jump, review) {
    const q = item.q;
    const prompt = node('div', 'exam-question');
    write(prompt, q.question);
    const answers = node('div', 'exam-answers');
    section.append(prompt, answers);
    const save = button('', () => {
      if (Date.now() >= deadline) return finishBlock();
      if (!item.draft.length) return;
      item.saved = [...item.draft];
      sync();
    });
    function sync() {
      const saved = item.saved.length && JSON.stringify(item.draft) === JSON.stringify(item.saved);
      save.disabled = !!saved;
      save.textContent = saved ? 'Збережено' : 'Зберегти відповідь';
      save.className = !saved && item.draft.length ? 'outline' : '';
      jump.classList.toggle('red', !!item.saved.length);
    }
    const selected = review ? item.saved : item.draft;
    if (special(q.type)) {
      const render = q.type === 'matches' ? renderMatches : renderFields;
      render(answers, q, selected, values => { item.draft = values; sync(); }, review, write, 'Ваша відповідь');
    } else {
      q.options.forEach(option => {
        const label = node('label');
        const input = node('input');
        input.type = q.type === 'single_choice' ? 'radio' : 'checkbox';
        input.name = 'exam-answer-' + item.number;
        input.disabled = review;
        input.checked = selected.includes(option);
        input.onchange = () => {
          item.draft = q.options.filter((_, j) => answers.children[j].firstChild.checked);
          sync();
        };
        const text = node('div');
        write(text, option);
        label.append(input, text);
        answers.append(label);
      });
    }
    sync();
    if (!review) return section.append(save);
    section.append(node('b', '', 'Правильна відповідь · ' + round(points(item)) + ' / ' + maxPoints(q)));
    for (const answer of q.answers) {
      const correct = node('div', 'exam-correct');
      write(correct, answer);
      section.append(correct);
    }
  }
  return { refresh, dispose() { generation++; events.abort(); cleanup(); } };
}
