import { node, button } from './exam-dom.js';

const template = 'https://zno.osvita.ua/multitest/tag-mathematics_nmt_tr_v48/';
const pattern = /^(https:\/\/zno\.osvita\.ua\/multitest\/tag-([a-z0-9_]{1,60})_tr_v)([1-9]\d{0,3})\/?$/;

export function znoPanel(subjects, importPackage, refresh, signal) {
  const panel = node('details', 'exam-zno');
  panel.append(node('summary', '', 'Завантажити варіанти із ЗНО-ОНЛАЙН'));
  const controls = node('div');
  function field(title, control) {
    const label = node('label', '', title);
    label.append(control);
    controls.append(label);
    return control;
  }
  const url = field('Посилання на варіант', node('input'));
  url.value = template;
  url.type = 'url';
  const subject = field('Предмет', node('select'));
  subject.add(new Option('За посиланням', ''));
  for (const name of subjects) subject.add(new Option(name, name));
  const range = ['Від','До'].map(title => Object.assign(field(title, node('input')),
    { type:'number', min:1, max:9999, value:48 }));
  url.oninput = () => {
    const n = url.value.trim().match(pattern)?.[3];
    if (n) range.forEach(input => input.value = n);
    subject.value = '';
  };
  const status = node('p');
  status.setAttribute('role', 'status');
  const help = node('p', '', 'Запустіть у каталозі Testforge на цьому комп’ютері ');
  help.append(node('code', '', 'python3 extensions/nmt-simulator/zno.py --serve'));
  const run = button('Завантажити у Storage', start, 'red');
  const stop = button('Зупинити', () => request?.abort());
  let request;
  stop.hidden = true;
  panel.append(help, controls, run, stop, status);
  if (!importPackage) {
    run.disabled = true;
    status.textContent = 'Оновіть NMT Simulator до 0.4 з дозволом files.storage або додайте архіви вручну через Storage.';
  }
  signal.addEventListener('abort', () => request?.abort(), { once:true });
  async function start() {
    const match = url.value.trim().match(pattern);
    const [from, to] = range.map(field => field.valueAsNumber);
    if (!match || !range.every(field => field.value && field.validity.valid) || from > to || to - from >= 50) {
      status.textContent = 'Перевірте URL і діапазон (від 1 до 50 варіантів за раз).';
      return;
    }
    request = new AbortController();
    const errors = [];
    let count = 0;
    const chosen = subject.value;
    run.disabled = true;
    stop.hidden = false;
    try {
      for (let n = from; n <= to; n++) {
        if (n > from) await new Promise(resolve => setTimeout(resolve, 1000));
        if (request.signal.aborted || !panel.isConnected) break;
        status.textContent = 'Варіант №' + n + ' · додано ' + count;
        const response = await fetch('http://127.0.0.1:8765/variant', {
          method:'POST', credentials:'omit', redirect:'error', signal:request.signal,
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({url:match[1] + n + '/', subject:chosen}),
        });
        if (!response.ok) {
          errors.push('№' + n + ' · ' + (await response.text()).slice(0, 200));
          continue;
        }
        const data = await response.blob();
        if (request.signal.aborted || !panel.isConnected) break;
        await importPackage(new File([data], match[2] + '_tr_v' + n + '.test.zip'));
        count++;
      }
    } catch (error) {
      if (!request.signal.aborted) errors.push(error instanceof TypeError ?
        'Перевірте запуск zno.py та доступ браузера до локальної мережі. Можна завантажити архіви через командний рядок.' : error.message);
    } finally {
      run.disabled = false;
      stop.hidden = true;
      status.textContent = (request.signal.aborted ? 'Зупинено. ' : '') + 'Додано ' + count + '. ' + errors.join(' ');
      if (count && panel.isConnected) await refresh();
    }
  }
  return panel;
}
