const ENGLISH = {
  'storage.special': '{name} saved to Storage. Open it in the matching extension.',
  'storage.folders': 'Folders',
  'storage.create': 'Create folder',
  'storage.move': 'Move to folder',
  'storage.nameError': 'Choose a unique name without path separators.',
  'storage.notEmpty': 'Move the contents out before deleting this folder.',
  'storage.removeFolder': 'Delete the empty folder “{name}”?',
  'storage.title': 'Storage',
  'runner.tools': 'Show or hide question tools',
  'runner.expand': 'Enter full screen',
  'runner.collapse': 'Exit full screen',
  'groups.remove': 'Remove {name} and move its tests to Recents on Apply',
  'storage.packages': 'Packages',
  'storage.removePackage': 'Delete {name} and all its files? Tests using these images will lose access to them.',
  'storage.packageError': 'Could not export this package. Check its CSV and images.',
  'menu.file': 'File',
  'menu.navigation': 'Navigation',
  'context.more': 'More actions',
  'menu.extensions': 'Extensions',
  'menu.help': 'Help',
  'menu.settings': 'Settings',
  'file.open': 'Open CSV',
  'file.exportWorkspace': 'Export Workspace',
  'file.importWorkspace': 'Import Workspace',
  'help.title': 'Help',
  'home.drop': 'Drop CSV files here',
  'home.browse': 'or click to browse',
  'home.openFiles': 'Open files',
  'view.mode': 'Test display mode',
  'view.scale': 'Grid scale',
  'view.rows': 'List view',
  'view.grid': 'Grid view',
  'view.decrease': 'Decrease scale',
  'view.increase': 'Increase scale',
  'navigation.back': 'Back',
  'library.title': 'Tests',
  'library.questionCount': { one: '{count} question', other: '{count} questions' },
  'library.importedFile': 'Imported file',
  'library.untitled': 'Untitled test',
  'setup.questions': { one: '{count} question', other: '{count} questions' },
  'setup.order': 'Question order',
  'setup.csvOrder': 'In CSV order',
  'setup.csvHint': 'Follow the original sequence',
  'setup.shuffle': 'Shuffle questions',
  'setup.shuffleHint': 'Use a random sequence',
  'setup.start': 'Start test',
  'runner.back': 'Back',
  'runner.next': 'Next',
  'runner.finish': 'Finish',
  'runner.answerSheet': 'Answer Sheet',
  'answerSheet.correct': 'Correct',
  'answerSheet.incorrect': 'Incorrect',
  'answerSheet.unanswered': 'Unanswered',
  'runner.checkNext': 'Check answer',
  'runner.correct': 'Correct.',
  'runner.incorrect': 'Incorrect. Correct answer: {answer}',
  'runner.correctCount': '{correct} correct out of {total} questions',
  'result.title': 'Test completed',
  'result.retry': 'Try again',
  'result.tests': 'My tests',
  'settings.title': 'Settings',
  'settings.appearance': 'Appearance',
  'settings.questions': 'Questions',
  'settings.pipeline': 'Files & Pipeline',
  'settings.localization': 'Localization',
  'settings.backgroundColor': 'Background color',
  'settings.backgroundImage': 'Background image',
  'settings.chooseImage': 'Choose image…',
  'settings.removeImage': 'Remove image',
  'settings.imageTooLarge': 'Choose an image file smaller than 8 MB.',
  'sort.by': 'Sort by',
  'sort.apply': 'Apply',
  'sort.new': 'Newest first',
  'sort.old': 'Oldest first',
  'sort.name': 'Name A–Z',
  'sort.reverse': 'Name Z–A',
  'sort.size': 'Largest first',
  'sort.count': 'Most questions',
  'context.move': 'Move to Group',
  'settings.toolbar': 'Question toolbar',
  'settings.resetActions': 'Reset toolbar',
  'settings.space': 'Flexible space',
  'settings.infer': 'Import unknown CSV question types',
  'settings.inferHint': 'Infer the type from correct answers. Save unreadable CSV layouts in Storage for editing.',
  'settings.cardTheme': 'Switch theme',
  'storage.rawCsv': '{name} has no playable questions. Open the saved file in Edit CSV to adjust its columns.',
  'settings.strength': 'Background image opacity',
  'storage.drop': 'Drop files or click to browse',
  'runner.input': 'Enter answer',
  'runner.solution': 'Correct answer',
  'storage.edit': 'Edit',
  'settings.card': 'Question background',
  'settings.answer': 'Answer background',
  'settings.ink': 'Question and answer text',
  'settings.resetPalette': 'Reset card colors',
  'storage.temporary': 'Storage is temporary. Export your workspace before reloading.',
  'storage.sourceFailed': '{name} opened without a saved CSV copy. Keep the original and check browser storage permissions and free space.',
  'storage.unsaved': 'Tests are available in this tab only. Export your workspace before reloading.',
  'settings.accentColor': 'Accent color',
  'settings.automaticNext': 'Automatic next question',
  'settings.automaticNextHint': 'Move on automatically after an answer is checked.',
  'settings.autoNextDelay': 'Auto-next delay',
  'settings.seconds': 'seconds',
  'settings.pipelineInfo': 'File import and processing options will be managed here. The current CSV parser is enabled by default.',
  'settings.language': 'Application language',

  'settings.noLanguagePacks': 'No localization extensions installed.',
  'extensions.title': 'Extensions',
  'extensions.install': 'Install .testex.zip',
  'extensions.drop': 'Drag & drop an extension here',
  'extensions.empty': 'No extensions installed.',
  'extensions.enabled': 'Enabled',
  'extensions.disabled': 'Disabled',
  'extensions.enable': 'Enable',
  'extensions.disable': 'Disable',
  'extensions.remove': 'Remove',
  'extensions.localization': 'Localization',
  'extensions.editLocalization': 'Localization',
  'extensions.localizationPackInfo': 'Localization packages provide translations for Testforge itself.',
  'extensions.editLocalizationHint': 'Edit this extension’s translations.',
  'extensions.feature': 'Feature',
  'extensions.compatible': 'Compatible',
  'extensions.incompatible': 'Incompatible',
  'extensions.confirmRemove': 'Remove this extension and its local data?',
  'extensions.invalidFile': 'Choose a .testex.zip extension archive.',
  'extensions.installed': '{name} installed.',
  'context.pin': 'Pin to top',
  'context.unpin': 'Unpin',
  'context.rename': 'Rename',
  'context.delete': 'Delete',
  'context.export': 'Export',
  'context.renamePrompt': 'Enter a new test name:',
  'context.renameEmpty': 'A test name cannot be empty.',
  'common.cancel': 'Cancel',
  'common.back': 'Back',
  'common.close': 'Close',
  'error.storage': 'The browser could not save this data. Storage may be unavailable or full.',
  'editor.points': 'Points',
  'error.packageTooLarge': '{name}: package is larger than 30 MB.',
  'error.fileTooLarge': '{name}: file is larger than 10 MB.',
  'error.emptyFile': 'The file is empty. Add a header row and at least one question.',
  'error.noQuestions': 'No questions were found. The file needs a header row and at least one question.',
  'error.missingColumn': 'Missing column "{column}". Required columns: type, question, options, answer.',
  'error.questionMissing': 'Row {row}: question text is missing.',
  'error.unknownType': 'Row {row}: unknown question type "{type}". Use single_choice or multiple_choice.',
  'error.tooFewOptions': 'Row {row}: each question needs at least two options.',
  'error.noAnswer': 'Row {row}: no correct answer is defined.',
  'error.singleAnswerCount': 'Row {row}: single_choice must have exactly one correct answer.',
  'error.duplicateOptions': 'Identical option labels are normalized automatically.',
  'error.answerNotOption': 'Row {row}: correct answer "{answers}" is not in the options.',
  'error.duplicateAnswers': 'Row {row}: duplicate correct answers were found.',
  'error.noValidQuestions': 'No valid questions were found.',
  'error.unclosedQuote': 'A quoted CSV field was not closed. Check the file format.',
  'error.importFailed': '{name}: {message}',
  'error.invalidArchive': 'The extension archive could not be installed: {message}',
  'error.extensionActionFailed': 'The extension action could not be completed: {message}',
  'error.imageSaveFailed': 'The background image could not be saved: {message}',
  'error.extensionPermission': 'The extension does not have permission to use this API.',
  'error.initialiseFailed': 'Application initialisation failed: {message}',
};

function getPath(object, path) {
  if (object && Object.hasOwn(object, path)) return object[path];
  return path.split('.').reduce((value, key) => value && value[key], object);
}

export class Localization {
  constructor() {
    this.fallback = ENGLISH;
    this.catalog = ENGLISH;
    this.locale = 'en';
    this.pluralRules = new Intl.PluralRules('en');
  }

  set(locale, catalog = {}) {
    this.locale = locale || 'en';
    this.catalog = catalog && typeof catalog === 'object' ? catalog : {};
    try {
      this.pluralRules = new Intl.PluralRules(this.locale);
    } catch {
      this.pluralRules = new Intl.PluralRules('en');
    }
    document.documentElement.lang = this.locale;
    this.translateDocument();
  }

  t(key, parameters = {}) {
    let value = getPath(this.catalog, key);
    if (value === undefined) value = getPath(this.fallback, key);
    if (value === undefined) return key;
    if (value && typeof value === 'object') {
      const count = Number(parameters.count ?? 0);
      const category = this.pluralRules.select(count);
      value = value[category] ?? value.other ?? value.one ?? key;
    }
    return String(value).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => {
      return Object.hasOwn(parameters, name) ? String(parameters[name]) : match;
    });
  }

  translateDocument(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((node) => {
      node.textContent = this.t(node.dataset.i18n);
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
      node.setAttribute('placeholder', this.t(node.dataset.i18nPlaceholder));
    });
    root.querySelectorAll('[data-i18n-title]').forEach((node) => {
      node.setAttribute('title', this.t(node.dataset.i18nTitle));
    });
    root.querySelectorAll('[data-i18n-aria-label]').forEach((node) => {
      node.setAttribute('aria-label', this.t(node.dataset.i18nAriaLabel));
    });
  }
}

export const i18n = new Localization();
