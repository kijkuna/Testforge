window.TestforgeExtension = {
  activate(api) {
    api.commands.register({
      id: 'example-command',
      title: 'Run example command'
    });

    api.events.on('command', (commandId) => {
      if (commandId === 'example-command') {
        api.ui.notify('Your extension is running.');
      }
    });
  }
};
