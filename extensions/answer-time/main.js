function duration(count) {
  const seconds = count * 5;
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

window.TestforgeExtension = {
  activate(api) {
    api.ui.registerTab({
      id: 'time', title: 'Time', titleKey: 'tab',
      html: `<style>
        body { display:grid; place-items:center; min-height:100dvh; padding:0; background:#353535; color:#eee; }
        output { font:400 clamp(36px,15vw,152px)/1.1 system-ui,sans-serif; font-variant-numeric:tabular-nums; }
        output.error { max-width:30em; padding:1em; font-size:16px; }
      </style>
      <output>–:––:––</output>
      <script>
        ${duration.toString()}
        window.addEventListener('testforge:ready', () => {
          const display = document.querySelector('output');
          const api = window.TestforgeTab;
          // Tabs are cached. Refresh whenever the host makes this frame visible.
          new IntersectionObserver(async ([entry]) => {
            if (!entry.isIntersecting) return;
            try {
              display.textContent = duration(await api.storage.get('correct') || 0);
              display.classList.remove('error');
            } catch {
              display.classList.add('error');
              display.textContent = await api.i18n.t('error');
            }
          }).observe(display);
        });
      </script>`
    });
    // A checked question emits only once. Resuming a test does not replay it.
    let count;
    let owed = 0;
    let pending = Promise.resolve();
    function refresh() {
      pending = pending.then(async () => {
        if (count == null) count = await api.storage.get('correct') || 0;
        const increment = owed;
        if (increment) {
          await api.storage.set('correct', count + increment);
          count += increment;
          owed -= increment;
        }
        await api.ui.setQuestionStatus(duration(count));
      }).catch(async () => api.ui.setQuestionStatus(await api.i18n.t('unavailable')));
    }
    refresh();
    api.events.on('question:answered', ({ correct }) => {
      if (correct) {
        owed++;
        refresh();
      }
    });
  }
};
