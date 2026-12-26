function duration(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

// Only the runtime credits time. Only the tab records spending.
async function balance(storage) {
  const earned = await storage.get('earned');
  const total = earned ?? (await storage.get('correct') || 0) * 5;
  const spent = await storage.get('spent') || 0;
  return { total, spent, available: Math.max(0, total - spent) };
}

function startTab() {
  const { storage, i18n } = window.TestforgeTab;
  const display = document.querySelector('output');
  const message = document.querySelector('[role=status]');
  const rate = document.querySelector('#rate');
  const minutes = document.querySelector('#minutes');
  const controls = document.querySelector('fieldset');
  let pending = Promise.resolve();
  function run(action) {
    controls.disabled = true;
    message.textContent = '';
    pending = pending.then(async () => {
      await action();
      display.textContent = duration((await balance(storage)).available);
    }).catch(async () => {
      message.textContent = await i18n.t('error');
    }).finally(() => { controls.disabled = false; });
  }

  function spend(value) {
    run(async () => {
      const { available, spent } = await balance(storage);
      if (available) await storage.set('spent', spent + Math.min(value * 60, available));
    });
  }
  document.querySelectorAll('[data-minutes]').forEach(button => {
    button.onclick = () => spend(Number(button.dataset.minutes));
  });
  function bind(input, action) {
    const button = input.parentElement.querySelector('button');
    button.onclick = () => { if (input.reportValidity()) action(); };
    input.onkeydown = event => { if (event.key === 'Enter') button.click(); };
  }
  bind(minutes, () => {
    const value = minutes.valueAsNumber;
    if (!Number.isSafeInteger(value) || value < 1) return;
    spend(value);
    minutes.value = '';
  });
  bind(rate, () => {
    const value = rate.valueAsNumber;
    if (!Number.isSafeInteger(value) || value < 1) return;
    run(async () => {
      await storage.set('settings.rate', value);
      editing = false;
      message.textContent = await i18n.t('applied');
    });
  });
  let editing = false;
  rate.oninput = () => { editing = true; message.textContent = ''; };
  new IntersectionObserver(entries => {
    if (!entries.at(-1).isIntersecting) return;
    run(async () => {
      if (!editing) rate.value = await storage.get('settings.rate') || 5;
    });
  }).observe(document.body);
}

window.TestforgeExtension = {
  activate(api) {
    api.ui.registerTab({
      id: 'time', title: 'Time', titleKey: 'tab',
      html: `<style>
        body { display:grid; grid-template-rows:1fr auto 1fr; justify-items:center; align-items:center;
          min-height:100dvh; padding:0; background:#353535; color:#eee; font:14px system-ui,sans-serif; }
        output { grid-row:2; font:400 clamp(36px,15vw,152px)/1.1 system-ui,sans-serif; font-variant-numeric:tabular-nums; }
        fieldset { grid-row:3; align-self:end; width:min(410px,92vw); min-width:0; margin:0; padding:24px 0 12px; border:0; }
        div,section { display:flex; align-items:center; gap:8px; margin-top:8px; }
        button,input { box-sizing:border-box; min-width:0; height:42px; border:1px solid #696969; border-radius:4px; color:inherit; }
        button { background:#454545; padding:0 14px; cursor:pointer; }
        div button { flex:1; padding:0; font-size:16px; }
        button:hover { background:#555; }
        input { background:#292929; padding:0 10px; font-size:16px; }
        input::placeholder { color:#bbb; }
        #minutes,label { flex:1; }
        #rate { width:76px; }
        #tariff { margin-top:16px; padding-top:16px; border-top:1px solid #555; }
        #tariff button { background:#567c39; border-color:#719c4d; }
        p { min-height:18px; text-align:center; margin:8px 0 0; color:#ddd; font-size:12px; }
        @media(max-height:570px){body{grid-template-rows:1fr auto}output{grid-row:1;font-size:14vmin}fieldset{grid-row:2;padding-top:0}}
      </style>
      <output>–:––:––</output>
      <fieldset disabled>
        <div>${[1,2,5,10].map(n => '<button data-minutes="' + n + '">−' + n + '</button>').join('')}</div>
        <section id="custom">
          <input type="number" id="minutes" required min="1" step="1" inputmode="numeric" data-tf-i18n-placeholder="minutes" data-tf-i18n-aria-label="minutes">
          <button data-tf-i18n="deduct">Subtract</button>
        </section>
        <section id="tariff">
          <label for="rate" data-tf-i18n="rate">Seconds per correct answer</label>
          <input type="number" id="rate" required min="1" step="1" inputmode="numeric" value="5">
          <button data-tf-i18n="apply">Apply</button>
        </section>
        <p role="status"></p>
      </fieldset>
      <script>
        ${duration.toString()}
        ${balance.toString()}
        window.addEventListener('testforge:ready', ${startTab.toString()});
      </script>`
    });

    let owed = 0;
    let pending = Promise.resolve();
    function refresh(credit = false) {
      pending = pending.then(async () => {
        if (credit) owed += await api.storage.get('settings.rate') || 5;
        const { total, available } = await balance(api.storage);
        const seconds = available + owed;
        if (owed) {
          await api.storage.set('earned', total + owed);
          owed = 0;
        }
        await api.ui.setQuestionStatus(duration(seconds));
      }).catch(async () => api.ui.setQuestionStatus(await api.i18n.t('unavailable')));
    }
    refresh();
    api.events.on('test:started', () => refresh());
    api.events.on('question:answered', ({ correct }) => { if (correct) refresh(true); });
  }
};
