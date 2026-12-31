import { displayName, folderPath, fixedSuffix } from './src/core/storage-folders.js';
import { bindSwipe } from './src/core/touch-navigation.js';
import { prepareTabView } from './src/core/tab-views.js';
import { unpackTest, exportPackage, packageFolders } from './src/core/test-package.js?v=packages1';
import { formatOf, special, maxPoints, DEFAULT } from './src/core/formats.js';
import { bindReorder } from './src/core/reorder.js';
import { i18n } from './src/core/i18n.js?v=0.8.1-mobile5';
import { deleteStorageFiles, addStorageFiles, storageIsPersistent, storeClear, storeDelete, storeGet, storeGetAll, storePut } from './src/core/storage.js?v=packages1';
import { ExtensionManager, APP_VERSION, checkVersionRange, registerDefaultTypes } from './src/core/extensions.js?v=packages1';
import { createQuestionRecord, exactText as exactKey, parseQuestionCsv, scoreQuestionSelection } from './src/core/questions.js?v=0.8.1-fix4';
import { renderMarkdown } from './src/core/markdown.js?v=0.8.1';
import { isResumableRun, runProgressPercent } from './src/core/run-state.js?v=0.8.1';
import { groupItems, classifyStoredFile } from './src/core/grouping.js?v=packages1';
import { parseEditableCsv, serializeQuestionsToCsv, normalizeEditableRows, removeDuplicateQuestions, shuffleQuestions, balanceCorrectAnswers } from './src/core/csv-editor.js?v=0.8.1-fix4';

const STORAGE_KEY = 'testforge.library.v3';
const LEGACY_LIBRARY_KEY = 'testforge.library.v2';
const LEGACY_SESSION_KEY = 'testforge.session.v1';
const SETTINGS_KEY = 'testforge.settings.v1';
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const QUESTION_IMAGE_PREFIX = 'question-image:';
const questionImageUrls = new Map();
const TRANSITION_MS = 190;
const DEFAULT_SETTINGS = {
  appearance: { backgroundColor: '#3b3b3b', accentColor: '#79a94b', theme: 'light' },
  questions: { automaticNext: true, autoNextDelay: 1 },
  files: {},
  storage: { view: 'grid', scale: 100, categoryOrder: ['images', 'csv', 'text', 'other'] },
  navigation: { tabOrder: [], rowOrder: [], startTab: 'core:tests', visibility: {} },
  localization: { locale: 'en' },
};

const elements = {
  fileMenuButton: document.querySelector('#file-menu-button'),
  fileMenu: document.querySelector('#file-menu'),
  menuOpenFile: document.querySelector('#menu-open-file'),
  menuExportWorkspace: document.querySelector('#menu-export-workspace'),
  menuImportWorkspace: document.querySelector('#menu-import-workspace'),
  workspaceInput: document.querySelector('#workspace-input'),
  extensionsMenuButton: document.querySelector('#extensions-menu-button'),
  extensionsMenu: document.querySelector('#extensions-menu'),
  menuManageExtensions: document.querySelector('#menu-manage-extensions'),
  extensionMenuSeparator: document.querySelector('#extensions-menu-separator'),
  helpMenuButton: document.querySelector('#help-menu-button'),
  helpScreen: document.querySelector('#help-screen'),
  helpBack: document.querySelector('#help-back'),
  extensionMenuItems: document.querySelector('#extension-menu-items'),
  workspaceTabs: document.querySelector('#workspace-tabs'),
  menuDivider: document.querySelector('#menu-vertical-divider'),
  settingsMenuButton: document.querySelector('#settings-menu-button'),
  emptyScreen: document.querySelector('#empty-screen'),
  dropArea: document.querySelector('#drop-area'),
  libraryScreen: document.querySelector('#library-screen'),
  testCollection: document.querySelector('#test-collection'),
  storageScreen: document.querySelector('#storage-screen'),
  storageBack: document.querySelector('#storage-back'),
  storageList: document.querySelector('#storage-list'),
  storageDrop: document.querySelector('#storage-drop'),
  storageContextMenu: document.querySelector('#storage-context-menu'),
  storageSortToggle: document.querySelector('#storage-sort-toggle'),
  storageFileInput: document.querySelector('#storage-file-input'),
  storageScaleDown: document.querySelector('#storage-scale-down'),
  storageScaleUp: document.querySelector('#storage-scale-up'),
  storageScaleValue: document.querySelector('#storage-scale-value'),
  storageViewRows: document.querySelector('#storage-view-rows'),
  storageViewGrid: document.querySelector('#storage-view-grid'),
  editCsvScreen: document.querySelector('#edit-csv-screen'),
  editCsvBack: document.querySelector('#edit-csv-back'),
  csvEditorFileSelect: document.querySelector('#csv-editor-file-select'),
  csvEditorFileInput: document.querySelector('#csv-editor-file-input'),
  csvEditorStatus: document.querySelector('#csv-editor-status'),
  csvEditorSourceMode: document.querySelector('#csv-editor-source-mode'),
  csvEditorTableMode: document.querySelector('#csv-editor-table-mode'),
  csvEditorSourcePanel: document.querySelector('#csv-editor-source-panel'),
  csvEditorSource: document.querySelector('#csv-editor-source'),
  csvEditorTablePanel: document.querySelector('#csv-editor-table-panel'),
  csvEditorTableBody: document.querySelector('#csv-editor-table-body'),
  csvEditorShuffle: document.querySelector('#csv-editor-shuffle'),
  csvEditorDedupe: document.querySelector('#csv-editor-dedupe'),
  csvEditorBalance: document.querySelector('#csv-editor-balance'),
  csvEditorSave: document.querySelector('#csv-editor-save'),
  navigationSettingsList: document.querySelector('#navigation-settings-list'),
  navigationVisibilityList: document.querySelector('#navigation-visibility-list'),
  libraryTitle: document.querySelector('#library-title'),
  extensionHomeNav: document.querySelector('#extension-home-nav'),
  extensionHomeLayoutView: document.querySelector('#extension-home-layout-view'),
  extensionHomePanels: document.querySelector('#extension-home-panels'),
  viewRows: document.querySelector('#view-rows'),
  viewGrid: document.querySelector('#view-grid'),
  scaleDown: document.querySelector('#scale-down'),
  scaleUp: document.querySelector('#scale-up'),
  groupsSortToggle: document.querySelector('#groups-sort-toggle'),
  groupCreateButton: document.querySelector('#group-create-button'),
  scaleValue: document.querySelector('#scale-value'),
  setupScreen: document.querySelector('#setup-screen'),
  setupBack: document.querySelector('#setup-back'),
  setupTitle: document.querySelector('#setup-title'),
  setupCountLabel: document.querySelector('#setup-count-label'),
  setupProgress: document.querySelector('#setup-progress'),
  setupProgressValue: document.querySelector('#setup-progress-value'),
  setupProgressFill: document.querySelector('#setup-progress-fill'),
  startTest: document.querySelector('#start-test'),
  orderCsvLabel: document.querySelector('#order-csv-label'),
  orderShuffleLabel: document.querySelector('#order-shuffle-label'),
  testScreen: document.querySelector('#test-screen'),
  testExit: document.querySelector('#test-exit'),
  testProgressCopy: document.querySelector('#test-progress-copy'),
  progressFill: document.querySelector('#progress-fill'),
  countdownTrack: document.querySelector('#countdown-track'),
  countdownFill: document.querySelector('#countdown-fill'),
  questionPanel: document.querySelector('#question-panel'),
  questionPanelContent: document.querySelector('#question-panel-content'),
  questionThemeToggle: document.querySelector('#question-theme-toggle'),
  questionPrompt: document.querySelector('#question-prompt'),
  answerOptions: document.querySelector('#answer-options'),
  answerSheetOpen: document.querySelector('#answer-sheet-open'),
  answerSheetBackdrop: document.querySelector('#answer-sheet-backdrop'),
  answerSheetClose: document.querySelector('#answer-sheet-close'),
  answerSheetCount: document.querySelector('#answer-sheet-count'),
  answerSheetCorrect: document.querySelector('#answer-sheet-correct'),
  answerSheetIncorrect: document.querySelector('#answer-sheet-incorrect'),
  answerSheetUnanswered: document.querySelector('#answer-sheet-unanswered'),
  answerSheetGrid: document.querySelector('#answer-sheet-grid'),
  questionBack: document.querySelector('#question-back'),
  questionNext: document.querySelector('#question-next'),
  questionExtensionActions: document.querySelector('#question-extension-actions'),
  resultScreen: document.querySelector('#result-screen'),
  resultSubtitle: document.querySelector('#result-subtitle'),
  resultNumber: document.querySelector('#result-number'),
  resultDetail: document.querySelector('#result-detail'),
  resultExtensionActions: document.querySelector('#result-extension-actions'),
  resultLibrary: document.querySelector('#result-library'),
  resultRetry: document.querySelector('#result-retry'),
  settingsScreen: document.querySelector('#settings-screen'),
  settingsBack: document.querySelector('#settings-back'),
  backgroundColor: document.querySelector('#background-color'),
  backgroundImageInput: document.querySelector('#background-image-input'),
  backgroundImageRemove: document.querySelector('#background-image-remove'),
  accentColor: document.querySelector('#accent-color'),
  automaticNext: document.querySelector('#automatic-next'),
  autoNextDelay: document.querySelector('#auto-next-delay'),
  autoNextDelayLabel: document.querySelector('#auto-next-delay-label'),
  darkQuestionTheme: document.querySelector('#dark-question-theme'),
  resetSettingsButton: document.querySelector('#reset-settings-button'),
  resetExtensionSettingsButton: document.querySelector('#reset-extension-settings-button'),
  resetApplicationButton: document.querySelector('#reset-application-button'),
  startupTabSelect: document.querySelector('#startup-tab-select'),
  languageSelect: document.querySelector('#language-select'),
  noLanguagePacks: document.querySelector('#no-language-packs'),
  extensionsScreen: document.querySelector('#extensions-screen'),
  extensionsBack: document.querySelector('#extensions-back'),
  extensionsList: document.querySelector('#extensions-list'),
  extensionDropArea: document.querySelector('#extension-drop-area'),
  extensionInput: document.querySelector('#extension-input'),
  contextMenu: document.querySelector('#test-context-menu'),
  workspaceExportBackdrop: document.querySelector('#workspace-export-backdrop'),
  workspaceExportConfirm: document.querySelector('#workspace-export-confirm'),
  exportTests: document.querySelector('#export-tests'),
  exportSettings: document.querySelector('#export-settings'),
  exportExtensions: document.querySelector('#export-extensions'),
  exportFiles: document.querySelector('#export-files'),
  extensionLocalizationBackdrop: document.querySelector('#extension-localization-backdrop'),
  extensionLocalizationTitle: document.querySelector('#extension-localization-title'),
  extensionLocalizationLocale: document.querySelector('#extension-localization-locale'),
  extensionLocalizationSourceCount: document.querySelector('#extension-localization-source-count'),
  extensionLocalizationSource: document.querySelector('#extension-localization-source'),
  extensionLocalizationTranslation: document.querySelector('#extension-localization-translation'),
  extensionLocalizationCopy: document.querySelector('#extension-localization-copy'),
  extensionLocalizationLoad: document.querySelector('#extension-localization-load'),
  extensionLocalizationSave: document.querySelector('#extension-localization-save'),
  extensionLocalizationStatus: document.querySelector('#extension-localization-status'),
  extensionTabScreen: document.querySelector('#extension-tab-screen'),

  extensionTabView: document.querySelector('#extension-tab-view'),
  fileInput: document.querySelector('#file-input'),
  errorToast: document.querySelector('#error-toast'),
  errorMessage: document.querySelector('#error-message'),
  errorClose: document.querySelector('#error-close'),
};

function deepMerge(base, incoming) {
  const result = structuredClone(base);
  if (!incoming || typeof incoming !== 'object') return result;
  for (const [key, value] of Object.entries(incoming)) {
    if (value && typeof value === 'object' && !Array.isArray(value) && result[key] && typeof result[key] === 'object') {
      result[key] = deepMerge(result[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return deepMerge(DEFAULT_SETTINGS, saved);
  } catch (error) {
    console.warn('Could not read settings.', error);
    return structuredClone(DEFAULT_SETTINGS);
  }
}

let settings = loadSettings();

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('Could not save settings.', error);
    showError(i18n.t('error.storage'));
  }
}

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
  return `test-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadLibrary() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && [3, 4, 5].includes(parsed.version) && Array.isArray(parsed.tests)) {
        parsed.view = parsed.view === 'rows' ? 'rows' : 'grid';
        parsed.scale = Number.isFinite(parsed.scale) ? Math.min(300, Math.max(30, parsed.scale)) : 100;
        parsed.sessions = parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {};
        if (parsed.activeRun?.testId && !parsed.sessions[parsed.activeRun.testId]) parsed.sessions[parsed.activeRun.testId] = parsed.activeRun;
        if (parsed.activeRun?.testId && !Number.isInteger(parsed.activeRun.maxPosition)) parsed.activeRun.maxPosition = Number.isInteger(parsed.activeRun.position) ? parsed.activeRun.position : 0;
        Object.values(parsed.sessions).forEach((run) => { if (run && !Number.isInteger(run.maxPosition)) run.maxPosition = Number.isInteger(run.position) ? run.position : 0; });
        parsed.groups = Array.isArray(parsed.groups) ? parsed.groups : [];
        parsed.groupOrder = Array.isArray(parsed.groupOrder) ? parsed.groupOrder : ['__default__', ...parsed.groups.map((group) => group.id)];
        parsed.version = 5;
        return parsed;
      }
    }
  } catch (error) {
    console.warn('Could not read the test library.', error);
  }

  for (const key of [LEGACY_LIBRARY_KEY, LEGACY_SESSION_KEY]) {
    try {
      const legacyRaw = localStorage.getItem(key);
      if (!legacyRaw) continue;
      const legacy = JSON.parse(legacyRaw);
      if (Array.isArray(legacy.tests)) {
        const sessions = legacy.sessions && typeof legacy.sessions === 'object' ? legacy.sessions : {};
        if (legacy.activeRun?.testId && !sessions[legacy.activeRun.testId]) sessions[legacy.activeRun.testId] = legacy.activeRun;
        return { version: 5, view: 'grid', scale: 100, tests: legacy.tests, activeRun: legacy.activeRun || null, sessions, groups: [], groupOrder: ['__default__'] };
      }
      if (Array.isArray(legacy.questions) && legacy.questions.length) {
        const fileName = legacy.fileName || 'Imported test.csv';
        return {
          version: 3,
          view: 'grid',
          scale: 100,
          tests: [{
            id: makeId(), title: legacy.title || fileName.replace(/\.(csv|txt)$/i, ''),
            fileName, questions: legacy.questions, createdAt: Date.now(),
          }],
          activeRun: null, sessions: {}, groups: [], groupOrder: ['__default__'],
        };
      }
    } catch (error) {
      console.warn(`Could not migrate ${key}.`, error);
    }
  }
  return { version: 5, view: 'grid', scale: 100, tests: [], activeRun: null, sessions: {}, groups: [], groupOrder: ['__default__'] };
}

let library = loadLibrary();
let selectedTestId = null;
let currentRun = null;
let transitionTimer = null;
let autoAdvanceTimer = null;
let isTransitioning = false;
let preferredOrder = 'csv';
let backgroundImageUrl = null;
let activeSettingsCategory = 'appearance';
const screenHistory = [];
const eventListeners = new Map();
const activeRuntimes = new Map();
const extensionContributions = new Map();
const extensionLocaleCache = new Map();
const extensionMenuCommands = new Map();
const localizationCatalogs = new Map();
let activeHomePage = null;
let activeWorkspaceTab = null;
let contextTestId = null;
let storageTarget = null;
let openPackageId = null;
let directoryId = null;
let directories = new Map();
let activeImportGroupId = null;
let isSortingGroups = false;
const pendingGroupDeletes = new Set();
let isSortingStorageGroups = false;

let localizationTargetExtensionId = null;
let answerSheetPausedAutoAdvance = false;
let editorTargetFileName = null;
let editorTargetTestId = null;
let editorRows = [];
let editorMode = 'source';

function publishEvent(name, detail = {}) {
  (eventListeners.get(name) || []).forEach((callback) => {
    try { callback(detail); } catch (error) { console.error(`Event listener failed (${name}).`, error); }
  });
  activeRuntimes.forEach((runtime) => runtime.port.postMessage({ type: 'event', name, detail }));
}

function subscribeEvent(name, callback) {
  if (!eventListeners.has(name)) eventListeners.set(name, new Set());
  eventListeners.get(name).add(callback);
  return () => eventListeners.get(name)?.delete(callback);
}

function saveLibrary() {
  try {
    library.version = 5;
    library.groups = Array.isArray(library.groups) ? library.groups : [];
    library.groupOrder = Array.isArray(library.groupOrder) ? library.groupOrder : ['__default__', ...library.groups.map((group) => group.id)];
    library.sessions = library.sessions && typeof library.sessions === 'object' ? library.sessions : {};
    localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    return true;
  } catch (error) {
    console.warn('Could not save the test library.', error);
    showError(i18n.t('error.storage'));
    return false;
  }
}

let noticeTimer;
function showError(message) {
  clearTimeout(noticeTimer);
  elements.errorToast.classList.remove('notice-toast');
  elements.errorMessage.textContent = message;
  elements.errorToast.hidden = false;
}

function hideError() {
  elements.errorToast.hidden = true;
}

const fileActions = document.querySelector('#file-actions');
const fileAnchor = elements.fileMenuButton.parentElement;
fileActions.querySelector('button').onclick = closeMenus;
fileActions.oncancel = event => {
  event.preventDefault();
  closeMenus();
};
fileActions.onclick = event => {
  if (event.target === fileActions) closeMenus();
};

function closePopup(button, popup) {
  if (popup === elements.fileMenu && fileActions.open) {
    fileActions.close();
    fileAnchor.append(popup);
  }
  popup.hidden = true;
  button.setAttribute('aria-expanded', 'false');
}

function closeMenus() {
  closePopup(elements.fileMenuButton, elements.fileMenu);
  closePopup(elements.extensionsMenuButton, elements.extensionsMenu);
}

function togglePopup(button, popup, otherButton, otherPopup) {
  const willOpen = popup.hidden;
  closePopup(otherButton, otherPopup);
  popup.hidden = !willOpen;
  button.setAttribute('aria-expanded', String(willOpen));
  if (willOpen && popup === elements.fileMenu && matchMedia('(pointer: coarse), (max-width: 760px)').matches) {
    popup.removeAttribute('style');
    fileActions.append(popup);
    fileActions.showModal();
  } else if (willOpen) {
    const rect = button.getBoundingClientRect();
    const width = Math.max(205, popup.getBoundingClientRect().width || 205);
    popup.style.position = 'fixed';
    popup.style.top = `${rect.bottom}px`;
    popup.style.left = `${Math.max(4, Math.min(rect.left, window.innerWidth - width - 4))}px`;
  }
}

const expandNav = document.querySelector('#navigation-expand');
function setExpanded(expanded) {
  expandNav.setAttribute('aria-expanded', String(expanded));
  elements.workspaceTabs.classList.toggle('expanded', expanded);
}
expandNav.onclick = () => setExpanded(!elements.workspaceTabs.classList.contains('expanded'));
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.menu-bar, #file-actions')) setExpanded(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && elements.workspaceTabs.classList.contains('expanded')) {
    setExpanded(false);
    expandNav.focus();
  }
});
function showScreen(screenName) {
  if (screenName !== 'test' && runnerExpanded()) setRunnerExpanded(false);
  document.body.classList.toggle('running-test', screenName === 'test');
  setExpanded(false);
  closeSort();
  const screens = {
    empty: elements.emptyScreen,
    library: elements.libraryScreen,
    setup: elements.setupScreen,
    test: elements.testScreen,
    result: elements.resultScreen,
    settings: elements.settingsScreen,
    extensions: elements.extensionsScreen,
    help: elements.helpScreen,
    storage: elements.storageScreen,
    editCsv: elements.editCsvScreen,
    extensionTab: elements.extensionTabScreen,
  };
  Object.entries(screens).forEach(([name, node]) => { node.hidden = name !== screenName; });
  closeMenus();
}


function currentScreenName() {
  const screens = [
    ['empty', elements.emptyScreen], ['library', elements.libraryScreen], ['setup', elements.setupScreen],
    ['test', elements.testScreen], ['result', elements.resultScreen], ['settings', elements.settingsScreen],
    ['extensions', elements.extensionsScreen], ['help', elements.helpScreen], ['storage', elements.storageScreen], ['editCsv', elements.editCsvScreen], ['extensionTab', elements.extensionTabScreen],
  ];
  return screens.find(([, node]) => !node.hidden)?.[0] || 'empty';
}

function openTransientScreen(screenName) {
  const current = currentScreenName();
  if (current === 'test') {
    if (autoAdvanceTimer) window.clearTimeout(autoAdvanceTimer);
    if (transitionTimer) window.clearTimeout(transitionTimer);
    autoAdvanceTimer = null;
    transitionTimer = null;
    isTransitioning = false;
    hideCountdown();
  }
  screenHistory.push({ screen: current, workspaceTab: activeWorkspaceTab ? { ...activeWorkspaceTab } : null, homePage: activeHomePage ? { ...activeHomePage } : null });
  showScreen(screenName);
}

function returnToPreviousScreen() {
  const previous = screenHistory.pop();
  const destination = (typeof previous === 'string' ? previous : previous?.screen) || (library.tests.length ? 'library' : 'empty');
  if (previous && typeof previous === 'object') {
    activeWorkspaceTab = previous.workspaceTab || null;
    activeHomePage = previous.homePage || null;
    renderWorkspaceTabs();
  }
  if (destination === 'library') renderLibrary();
  else if (destination === 'test' && currentRun && !currentRun.completed) {
    showScreen('test');
    renderCurrentQuestion(true);
    resumePendingAutoAdvance();
  } else if (destination === 'result' && currentRun?.completed) {
    const test = currentTest();
    const stats = runScore();
    const percent = stats.total ? Math.round((stats.points / stats.total) * 100) : 0;
    elements.resultSubtitle.textContent = test.title;
    elements.resultNumber.textContent = `${formatPoints(stats.points)} / ${stats.total}`;
    elements.resultDetail.textContent = resultDetailText(test, stats, percent);
    renderResultExtensionActions();
    showScreen('result');
  } else if (destination === 'setup' && selectedTestId) showScreen('setup');
  else showScreen(destination);
}

function buildQuestions(rawText) {
  return parseQuestionCsv(rawText, settings.files);
}

function createElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function getTestById(id) {
  return library.tests.find((test) => test.id === id && formatOf(test.questions) === DEFAULT) || null;
}

function setView(view) {
  const previous = library.view;
  library.view = view === 'rows' ? 'rows' : 'grid';
  elements.viewRows.classList.toggle('is-active', library.view === 'rows');
  elements.viewGrid.classList.toggle('is-active', library.view === 'grid');
  elements.viewRows.setAttribute('aria-pressed', String(library.view === 'rows'));
  elements.viewGrid.setAttribute('aria-pressed', String(library.view === 'grid'));
  elements.testCollection.classList.toggle('rows-view', library.view === 'rows');
  elements.testCollection.classList.toggle('grid-view', library.view === 'grid');
  if (library.view !== previous) saveLibrary();
}

function setLibraryScale(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return;
  const previous = library.scale;
  library.scale = Math.max(30, Math.min(300, Math.round(numeric)));
  document.documentElement.style.setProperty('--library-scale', String(library.scale / 100));
  if (elements.scaleValue && elements.scaleValue.tagName !== 'INPUT') elements.scaleValue.textContent = `${library.scale}%`;
  if (library.scale !== previous) saveLibrary();
}

function editLibraryScale() {
  const current = elements.scaleValue;
  if (!current || current.tagName === 'INPUT') return;
  const input = document.createElement('input');
  input.className = 'scale-value-input';
  input.type = 'text';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', 'Grid scale percentage');
  input.value = String(library.scale);
  current.replaceWith(input);
  elements.scaleValue = input;
  let finished = false;
  const finish = (apply) => {
    if (finished) return;
    finished = true;
    if (apply) {
      const raw = input.value.trim().replace(/%\s*$/, '').trim();
      if (!/^\d+(?:\.\d+)?$/.test(raw) || !Number.isFinite(Number(raw))) {
        showError('Enter a numeric scale value, for example 125 or 125%.');
      } else setLibraryScale(Number(raw));
    }
    const label = document.createElement('span');
    label.id = 'scale-value';
    label.className = 'scale-value-button';
    label.setAttribute('role', 'button');
    label.tabIndex = 0;
    label.textContent = `${library.scale}%`;
    label.title = 'Click to edit scale';
    label.setAttribute('aria-label', 'Edit scale');
    label.addEventListener('click', editLibraryScale);
    label.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); editLibraryScale(); } });
    input.replaceWith(label);
    elements.scaleValue = label;
  };
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); finish(true); }
    if (event.key === 'Escape') { event.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true), { once: true });
  input.focus();
  input.select();
}

function renderUploadTile(groupId = null) {
  const button = createElement('button', `upload-tile${library.view === 'rows' ? ' upload-tile-row' : ''}`);
  button.type = 'button';
  button.addEventListener('click', () => openFilePicker(groupId));
  const mark = createElement('span', 'upload-tile-mark', '+');
  button.append(mark, createElement('span', 'upload-tile-label', i18n.t('home.openFiles')));
  return button;
}

function showTestContextMenu(event, testId) {
  event.preventDefault();
  contextTestId = testId;
  const test = getTestById(testId);
  const pin = elements.contextMenu.querySelector('[data-context-action="pin"]');
  pin.textContent = test?.pinned ? i18n.t('context.unpin') : i18n.t('context.pin');
  groupTargets.hidden = true;
  const menuWidth = 170;
  elements.contextMenu.hidden = false;
  const menuHeight = elements.contextMenu.offsetHeight || 150;
  elements.contextMenu.style.left = `${Math.max(6, Math.min(event.clientX, window.innerWidth - menuWidth - 6))}px`;
  elements.contextMenu.style.top = `${Math.max(6, Math.min(event.clientY, window.innerHeight - menuHeight - 6))}px`;
}

const groupTargets = document.querySelector('#group-targets');
const moveMenu = groupTargets.parentElement;
function showGroupTargets() {
  const test = getTestById(contextTestId);
  if (!test) return;
  normalizeTestGroups();
  groupTargets.replaceChildren();
  for (const id of library.groupOrder) {
    const target = id === '__default__' ? null : id;
    const button = createElement('button', '', target ? library.groups.find(group => group.id === id).title : 'Recents');
    button.disabled = (test.groupId || null) === target;
    button.onclick = () => {
      test.groupId = target;
      closeTestContextMenu();
      saveLibrary();
      renderLibrary(false);
    };
    groupTargets.append(button);
  }
  groupTargets.hidden = false;
  const rect = moveMenu.getBoundingClientRect();
  const width = groupTargets.offsetWidth;
  groupTargets.style.left = Math.max(0, rect.right + width > innerWidth ? rect.left - width + 1 : rect.right - 1) + 'px';
  groupTargets.style.top = Math.max(0, Math.min(rect.top - 4, innerHeight - groupTargets.offsetHeight)) + 'px';
}
moveMenu.addEventListener('pointerenter', event => {
  if (event.pointerType === 'mouse') showGroupTargets();
});
moveMenu.addEventListener('pointerleave', event => {
  if (event.pointerType === 'mouse') groupTargets.hidden = true;
});

function closeTestContextMenu() {
  elements.contextMenu.hidden = true;
  contextTestId = null;
}

function handleTestContextAction(action) {
  if (action === 'move-group') {
    showGroupTargets();
    groupTargets.querySelector('button:enabled')?.focus();
    return;
  }
  const test = getTestById(contextTestId);
  closeTestContextMenu();
  if (!test) return;
  if (action === 'edit') { openCsvEditorForTest(test.id); return; }
  if (action === 'pin') {
    test.pinned = !test.pinned;
    saveLibrary();
    renderLibrary();
  } else if (action === 'rename') {
    const nextName = window.prompt(i18n.t('context.renamePrompt'), test.title || '');
    if (nextName === null) return;
    const cleanName = nextName.trim();
    if (!cleanName) return showError(i18n.t('context.renameEmpty'));
    test.title = cleanName.slice(0, 160);
    saveLibrary();
    renderLibrary();
  } else if (action === 'delete') {
    if (!window.confirm(`Delete “${test.title}” from Tests?`)) return;
    library.tests = library.tests.filter((entry) => entry.id !== test.id);
    if (currentRun?.testId === test.id) currentRun = null;
    if (library.activeRun?.testId === test.id) library.activeRun = null;
    if (library.sessions) delete library.sessions[test.id];
    saveLibrary();
    renderLibrary();
  } else if (action === 'export') {
    exportSingleTest(test);
  }
}

function serializeTestCsv(test) {
  return serializeQuestionsToCsv(test.questions);
}

function exportSingleTest(test) {
  const safeName = String(test.title || 'test').replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 100) || 'test';
  downloadBlob(`${safeName}.csv`, new Blob([serializeTestCsv(test)], { type: 'text/csv;charset=utf-8' }));
}

function normalizeTestGroups() {
  library.groups = Array.isArray(library.groups) ? library.groups : [];
  library.groups = library.groups.filter((group) => group && typeof group.id === 'string' && group.id !== '__default__' && typeof group.title === 'string');
  const known = new Set(library.groups.map((group) => group.id));
  library.tests.forEach((test) => { if (test.groupId && !known.has(test.groupId)) test.groupId = null; });
  const keys = ['__default__', ...library.groups.map((group) => group.id)];
  known.add('__default__');
  const saved = Array.isArray(library.groupOrder) ? library.groupOrder.filter(id => known.has(id)) : [];
  library.groupOrder = [...new Set([...saved, ...keys])];
}

function addEntryMenu(entry, open) {
  const more = createElement('button', 'entry-menu', '•••');
  more.type = 'button';
  more.setAttribute('aria-label', i18n.t('context.more'));
  more.setAttribute('aria-haspopup', 'menu');
  more.onclick = event => {
    event.stopPropagation();
    const rect = more.getBoundingClientRect();
    open({ clientX: rect.left, clientY: rect.bottom, preventDefault() {} });
  };
  entry.append(more);
}

function createTestEntry(test) {
  const entry = createElement('button', `test-entry${test.pinned ? ' is-pinned' : ''}`);
  entry.type = 'button';
  entry.addEventListener('click', () => openTestSetup(test.id));
  entry.addEventListener('contextmenu', (event) => showTestContextMenu(event, test.id));
  const thumb = createElement('span', 'test-entry-thumb');
  const image = document.createElement('img');
  image.src = 'assets/images/document.png'; image.alt = ''; image.loading = 'lazy'; thumb.append(image);
  const copy = createElement('span', 'test-entry-copy');
  copy.append(createElement('span', 'test-entry-title', test.title || i18n.t('library.untitled')));
  copy.append(createElement('span', 'test-entry-meta', i18n.t('library.questionCount', { count: test.questions.length })));
  entry.append(thumb, copy);
  if (test.pinned) { const pin = createElement('span', 'test-entry-pin'); pin.append(makeSvgIcon('pin')); entry.append(pin); }
  entry.append(createElement('span', 'test-entry-arrow', '›'));
  const tile = createElement('div', 'test-tile');
  tile.append(entry);
  addEntryMenu(tile, event => showTestContextMenu(event, test.id));
  return tile;
}

function makeLucideToolbarIcon(kind) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const attributes = {
    xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24',
    fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round',
    'stroke-linejoin': 'round', class: `lucide lucide-${kind === 'sun' ? 'sun-medium' : kind} preview-icon`,
    'aria-hidden': 'true',
  };
  Object.entries(attributes).forEach(([name, value]) => svg.setAttribute(name, value));
  const appendPath = (d) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
  };
  if (kind === 'menu') {
    appendPath('M4 5h16'); appendPath('M4 12h16'); appendPath('M4 19h16');
  } else if (kind === 'folder') {
    appendPath('M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z');
  } else if (kind === 'moon') {
    appendPath('M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401');
  } else if (kind === 'sun') {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', '12'); circle.setAttribute('cy', '12'); circle.setAttribute('r', '4');
    svg.append(circle);
    appendPath('M12 3v1'); appendPath('M12 20v1'); appendPath('M3 12h1'); appendPath('M20 12h1');
    appendPath('m18.364 5.636-.707.707'); appendPath('m6.343 17.657-.707.707');
    appendPath('m5.636 5.636.707.707'); appendPath('m17.657 17.657-.707-.707');
  }
  return svg;
}

function createGroupSortHandle(label) {
  const handle = createElement('button', 'group-sort-handle');
  handle.type = 'button';
  handle.title = `Drag to reorder ${label}`;
  handle.setAttribute('aria-label', `Drag to reorder ${label}`);
  handle.append(makeLucideToolbarIcon('menu'));
  return handle;
}

const sortMenu = document.querySelector('#sort-menu');
let sortAnchor;
function closeSort() {
  sortMenu.hidden = true;
  sortAnchor?.setAttribute('aria-expanded', 'false');
}
function sortMode(area) {
  return settings.files?.[area + 'Sort'] || (area === 'tests' ? 'new' : 'name');
}
function compareItems(area) {
  const mode = sortMode(area);
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  return (a, b) => {
    const name = collator.compare(a.title ?? displayName(a), b.title ?? displayName(b));
    switch (mode) {
      case 'name': return name;
      case 'reverse': return -name;
      case 'size': return b.size - a.size || name;
      case 'count': return b.questions.length - a.questions.length || name;
      default: return ((a.createdAt || 0) - (b.createdAt || 0)) * (mode === 'old' ? 1 : -1) || name;
    }
  };
}
for (const area of ['tests', 'storage']) {
  const trigger = document.getElementById(area + '-filter');
  trigger.onclick = () => {
    if (!sortMenu.hidden && sortAnchor === trigger) return closeSort();
    closeSort();
    sortAnchor = trigger;
    trigger.setAttribute('aria-expanded', 'true');
    sortMenu.replaceChildren();
    for (const key of ['new', 'old', 'name', 'reverse', area === 'tests' ? 'count' : 'size']) {
      const button = createElement('button', '', i18n.t('sort.' + key));
      button.classList.toggle('chosen', sortMode(area) === key);
      button.onclick = () => {
        settings.files[area + 'Sort'] = key;
        saveSettings();
        closeSort();
        if (area === 'tests') renderLibrary(false);
        else renderStorage();
      };
      sortMenu.append(button);
    }
    const box = trigger.getBoundingClientRect();
    sortMenu.hidden = false;
    sortMenu.style.left = Math.min(box.left, innerWidth - sortMenu.offsetWidth) + 'px';
    sortMenu.style.top = box.bottom + 3 + 'px';
  };
}
document.addEventListener('pointerdown', event => {
  if (!sortMenu.contains(event.target) && !sortAnchor?.contains(event.target)) closeSort();
});

function renderLibrary(show = true) {
  if (show) showScreen('library');
  normalizeTestGroups();
  elements.testCollection.replaceChildren();
  setView(library.view || 'grid');
  setLibraryScale(library.scale || 100);
  document.querySelector('#tests-apply').hidden = !isSortingGroups;
  document.querySelector('#tests-filter').hidden = isSortingGroups;
  elements.groupsSortToggle?.classList.toggle('is-active', isSortingGroups);
  elements.groupsSortToggle?.setAttribute('aria-pressed', String(isSortingGroups));
  elements.testCollection.classList.toggle('is-sorting', isSortingGroups);
  elements.groupCreateButton.hidden = isSortingGroups;
  elements.groupsSortToggle.closest('.library-controls').classList.toggle('ordering', isSortingGroups);

  const groupMap = new Map([['__default__', { id: '__default__', title: 'Recents' }], ...library.groups.map((group) => [group.id, group])]);
  const grouped = new Map();
  if (!isSortingGroups) {
    const compare = compareItems('tests');
    for (const test of library.tests) {
      if (formatOf(test.questions) !== DEFAULT) continue;
      const id = test.groupId || '__default__';
      if (!grouped.has(id)) grouped.set(id, []);
      grouped.get(id).push(test);
    }
    for (const tests of grouped.values()) {
      tests.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || compare(a, b));
    }
  }
  const fragment = document.createDocumentFragment();
  library.groupOrder.forEach((groupId) => {
    const group = groupMap.get(groupId);
    if (!group || pendingGroupDeletes.has(groupId)) return;
    const section = createElement('section', `test-group test-group-${groupId === '__default__' ? 'default' : 'custom'}`);
    section.dataset.groupId = groupId;
    const heading = createElement('h2', 'test-group-heading');
    if (isSortingGroups) {
      const handle = createGroupSortHandle(group.title);
      heading.append(handle);
      bindReorder(section, { vertical: true });
    }
    heading.append(createElement('span', 'test-group-title', group.title));
    if (isSortingGroups && groupId !== '__default__') {
      const remove = createElement('button', 'remove-group', '×');
      remove.type = 'button';
      remove.title = i18n.t('groups.remove', { name: group.title });
      remove.setAttribute('aria-label', remove.title);
      remove.onpointerdown = event => event.stopPropagation();
      remove.onclick = () => {
        pendingGroupDeletes.add(groupId);
        section.remove();
        document.querySelector('#tests-apply').focus({ preventScroll: true });
      };
      heading.append(remove);
    }
    if (isSortingGroups || groupId !== '__default__' || groupId !== library.groupOrder[0]) section.append(heading);
    if (!isSortingGroups) {
      const collection = createElement('div', `test-group-collection ${library.view}-view`);
      collection.append(renderUploadTile(groupId === '__default__' ? null : groupId));
      for (const test of grouped.get(groupId) || []) collection.append(createTestEntry(test));
      section.append(collection);
    }
    fragment.append(section);
  });
  elements.testCollection.append(fragment);
  renderHomeContributions();
  renderWorkspaceTabs();
}

function createTestGroup() {
  const title = window.prompt('Enter a name for the new test group:');
  if (title === null) return;
  const clean = title.trim().slice(0, 80);
  if (!clean) return showError('A group name cannot be empty.');
  const group = { id: makeId(), title: clean, createdAt: Date.now() };
  library.groups.push(group);
  library.groupOrder = [...(library.groupOrder || ['__default__']), group.id];
  saveLibrary();
  renderLibrary(false);
}

function openLibrary(clearRun = true) {
  screenHistory.length = 0;
  if (currentRun && !currentRun.completed) saveCurrentRun();
  if (autoAdvanceTimer) window.clearTimeout(autoAdvanceTimer);
  if (transitionTimer) window.clearTimeout(transitionTimer);
  autoAdvanceTimer = null;
  transitionTimer = null;
  isTransitioning = false;
  hideCountdown();
  if (clearRun) {
    currentRun = null;
    library.activeRun = null;
    saveLibrary();
  }
  selectedTestId = null;
  renderLibrary();
}

function savedTestRun(testId) {
  const run = library.sessions?.[testId];
  if (!run || run.completed || !Array.isArray(run.order)) return null;
  return run;
}

function runCompletionPercent(run, questionCount) {
  return runProgressPercent(run, questionCount);
}

function openTestSetup(testId) {
  screenHistory.length = 0;
  activeWorkspaceTab = null;
  const test = getTestById(testId);
  if (!test) return;
  selectedTestId = testId;
  const previousRun = savedTestRun(testId);
  preferredOrder = previousRun?.mode === 'shuffle' ? 'shuffle' : 'csv';
  document.querySelector(`input[name="question-order"][value="${preferredOrder}"]`).checked = true;
  elements.orderCsvLabel.classList.toggle('is-selected', preferredOrder === 'csv');
  elements.orderShuffleLabel.classList.toggle('is-selected', preferredOrder === 'shuffle');
  elements.setupTitle.textContent = test.title || i18n.t('library.untitled');
  elements.setupCountLabel.textContent = i18n.t('setup.questions', { count: test.questions.length });
  const progress = runCompletionPercent(previousRun, test.questions.length);
  elements.setupProgress.hidden = !previousRun;
  elements.setupProgressValue.textContent = `${progress}%`;
  elements.setupProgressFill.style.width = `${progress}%`;
  elements.startTest.textContent = previousRun ? 'Resume test' : i18n.t('setup.start');
  showScreen('setup');
}

function shuffleIndexes(length) {
  const indexes = Array.from({ length }, (_, index) => index);
  for (let index = length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [indexes[index], indexes[swapIndex]] = [indexes[swapIndex], indexes[index]];
  }
  return indexes;
}

function startTest() {
  screenHistory.length = 0;

  const test = getTestById(selectedTestId);
  if (!test) return;
  const savedRun = savedTestRun(test.id);
  if (savedRun && savedRun.order.length === test.questions.length && (savedRun.mode || 'csv') === preferredOrder) {
    currentRun = savedRun;
    preferredOrder = currentRun.mode || preferredOrder;
  } else {
    const order = preferredOrder === 'shuffle' ? shuffleIndexes(test.questions.length) : Array.from({ length: test.questions.length }, (_, index) => index);
    currentRun = { testId: test.id, mode: preferredOrder, order, position: 0, maxPosition: 0, answers: {}, checked: {}, completed: false };
  }
  library.sessions = library.sessions || {};
  library.sessions[test.id] = structuredClone(currentRun);
  library.activeRun = currentRun;
  saveLibrary();
  showScreen('test');
  renderCurrentQuestion(true);
  publishEvent('test:started', { testId: test.id, questionCount: test.questions.length });
}

function currentTest() {
  return currentRun ? getTestById(currentRun.testId) : null;
}

function currentQuestionIndex() {
  return currentRun.order[currentRun.position];
}

function selectedAnswers(questionIndex) {
  const answers = currentRun.answers[questionIndex];
  return Array.isArray(answers) ? answers : [];
}

function questionIsCorrect(questionIndex) {
  const test = currentTest();
  return Boolean(test && scoreQuestionSelection(test.questions[questionIndex], selectedAnswers(questionIndex)) === 1);
}

function writeQuestionText(node, value) {
  node.classList.add('markdown-content');
  renderMarkdown(node, value, { latex: true });
  queueMicrotask(() => hydrateMarkdownImages(node));
}

function saveCurrentRun() {
  if (!currentRun) return;
  if (!Number.isInteger(currentRun.maxPosition)) currentRun.maxPosition = Number.isInteger(currentRun.position) ? currentRun.position : 0;
  library.sessions = library.sessions || {};
  library.sessions[currentRun.testId] = structuredClone(currentRun);
  library.activeRun = currentRun;
  saveLibrary();
}

function hideCountdown() {
  elements.countdownTrack.hidden = true;
  elements.countdownFill.style.animation = 'none';
  elements.countdownFill.style.transform = 'translateX(0)';
}

function showCountdown(duration) {
  elements.countdownTrack.hidden = false;
  elements.countdownFill.style.animation = 'none';
  void elements.countdownFill.offsetWidth;
  elements.countdownFill.style.animation = `countdown-drain ${duration}ms linear forwards`;
}

function makeSvgIcon(kind) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('width', '24');
  svg.setAttribute('height', '24');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('class', kind === 'check' ? 'lucide lucide-check preview-icon' : 'lucide preview-icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', kind === 'check' ? 'M20 6 9 17l-5-5' : kind === 'cross' ? 'M6 6 18 18M18 6 6 18' : kind === 'pin' ? 'M8 4h8l-1 6 3 3v2h-5v5h-2v-5H6v-2l3-3z' : kind === 'bookmark-plus' ? 'M6 4h12v16l-6-4-6 4zM12 7v6M9 10h6' : 'M21 12H4m8-7-7 7 7 7');
  svg.append(path);
  return svg;
}

function createOption(question, questionIndex, option) {
  const isMultiple = question.type === 'multiple_choice';
  const selected = selectedAnswers(questionIndex).some((value) => exactKey(value) === exactKey(option));
  const isChecked = Boolean(currentRun.checked[questionIndex]);
  const correctOption = question.answers.some((value) => exactKey(value) === exactKey(option));
  const button = createElement('button', 'answer-option');
  button.type = 'button';
  button.setAttribute('aria-pressed', String(selected));
  if (selected) button.classList.add('is-selected');
  if (isChecked) {
    if (correctOption) button.classList.add('is-correct');
    if (selected && !correctOption) button.classList.add('is-wrong');
    button.disabled = true;
  }
  const label = createElement('span', 'option-label markdown-content');
  renderMarkdown(label, option, { latex: isRendererEnabled('latex') });
  button.append(label);
  queueMicrotask(() => hydrateMarkdownImages(label));
  if (isChecked && (correctOption || (selected && !correctOption))) {
    const icon = createElement('span', `option-state-icon ${correctOption ? 'is-correct' : 'is-wrong'}`);
    icon.append(makeSvgIcon(correctOption ? 'check' : 'cross'));
    button.append(icon);
  }
  button.addEventListener('click', () => {
    if (isTransitioning || currentRun.checked[questionIndex]) return;
    if (isMultiple) {
      const selectedNow = selectedAnswers(questionIndex);
      const exists = selectedNow.some((value) => exactKey(value) === exactKey(option));
      currentRun.answers[questionIndex] = exists
        ? selectedNow.filter((value) => exactKey(value) !== exactKey(option))
        : [...selectedNow, option];
      saveCurrentRun();
      refreshAnswerOptionStyles(questionIndex);
      return;
    }
    currentRun.answers[questionIndex] = [option];
    currentRun.checked[questionIndex] = true;
    saveCurrentRun();
    refreshAnswerOptionStyles(questionIndex);
    const correct = questionIsCorrect(questionIndex);
    animateAnswerFeedback(correct);
    publishEvent('question:answered', { testId: currentRun.testId, questionIndex, correct, selected: [option] });
    if (settings.questions.automaticNext) scheduleAdvance(correct ? 300 : settings.questions.autoNextDelay * 1000, !correct);
  });
  return button;
}

function refreshAnswerOptionStyles(questionIndex) {
  const question = currentTest()?.questions[questionIndex];
  if (!question) return;
  const isChecked = Boolean(currentRun?.checked?.[questionIndex]);
  const selectedValues = selectedAnswers(questionIndex).map(exactKey);
  [...elements.answerOptions.querySelectorAll('.answer-option')].forEach((button, index) => {
    const option = question.options[index];
    if (option === undefined) return;
    const selected = selectedValues.includes(exactKey(option));
    const correctOption = question.answers.some((answer) => exactKey(answer) === exactKey(option));
    button.classList.toggle('is-selected', selected);
    button.classList.toggle('is-correct', isChecked && correctOption);
    button.classList.toggle('is-wrong', isChecked && selected && !correctOption);
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = isChecked;
    let icon = button.querySelector('.option-state-icon');
    if (isChecked && (correctOption || (selected && !correctOption))) {
      if (!icon) { icon = createElement('span', `option-state-icon ${correctOption ? 'is-correct' : 'is-wrong'}`); button.append(icon); }
      icon.className = `option-state-icon ${correctOption ? 'is-correct' : 'is-wrong'}`;
      icon.replaceChildren(makeSvgIcon(correctOption ? 'check' : 'cross'));
    } else if (icon) icon.remove();
  });
}

function animateAnswerFeedback(correct) {
  const panel = elements.questionPanel;
  panel.classList.remove('is-shake', 'is-correct-pulse');
  if (correct) {
    panel.classList.remove('is-incorrect'); panel.classList.add('is-correct');
    void panel.offsetWidth; panel.classList.add('is-correct-pulse');
    return;
  }
  panel.classList.remove('is-correct'); panel.classList.add('is-incorrect');
  void panel.offsetWidth; panel.classList.add('is-shake');
  panel.addEventListener('animationend', () => panel.classList.remove('is-shake'), { once: true });
}

async function hydrateMarkdownImages(container) {
  const images = [...container.querySelectorAll('img[data-asset-id], img[data-storage-name]')];
  for (const image of images) {
    const assetId = image.dataset.assetId;
    const storageName = image.dataset.storageName;
    if ((!assetId && !storageName) || !image.isConnected) continue;
    const cacheKey = assetId ? `asset:${assetId}` : `storage:${storageName}`;
    try {
      let url = questionImageUrls.get(cacheKey);
      if (!url) {
        const record = assetId
          ? await storeGet('assets', `${QUESTION_IMAGE_PREFIX}${assetId}`)
          : await storeGet('files', storageName);
        if (!record?.blob) throw new Error('Image file is missing from local Storage.');
        url = URL.createObjectURL(record.blob);
        questionImageUrls.set(cacheKey, url);
      }
      if (image.isConnected) image.src = url;
    } catch (error) {
      if (image.isConnected) { image.alt = image.alt || 'Image unavailable'; image.title = error.message; }
    }
  }
}

function setQuestionCardTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  elements.questionPanel.dataset.questionTheme = normalized;
  if (!elements.questionThemeToggle) return;
  const dark = normalized === 'dark';
  elements.questionThemeToggle.replaceChildren(makeLucideToolbarIcon(dark ? 'sun' : 'moon'));
  elements.questionThemeToggle.setAttribute('aria-label', dark ? 'Switch to light question card' : 'Switch to dark question card');
  elements.questionThemeToggle.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
}

function renderCurrentQuestion(isFirstRender = false, direction = 'next', animate = false) {
  const test = currentTest();
  if (!test || !currentRun) return;
  const questionIndex = currentQuestionIndex();
  const question = test.questions[questionIndex];
  const position = currentRun.position;
  const total = currentRun.order.length;
  const isChecked = Boolean(currentRun.checked[questionIndex]);
  const correct = isChecked && questionIsCorrect(questionIndex);

  setQuestionCardTheme(settings.appearance.theme);
  elements.testProgressCopy.textContent = `${position + 1} of ${total}`;
  elements.progressFill.style.width = `${runProgressPercent(currentRun, total)}%`;
  renderMarkdown(elements.questionPrompt, question.question, { latex: isRendererEnabled('latex') });
  void hydrateMarkdownImages(elements.questionPrompt);
  elements.answerOptions.replaceChildren();
  elements.questionPanel.style.setProperty('--option-height', `${question.options.length * 56}px`);
  question.options.forEach(option => elements.answerOptions.append(createOption(question, questionIndex, option)));

  renderQuestionExtensionActions();
  elements.questionPanel.classList.remove('is-correct', 'is-incorrect', 'is-correct-pulse');
  elements.questionPanelContent.classList.remove('is-leaving-next', 'is-leaving-back', 'is-entering', 'is-entering-back');
  if (isChecked) elements.questionPanel.classList.add(correct ? 'is-correct' : 'is-incorrect');
  if (isChecked && correct && !isFirstRender) {
    void elements.questionPanel.offsetWidth;
    elements.questionPanel.classList.add('is-correct-pulse');
  }

  elements.questionBack.disabled = position === 0 || isTransitioning || Boolean(autoAdvanceTimer);
  elements.questionNext.disabled = isTransitioning || Boolean(autoAdvanceTimer);
  const hasSelection = selectedAnswers(questionIndex).length > 0;
  if (question.type !== 'single_choice' && !isChecked && hasSelection) {
    elements.questionNext.textContent = i18n.t('runner.checkNext');
  } else {
    elements.questionNext.textContent = position === total - 1 ? i18n.t('runner.finish') : i18n.t('runner.next');
  }
  elements.questionNext.classList.toggle('is-finish', position === total - 1);

  if (!autoAdvanceTimer) hideCountdown();
  if (!isFirstRender && animate) elements.questionPanelContent.classList.add(direction === 'back' ? 'is-entering-back' : 'is-entering');
  showScreen('test');
}

function scheduleAdvance(delay, showBar = false) {
  if (autoAdvanceTimer) window.clearTimeout(autoAdvanceTimer);
  isTransitioning = true;
  elements.questionBack.disabled = true;
  elements.questionNext.disabled = true;
  if (showBar) showCountdown(delay);
  autoAdvanceTimer = window.setTimeout(() => {
    autoAdvanceTimer = null;
    isTransitioning = false;
    hideCountdown();
    moveNext(true);
  }, delay);
}

function resumePendingAutoAdvance() {
  if (!settings.questions.automaticNext || !currentRun || currentRun.completed || autoAdvanceTimer || isTransitioning) return;
  const questionIndex = currentQuestionIndex();
  if (!currentRun.checked[questionIndex]) return;
  const correct = questionIsCorrect(questionIndex);
  scheduleAdvance(correct ? 300 : settings.questions.autoNextDelay * 1000, !correct);
}

function navigateTo(position, direction) {
  if (!currentRun || isTransitioning) return;
  if (position < 0 || position >= currentRun.order.length) return;
  if (mobileRunner.matches || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    commitPosition(position, direction, false);
    if (mobileRunner.matches) window.scrollTo(0, 0);
    return;
  }
  const content = elements.questionPanelContent;
  content.classList.remove('is-entering', 'is-entering-back');
  content.classList.add(direction === 'back' ? 'is-leaving-back' : 'is-leaving-next');
  isTransitioning = true;
  elements.questionBack.disabled = true;
  elements.questionNext.disabled = true;
  transitionTimer = window.setTimeout(() => {
    transitionTimer = null;
    commitPosition(position, direction, true);
  }, TRANSITION_MS);
}

function commitPosition(position, direction, animate) {
  currentRun.position = position;
  currentRun.maxPosition = Math.max(Number.isInteger(currentRun.maxPosition) ? currentRun.maxPosition : 0, position);
  isTransitioning = false;
  saveCurrentRun();
  renderCurrentQuestion(false, direction, animate);
}

function moveNext(fromAutoAdvance = false) {
  if (!currentRun || (isTransitioning && !fromAutoAdvance)) return;
  const nextPosition = currentRun.position + 1;
  if (nextPosition >= currentRun.order.length) completeTest();
  else navigateTo(nextPosition, 'next');
}

function moveBack() {
  if (!currentRun || isTransitioning || currentRun.position === 0) return;
  if (autoAdvanceTimer) {
    window.clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
    isTransitioning = false;
    hideCountdown();
  }
  navigateTo(currentRun.position - 1, 'back');
}

function onNextClick() {
  if (!currentRun || isTransitioning || autoAdvanceTimer) return;
  const test = currentTest();
  const questionIndex = currentQuestionIndex();
  const question = test.questions[questionIndex];
  const selected = selectedAnswers(questionIndex);
  if (question.type !== 'single_choice' && !currentRun.checked[questionIndex] && selected.length) {
    currentRun.checked[questionIndex] = true;
    saveCurrentRun();
    refreshAnswerOptionStyles(questionIndex);
    const correct = questionIsCorrect(questionIndex);
    animateAnswerFeedback(correct);
    publishEvent('question:answered', { testId: currentRun.testId, questionIndex, correct, selected: [...selected] });
    if (settings.questions.automaticNext) scheduleAdvance(correct ? 300 : settings.questions.autoNextDelay * 1000, !correct);
    return;
  }
  if (question.type !== 'single_choice' && !currentRun.checked[questionIndex] && !selected.length) {
    // An unanswered question can be skipped with the navigation button.
    moveNext();
    return;
  }
  moveNext();
}

function questionScore(questionIndex) {
  const test = currentTest();
  if (!test || !currentRun?.checked?.[questionIndex]) return 0;
  return scoreQuestionSelection(test.questions[questionIndex], selectedAnswers(questionIndex));
}

function runScore() {
  if (!currentRun) return { points: 0, total: 0, correct: 0, incorrect: 0, unanswered: 0, partial: 0 };
  const test = currentTest();
  const total = test?.questions.length || 0;
  let tenths = 0;
  let correct = 0;
  let incorrect = 0;
  let unanswered = 0;
  let partial = 0;
  test?.questions.forEach((question, index) => {
    const status = answerStatus(index);
    if (status === 'correct') correct += 1;
    else if (status === 'incorrect') incorrect += 1;
    else if (status === 'unanswered') unanswered += 1;
    else if (status === 'partial') partial += 1;
    tenths += Math.round(questionScore(index) * 10);
  });
  // Integer tenths avoid floating-point accumulation and cannot exceed one point per question.
  const points = Math.min(total * 10, tenths) / 10;
  return { points, total, correct, incorrect, unanswered, partial };
}

function answerStatus(questionIndex) {
  if (!currentRun?.checked?.[questionIndex]) return 'unanswered';
  if (questionIsCorrect(questionIndex)) return 'correct';
  const question = currentTest()?.questions[questionIndex];
  if (question?.type === 'multiple_choice') {
    const selected = selectedAnswers(questionIndex).map(exactKey);
    const hasCorrectSelection = selected.some((value) => question.answers.some((answer) => exactKey(answer) === value));
    if (hasCorrectSelection) return 'partial';
  }
  return 'incorrect';
}

function renderAnswerSheet() {
  if (!elements.answerSheetGrid || !currentRun) return;
  const test = currentTest();
  if (!test) return;
  const stats = runScore();
  const answered = stats.total - stats.unanswered;
  elements.answerSheetCount.textContent = `${answered} of ${stats.total}`;
  elements.answerSheetCorrect.textContent = String(stats.correct);
  elements.answerSheetIncorrect.textContent = String(stats.incorrect);
  elements.answerSheetUnanswered.textContent = String(stats.unanswered);
  elements.answerSheetGrid.replaceChildren();
  currentRun.order.forEach((questionIndex, position) => {
    const button = createElement('button', `answer-sheet-cell is-${answerStatus(questionIndex)}`, String(position + 1));
    button.type = 'button';
    button.setAttribute('aria-label', `Question ${position + 1}: ${answerStatus(questionIndex)}`);
    button.classList.toggle('is-current', position === currentRun.position);
    button.addEventListener('click', () => {
      closeAnswerSheet(false);
      if (autoAdvanceTimer) {
        window.clearTimeout(autoAdvanceTimer);
        autoAdvanceTimer = null;
      }
      isTransitioning = false;
      hideCountdown();
      if (position === currentRun.position) {
        renderCurrentQuestion(true);
      } else {
        navigateTo(position, position < currentRun.position ? 'back' : 'next');
      }
    });
    elements.answerSheetGrid.append(button);
  });
}

function openAnswerSheet() {
  if (!currentRun) return;
  answerSheetPausedAutoAdvance = Boolean(autoAdvanceTimer);
  if (autoAdvanceTimer) {
    window.clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
    isTransitioning = false;
    hideCountdown();
  }
  if (transitionTimer) {
    window.clearTimeout(transitionTimer);
    transitionTimer = null;
    isTransitioning = false;
    elements.questionPanelContent.classList.remove('is-leaving-next', 'is-leaving-back');
  }
  renderAnswerSheet();
  elements.answerSheetBackdrop.hidden = false;
  elements.questionBack.disabled = currentRun.position === 0;
  elements.questionNext.disabled = false;
  elements.answerSheetClose.focus();
}

function closeAnswerSheet(resumeAutoAdvance = true) {
  const shouldResume = answerSheetPausedAutoAdvance;
  answerSheetPausedAutoAdvance = false;
  elements.answerSheetBackdrop.hidden = true;
  if (!elements.testScreen.hidden && currentRun && !currentRun.completed) {
    elements.questionBack.disabled = currentRun.position === 0;
    elements.questionNext.disabled = false;
    if (resumeAutoAdvance && shouldResume) resumePendingAutoAdvance();
  }
}

function formatPoints(value) {
  const rounded = Math.round((Number(value) + Number.EPSILON) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(/\.0$/, '');
}

function resultDetailText(test, stats, percent) {
  const hasMultipleChoice = test.questions.some(question => question.type === 'multiple_choice');
  return hasMultipleChoice
    ? `${percent}% · ${stats.correct} fully correct · ${stats.partial} partial`
    : `${percent}% · ${stats.correct} correct`;
}

function completeTest() {
  screenHistory.length = 0;
  if (autoAdvanceTimer) window.clearTimeout(autoAdvanceTimer);
  autoAdvanceTimer = null;
  isTransitioning = false;
  hideCountdown();
  currentRun.completed = true;
  currentRun.position = Math.max(0, currentRun.order.length - 1);
  currentRun.maxPosition = currentRun.order.length;
  saveCurrentRun();
  elements.progressFill.style.width = '100%';
  currentRun.maxPosition = currentRun.order.length;
  const stats = runScore();
  const percent = stats.total ? Math.round((stats.points / stats.total) * 100) : 0;
  elements.resultSubtitle.textContent = currentTest().title;
  elements.resultNumber.textContent = `${formatPoints(stats.points)} / ${stats.total}`;
  elements.resultDetail.textContent = resultDetailText(currentTest(), stats, percent);
  renderResultExtensionActions();
  showScreen('result');
  const outcome = currentTest().questions.map((question, index) => ({ index, status: answerStatus(index), selected: selectedAnswers(index) }));
  publishEvent('test:completed', { testId: currentRun.testId, ...stats, percent, questionResults: outcome });
}

function retryTest() {
  if (!currentRun) return;
  const testId = currentRun.testId;
  const mode = currentRun.mode;
  selectedTestId = testId;
  preferredOrder = mode;
  const test = getTestById(testId);
  currentRun = {
    testId, mode,
    order: mode === 'shuffle' ? shuffleIndexes(test.questions.length) : Array.from({ length: test.questions.length }, (_, index) => index),
    position: 0, maxPosition: 0, answers: {}, checked: {}, completed: false,
  };
  saveCurrentRun();
  showScreen('test');
  renderCurrentQuestion(true);
}

function addImportedTest(fileName, questions, titleOverride = null, sourceFileName = fileName, groupId = null) {
  const title = (titleOverride || fileName.replace(/\.(csv|txt)$/i, '')).trim() || i18n.t('library.untitled');
  const test = { id: makeId(), title, fileName, sourceFileName, questions, createdAt: Date.now(), groupId };
  library.tests.unshift(test);
  return test;
}

async function importPackage(file, parentId = null) {
  const stored = await storeGetAll('files');
  const names = new Set(stored.flatMap(f => [f.name, f.displayName]));
  const records = await unpackTest(file, name => {
    const unique = uniqueStorageName(name, names);
    names.add(unique);
    return unique;
  });
  const base = file.name.replace(/\.test\.zip$/i, '');
  const folders = new Set(stored.flatMap(f => [f.packageName, f.displayName]));
  for (let i = 2; folders.has(records.at(-1).packageName); i++) {
    records.at(-1).packageName = base + ' (' + i + ').test.zip';
  }
  records.at(-1).parentId = parentId;
  await addStorageFiles(records);
  for (const { name, mimeType, size } of records) publishEvent('storage:file-created', {name, mimeType, size});
  return records.at(-1);
}

async function importFiles(files, groupId = null) {
  const fileList = Array.from(files || []);
  if (!fileList.length) return;
  hideError();
  const failures = [];
  const warnings = new Set();
  const notices = [];
  let imported = 0;

  for (const original of fileList) {
    const packaged = /\.test\.zip$/i.test(original.name);
    if (original.size > MAX_FILE_SIZE * (packaged ? 3 : 1)) {
      failures.push(i18n.t(packaged ? 'error.packageTooLarge' : 'error.fileTooLarge', { name: original.name }));
      continue;
    }

    let file = original;
    try {
      const unpacked = packaged ? await importPackage(original) : null;
      if (unpacked) file = new File([unpacked.blob], unpacked.name, { type: 'text/csv' });
      const sourceText = await file.text();
      let parsed;
      try {
        parsed = buildQuestions(sourceText);
      } catch (error) {
        if (!settings.files?.inferTypes || !/\.csv$/i.test(file.name)) throw error;
        const stored = await saveStorageBlob(file.name, file);
        warnings.add(i18n.t('storage.rawCsv', { name: stored.name }));
        if (!storageIsPersistent()) warnings.add(i18n.t('storage.temporary'));
        continue;
      }
      let sourceFileName = null;
      try {
        const source = unpacked || await saveStorageBlob(file.name, new Blob([sourceText], { type: file.type || 'text/csv;charset=utf-8' }), { format: parsed.format });
        sourceFileName = source.name;
        if (!storageIsPersistent()) warnings.add(i18n.t('storage.temporary'));
      } catch (error) {
        console.warn('CSV source could not be stored.', error);
        warnings.add(i18n.t('storage.sourceFailed', { name: file.name }));
      }
      if (parsed.format !== DEFAULT) {
        if (sourceFileName) notices.push(i18n.t('storage.special', { name: sourceFileName }));
        continue;
      }
      const test = addImportedTest(file.name, parsed.questions, null, sourceFileName, groupId);
      imported += 1;
      publishEvent('test:imported', { id: test.id, title: test.title, questionCount: parsed.questions.length, sourceFileName });

      const details = [];
      if (parsed.warnings.length) details.push(`${parsed.warnings.length} normalization notice(s)`);
      if (parsed.skippedRows.length) {
        const examples = parsed.skippedRows.slice(0, 3).map((item) => item.message).join(' ');
        details.push(`${parsed.skippedRows.length} invalid row(s) skipped. ${examples}`);
      }
      if (details.length) notices.push(`${file.name}: imported ${parsed.questions.length} question(s); ${details.join('. ')}.`);
    } catch (error) {
      failures.push(i18n.t('error.importFailed', {
        name: file.name,
        message: error instanceof Error ? error.message : 'could not read this file.',
      }));
    }
  }

  if (!imported && (warnings.size || notices.length) && !elements.storageScreen.hidden) await renderStorage();
  if (imported) {
    library.activeRun = null;
    currentRun = null;
    if (!saveLibrary()) warnings.add(i18n.t('storage.unsaved'));
    renderLibrary(!elements.libraryScreen.hidden || !elements.emptyScreen.hidden);
    if (!elements.storageScreen.hidden) await renderStorage();
  }

  const message = [...warnings, ...notices, ...failures].join(' ');
  if (failures.length || warnings.size) showError(message);
  else if (notices.length) showExtensionNotice(message);
}

function openFilePicker(groupId = null) {
  closeMenus();
  activeImportGroupId = groupId;
  elements.fileInput.click();
}

function restoreActiveRun() {
  const run = library.activeRun;
  if (!run || !getTestById(run.testId)) return false;
  const test = getTestById(run.testId);
  if (!Array.isArray(run.order) || run.order.length !== test.questions.length || run.order.some((index) => !Number.isInteger(index) || !test.questions[index]) || new Set(run.order).size !== test.questions.length) return false;
  if (!run.completed && !isResumableRun(run, test)) return false;
  if (!Number.isInteger(run.maxPosition)) run.maxPosition = Number.isInteger(run.position) ? run.position : 0;
  if (!run.answers || typeof run.answers !== 'object') run.answers = {};
  if (!run.checked || typeof run.checked !== 'object') run.checked = {};
  if (!Number.isInteger(run.position) || run.position < 0 || run.position >= run.order.length) run.position = 0;
  currentRun = run;
  library.sessions = library.sessions || {};
  library.sessions[run.testId] = run;
  selectedTestId = run.testId;
  if (run.completed) {
    const stats = runScore();
    const percent = stats.total ? Math.round((stats.points / stats.total) * 100) : 0;
    elements.resultSubtitle.textContent = test.title;
    elements.resultNumber.textContent = `${formatPoints(stats.points)} / ${stats.total}`;
    elements.resultDetail.textContent = resultDetailText(test, stats, percent);
    renderResultExtensionActions();
    showScreen('result');
  } else {
    showScreen('test');
    renderCurrentQuestion(true);
    resumePendingAutoAdvance();
  }
  return true;
}

const storageObjectUrls = new Map();

function safeStorageFileName(value) {
  const cleaned = String(value || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^\.+/, '').trim().slice(0, 150);
  return cleaned || 'file';
}

function uniqueStorageName(filename, existingNames = new Set()) {
  const safe = safeStorageFileName(filename);
  if (!existingNames.has(safe)) return safe;
  const dot = safe.lastIndexOf('.');
  const base = dot > 0 ? safe.slice(0, dot) : safe;
  const ext = dot > 0 ? safe.slice(dot) : '';
  let index = 2;
  while (existingNames.has(`${base} (${index})${ext}`)) index += 1;
  return `${base} (${index})${ext}`;
}

async function convertImageToWebP(blob, filename) {
  const mime = String(blob.type || '').toLowerCase();
  const lowerName = String(filename || '').toLowerCase();
  if (!mime.startsWith('image/') || mime === 'image/webp' || mime === 'image/gif' || mime === 'image/svg+xml' || /\.(gif|svg|webp|avif)$/i.test(lowerName)) {
    return { blob, filename };
  }
  if (!('createImageBitmap' in window)) return { blob, filename };
  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) { bitmap.close?.(); return { blob, filename }; }
    context.drawImage(bitmap, 0, 0);
    bitmap.close?.();
    const converted = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88));
    if (!converted || converted.type !== 'image/webp') return { blob, filename };
    return { blob: converted, filename: `${filename.replace(/\.[^.]+$/, '')}.webp` };
  } catch (error) {
    console.warn('Image conversion to WebP failed; storing original file.', error);
    return { blob, filename };
  }
}

async function saveStorageBlob(filename, inputBlob, options = {}) {
  let name = safeStorageFileName(filename);
  let blob = inputBlob;
  ({ blob, filename: name } = await convertImageToWebP(blob, name));
  const files = await storeGetAll('files');
  const existing = new Set(files.flatMap(file => [file.name, file.displayName]));
  if (!options.overwrite) name = uniqueStorageName(name, existing);
  const record = { key: name, name, parentId:options.parentId, mimeType: blob.type || 'application/octet-stream', size: blob.size, blob, createdAt: Date.now() };
  if (classifyStoredFile(record) === 'csv' && blob.size <= MAX_FILE_SIZE) {
    try { record.format = options.format || buildQuestions(await blob.text()).format; }
    catch { /* Storage also accepts arbitrary spreadsheets. */ }
  }
  if (options.overwrite) {
    const previous = files.find(file => file.name === name);
    if (previous) Object.assign(record, { displayName:previous.displayName, parentId:previous.parentId });
    if (previous?.packageId) {
      const { packageId, packageName, archivePath, manifest } = previous;
      Object.assign(record, { packageId, packageName, archivePath, manifest });
    }
  }
  await storePut('files', record);
  publishEvent('storage:file-created', { name: record.name, mimeType: record.mimeType, size: record.size });
  return record;
}

async function importStorageFiles(files) {
  const imported = [];
  const fileList = Array.from(files || []);
  for (const file of fileList) {
    if (!file || file.size > 30 * 1024 * 1024) { showError(`Storage file “${file?.name || 'unknown'}” exceeds the 30 MB limit.`); continue; }
    try { imported.push(/\.test\.zip$/i.test(file.name) ? await importPackage(file, directoryId) : await saveStorageBlob(file.name, file, {parentId:directoryId})); }
    catch (error) { showError(`Could not store ${file.name}: ${error.message}`); }
  }
  await renderStorage();
  if (imported.length && !storageIsPersistent()) showError(i18n.t('storage.temporary'));
  else if (imported.length === fileList.length && imported.length) showExtensionNotice(`Added ${imported.length} file(s) to Storage.`);
}

function setStorageView(view) {
  settings.storage = settings.storage || {};
  const previous = settings.storage.view;
  settings.storage.view = view === 'rows' ? 'rows' : 'grid';
  elements.storageList.classList.toggle('rows-view', settings.storage.view === 'rows');
  elements.storageList.classList.toggle('grid-view', settings.storage.view === 'grid');
  elements.storageViewRows.classList.toggle('is-active', settings.storage.view === 'rows');
  elements.storageViewGrid.classList.toggle('is-active', settings.storage.view === 'grid');
  elements.storageViewRows.setAttribute('aria-pressed', String(settings.storage.view === 'rows'));
  elements.storageViewGrid.setAttribute('aria-pressed', String(settings.storage.view === 'grid'));
  if (settings.storage.view !== previous) saveSettings();
}

function setStorageScale(value) {
  const next = Math.max(40, Math.min(250, Math.round(Number(value) || 100)));
  settings.storage = settings.storage || {};
  const previous = settings.storage.scale;
  settings.storage.scale = next;
  document.documentElement.style.setProperty('--storage-scale', String(next / 100));
  if (elements.storageScaleValue) elements.storageScaleValue.textContent = `${next}%`;
  if (settings.storage.scale !== previous) saveSettings();
}

function releaseFileUrls(name) {
  for (const [cache, key] of [[storageObjectUrls, name], [questionImageUrls, 'storage:' + name]]) {
    if (cache.has(key)) URL.revokeObjectURL(cache.get(key));
    cache.delete(key);
  }
}

function getStorageObjectUrl(file) {
  let url = storageObjectUrls.get(file.name);
  if (!url && file.blob) {
    url = URL.createObjectURL(file.blob);
    storageObjectUrls.set(file.name, url);
  }
  return url || '';
}

function showStorageContextMenu(event, target) {
  event.preventDefault();
  storageTarget = target;
  const menu = elements.storageContextMenu;
  menu.querySelector('[data-storage-action="edit"]').hidden = !/\.csv$/i.test(target.name);
  menu.querySelector('[data-storage-action="delete"]').hidden = Boolean(openPackageId);
  menu.querySelector('[data-storage-action="move"]').hidden = Boolean(openPackageId);
  menu.querySelector('[data-storage-action="export"]').hidden = Boolean(target.isDirectory);
  menu.hidden = false;
  const width = menu.offsetWidth || 160;
  const height = menu.offsetHeight || 72;
  menu.style.left = `${Math.max(6, Math.min(event.clientX, window.innerWidth - width - 6))}px`;
  menu.style.top = `${Math.max(6, Math.min(event.clientY, window.innerHeight - height - 6))}px`;
}

function closeStorageContextMenu() {
  elements.storageContextMenu.hidden = true;
  storageTarget = null;
}

function storageDialog(action, target) {
  const moving = action === 'move';
  const title = i18n.t(action === 'rename' ? 'context.rename' : 'storage.' + action);
  const dialog = createElement('dialog', 'storage-dialog');
  dialog.setAttribute('aria-label', title);
  const form = createElement('form', 'utility-dialog');
  const field = createElement(moving ? 'select' : 'input');
  field.setAttribute('aria-label', title);
  const suffix = fixedSuffix(target);
  if (moving) {
    field.add(new Option(i18n.t('storage.title'), ''));
    for (const folder of directories.values()) {
      const path = folderPath(folder, directories, target.key);
      if (path) field.add(new Option(path, folder.key));
    }
    field.value = target.parentId || '';
  } else {
    field.required = true;
    field.maxLength = 150 - suffix.length;
    if (target) {
      const visible = target.displayName || (openPackageId ? target.archivePath.split('/').pop() : target.name);
      field.value = visible.slice(0, suffix ? -suffix.length : undefined);
    }
  }
  const line = createElement('label');
  line.append(field, suffix);
  const actions = createElement('footer');
  const cancel = createElement('button', 'small-button', i18n.t('common.cancel'));
  cancel.type = 'button';
  cancel.onclick = () => dialog.close();
  const submit = createElement('button', 'small-button', title);
  actions.append(cancel, submit);
  form.append(createElement('h2', '', title), line, actions);
  dialog.append(form);
  const origin = document.activeElement;
  dialog.onclose = () => { dialog.remove(); origin?.focus(); };
  dialog.onkeydown = e => e.stopPropagation();
  field.oninput = () => field.setCustomValidity('');
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    try {
      const files = await storeGetAll('files');
      const record = target && files.find(f => f.key === (target.csv || target).key);
      if (target && !record) throw new Error(i18n.t('error.storage'));
      const stem = field.value.trim();
      const name = suffix && stem.endsWith(suffix) ? stem : stem + suffix;
      if (moving) {
        record.parentId = field.value || null;
      } else if (!field.value.trim() || safeStorageFileName(name) !== name ||
          files.some(f => f !== record && [f.name, f.displayName, f.packageName].includes(name))) {
        field.setCustomValidity(i18n.t('storage.nameError'));
        field.reportValidity();
        return;
      } else if (!target) {
        const key = 'dir-' + (crypto.randomUUID?.() ?? Date.now() + '-' + Math.random());
        await storePut('files', { key, name:key, displayName:name, isDirectory:true, parentId:directoryId,
          blob:new Blob([]), size:0, createdAt:Date.now() });
      } else if (target.folder) record.packageName = name;
      else {
        record.displayName = name;
        if (record.packageId && record.archivePath !== 'test.csv') {
          const path = record.archivePath.replace(/[^/]+$/, () => name);
          if (files.some(f => f !== record && f.packageId === record.packageId && f.archivePath === path)) {
            field.setCustomValidity(i18n.t('storage.nameError'));
            field.reportValidity();
            return;
          }
          record.archivePath = path;
        }
      }
      if (record) await storePut('files', record);
      dialog.close();
      await renderStorage();
    } catch (error) { dialog.close(); showError(error.message); }
    finally { submit.disabled = false; }
  };
  document.body.append(dialog);
  dialog.showModal();
  field.focus();
  if (!moving) field.select();
}

async function handleStorageContextAction(action) {
  const target = storageTarget;
  closeStorageContextMenu();
  if (!target) return;
  const name = target.name;
  if (action === 'rename' || action === 'move') return storageDialog(action, target);
  if (target.isDirectory) {
    if ((await storeGetAll('files')).some(file => file.parentId === target.key)) return showError(i18n.t('storage.notEmpty'));
    if (action === 'delete' && window.confirm(i18n.t('storage.removeFolder', {name:displayName(target)}))) {
      await storeDelete('files', target.key);
      await renderStorage();
    }
    return;
  }
  if (target.folder) {
    if (action === 'export') {
      try { downloadBlob(name, await exportPackage(target)); }
      catch { showError(i18n.t('storage.packageError')); }
    } else if (action === 'delete' && window.confirm(i18n.t('storage.removePackage', {name}))) {
      const keys = target.members.map(file => file.key);
      try { await deleteStorageFiles(keys); }
      catch { return showError(i18n.t('error.storage')); }
      for (const key of keys) {
        releaseFileUrls(key);
        publishEvent('storage:file-deleted', {name:key});
      }
      await renderStorage();
    }
    return;
  }
  const file = await storeGet('files', name);
  if (!file?.blob) return showError(`Storage file “${name}” is no longer available.`);
  if (action === 'edit') {
    if (elements.errorToast.classList.contains('notice-toast')) hideError();
    try {
      await loadCsvEditorFile(name);
      activeWorkspaceTab = { builtin: 'edit-csv' };
      renderWorkspaceTabs();
      openTransientScreen('editCsv');
    } catch (error) { showError(error.message); }
  } else if (action === 'export') {
    downloadBlob(displayName(file), file.blob);
  } else if (action === 'delete') {
    if (!window.confirm(`Delete “${displayName(file)}” from Storage?`)) return;
    await storeDelete('files', name);
    releaseFileUrls(name);
    await renderStorage();
    publishEvent('storage:file-deleted', { name });
  }
}

function makeStorageEntry(file, view) {
  const entry = createElement('article', `storage-file-entry${view === 'rows' ? ' storage-file-row' : ''}`);
  entry.tabIndex = 0;
  entry.dataset.fileName = file.name;
  entry.addEventListener('contextmenu', (event) => showStorageContextMenu(event, file));
  entry.addEventListener('keydown', (event) => {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      const rect = entry.getBoundingClientRect();
      showStorageContextMenu({ preventDefault() {}, clientX: rect.left + Math.min(100, rect.width / 2), clientY: rect.top + Math.min(24, rect.height / 2) }, file);
    }
  });
  const category = classifyStoredFile(file);
  const media = createElement('div', 'storage-file-media');
  if (file.folder || file.isDirectory) {
    const image = document.createElement('img');
    image.src = 'assets/images/folder.png';
    image.alt = '';
    media.append(image);
    entry.classList.add('package-folder');
    entry.setAttribute('role', 'button');
    entry.onclick = () => {
      if (file.isDirectory) directoryId = file.key;
      else openPackageId = file.packageId;
      renderStorage().then(() => elements.storageBack.focus());
    };
    entry.onkeydown = event => {
      if (event.target === entry && ['Enter', ' '].includes(event.key)) {
        event.preventDefault();
        entry.click();
      }
    };
  } else if (category === 'images') {
    const image = document.createElement('img');
    image.src = getStorageObjectUrl(file);
    image.alt = file.name;
    image.loading = 'lazy';
    image.addEventListener('error', () => { image.remove(); media.append(createElement('span', 'storage-file-type', 'IMAGE')); }, { once: true });
    media.append(image);
  } else {
    const icon = createElement('span', `storage-file-type storage-file-type-${category}`);
    icon.textContent = file.name.split('.').pop()?.toUpperCase().slice(0, 5) || (category === 'images' ? 'IMAGE' : 'FILE');
    media.append(icon);
  }
  const details = createElement('div', 'storage-file-details');
  details.append(createElement('strong', '', file.displayName || (openPackageId ? file.archivePath.split('/').pop() : file.name)));
  entry.title = file.name;
  if (!file.isDirectory) details.append(createElement('span', '', formatBytes(file.size || file.blob?.size || 0)));
  if (file.format && file.format !== DEFAULT) details.append(createElement('span', 'format-label', file.format));
  entry.append(media, details);
  addEntryMenu(entry, event => showStorageContextMenu(event, file));
  return entry;
}


let storageRevision = 0;
async function renderStorage() {
  if (!elements.storageList) return;
  const revision = ++storageRevision;
  const { root, folders } = packageFolders(await storeGetAll('files'));
  if (revision !== storageRevision) return;
  const folder = folders.get(openPackageId);
  if (!folder) openPackageId = null;
  directories = new Map(root.filter(f => f.isDirectory).map(f => [f.key, f]));
  if (!directories.has(directoryId)) directoryId = null;
  elements.storageScreen.querySelector('h1').textContent = folder?.name || folderPath(directories.get(directoryId), directories) || i18n.t('storage.title');
  if (folder) isSortingStorageGroups = false;
  elements.storageDrop.hidden = Boolean(folder);
  elements.storageSortToggle.hidden = Boolean(folder);
  document.querySelector('#storage-create').hidden = Boolean(folder || isSortingStorageGroups);
  const files = (folder?.members || root.filter(f => (directories.has(f.parentId) ? f.parentId : null) === directoryId)).sort(compareItems('storage'));
  for (const file of files) {
    if (revision !== storageRevision) return;
    if (!file.format && classifyStoredFile(file) === 'csv' && file.blob?.size <= MAX_FILE_SIZE) {
      try { file.format = buildQuestions(await file.blob.text()).format; } catch { /* Not a test. */ }
    }
  }
  if (revision !== storageRevision) return;
  const definitions = [
    { key: 'folders', title: i18n.t('storage.folders') },
    { key: 'packages', title: i18n.t('storage.packages') },
    { key: 'images', title: 'Images' }, { key: 'csv', title: 'CSV' },
    { key: 'text', title: 'TXT' }, { key: 'other', title: 'Other' },
  ];
  const groupedByKey = new Map(groupItems(files, classifyStoredFile, definitions).map((group) => [group.key, group]));
  const allGroups = definitions.map((definition) => ({
    ...definition,
    items: groupedByKey.get(definition.key)?.items || [],
  }));
  const rank = new Map((settings.storage?.categoryOrder || []).map((key, index) => [key, index]));
  if (!rank.has('folders')) rank.set('folders', -2);
  if (!rank.has('packages')) rank.set('packages', -1);
  allGroups.sort((a, b) => (rank.get(a.key) ?? 10000) - (rank.get(b.key) ?? 10000));
  const groups = isSortingStorageGroups ? allGroups : allGroups.filter((group) => group.items.length > 0);
  const view = settings.storage?.view === 'rows' ? 'rows' : 'grid';
  setStorageView(view);
  setStorageScale(settings.storage?.scale || 100);
  document.querySelector('#storage-apply').hidden = !isSortingStorageGroups;
  document.querySelector('#storage-filter').hidden = isSortingStorageGroups;
  elements.storageSortToggle?.classList.toggle('is-active', isSortingStorageGroups);
  elements.storageSortToggle?.setAttribute('aria-pressed', String(isSortingStorageGroups));
  elements.storageScreen.classList.toggle('is-sorting-groups', isSortingStorageGroups);
  elements.storageList.classList.toggle('is-sorting', isSortingStorageGroups);
  elements.storageList.replaceChildren();
  if (!groups.length) {
    elements.storageList.append(createElement('p', 'storage-empty', 'No files in local storage.'));
    return;
  }
  groups.forEach((group) => {
    const section = createElement('section', `storage-group storage-group-${group.key}`);
    section.dataset.categoryKey = group.key;
    const heading = createElement('h2', 'storage-group-heading');
    if (isSortingStorageGroups) {
      const handle = createGroupSortHandle(group.title);
      heading.append(handle);
      bindReorder(section, { vertical: true });
    }
    heading.append(createElement('span', 'storage-group-title', group.title));
    section.append(heading);
    if (!isSortingStorageGroups) {
      const items = createElement('div', `storage-group-items ${view}-view`);
      group.items.forEach((file) => items.append(makeStorageEntry(file, view)));
      section.append(items);
    }
    elements.storageList.append(section);
  });
}

function setCsvEditorStatus(message, isError = false) {
  elements.csvEditorStatus.textContent = message || '';
  elements.csvEditorStatus.classList.toggle('is-error', Boolean(isError));
  elements.csvEditorStatus.classList.toggle('is-success', Boolean(message) && !isError);
}

async function refreshCsvEditorFileList(selectedName = editorTargetFileName) {
  const files = (await storeGetAll('files')).filter((file) => /\.csv$/i.test(file.name)
    || String(file.mimeType || '').toLowerCase() === 'text/csv').sort((a, b) => a.name.localeCompare(b.name));
  elements.csvEditorFileSelect.replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Choose a CSV file…';
  elements.csvEditorFileSelect.append(placeholder);
  files.forEach((file) => {
    const option = document.createElement('option');
    option.value = file.name;
    option.textContent = displayName(file);
    elements.csvEditorFileSelect.append(option);
  });
  elements.csvEditorFileSelect.value = files.some((file) => file.name === selectedName) ? selectedName : '';
}

function editorRowsFromSource() {
  const parsed = parseEditableCsv(elements.csvEditorSource.value, settings.files);
  if (parsed.format !== DEFAULT && parsed.skippedRows.length) throw new Error(parsed.skippedRows[0].message);
  editorRows = parsed.rows;
  return parsed;
}

function renderCsvEditorTable() {
  elements.csvEditorTableBody.replaceChildren();
  const weighted = formatOf(editorRows) !== DEFAULT;
  const head = elements.csvEditorTableBody.closest('table').tHead.rows[0];
  head.querySelector('.points-column')?.remove();
  if (weighted) head.append(createElement('th', 'points-column', i18n.t('editor.points')));
  editorRows.forEach((row, index) => {
    const tr = document.createElement('tr');
    const fields = [
      { key: 'type', value: row.type, multiline: false },
      { key: 'question', value: row.question, multiline: true },
      { key: 'options', value: row.options.join('|'), multiline: true },
      { key: 'answers', value: row.answers.join('|'), multiline: true },
    ];
    if (weighted) fields.push({ key: 'points', value: row.points ?? '', multiline: false });
    fields.forEach((field, column) => {
      const td = document.createElement('td');
      td.dataset.label = head.cells[column].textContent;
      const input = field.multiline ? document.createElement('textarea') : document.createElement('input');
      input.value = field.value;
      input.setAttribute('aria-label', `Row ${index + 2} ${field.key}`);
      if (field.key === 'type') {
        input.placeholder = 'single_choice';
      } else if (field.key === 'options') {
        input.placeholder = 'Option A|Option B';
      } else if (field.key === 'answers') {
        input.placeholder = 'Correct answer';
      } else if (field.key === 'points') {
        input.inputMode = 'numeric';
        input.placeholder = String(maxPoints({ ...row, points: undefined }));
      }
      input.addEventListener('input', () => {
        if (field.key === 'options' || field.key === 'answers') {
          row[field.key] = input.value.split('|').map((value) => value.trim()).filter(Boolean);
        } else row[field.key] = input.value;
        setCsvEditorStatus('Unsaved changes');
      });
      input.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || event.shiftKey) return;
        event.preventDefault();
        tr.nextElementSibling?.cells[td.cellIndex].firstElementChild.focus();
      });
      td.append(input);
      tr.append(td);
    });
    elements.csvEditorTableBody.append(tr);
  });
}

function setCsvEditorMode(mode) {
  const nextMode = mode === 'table' ? 'table' : 'source';
  if (nextMode === editorMode) return;
  try {
    if (nextMode === 'table') {
      const parsed = editorRowsFromSource();
      elements.csvEditorTablePanel.hidden = false;
      renderCsvEditorTable();
      elements.csvEditorSourcePanel.hidden = true;
      setCsvEditorStatus(parsed.skippedRows.length ? `${parsed.questions.length} valid rows; ${parsed.skippedRows.length} invalid rows were skipped in the table view.` : `${parsed.questions.length} question(s) loaded.`);
    } else {
      elements.csvEditorSource.value = serializeQuestionsToCsv(normalizeEditableRows(editorRows));
      elements.csvEditorSourcePanel.hidden = false;
      elements.csvEditorTablePanel.hidden = true;
      setCsvEditorStatus('');
    }
    editorMode = nextMode;
    elements.csvEditorSourceMode.classList.toggle('is-active', nextMode === 'source');
    elements.csvEditorTableMode.classList.toggle('is-active', nextMode === 'table');
  } catch (error) {
    setCsvEditorStatus(error.message, true);
  }
}

async function loadCsvEditorFile(name) {
  if (!name) return;
  const file = await storeGet('files', name);
  if (!file?.blob) throw new Error(`Storage file “${name}” could not be found.`);
  elements.csvEditorSource.value = await file.blob.text();
  editorTargetFileName = name;
  const test = library.tests.find((entry) => entry.sourceFileName === name || (entry.sourceFileName === undefined && entry.fileName === name));
  editorTargetTestId = test?.id || null;
  editorRows = [];
  editorMode = 'source';
  elements.csvEditorSourcePanel.hidden = false;
  elements.csvEditorTablePanel.hidden = true;
  elements.csvEditorSourceMode.classList.add('is-active');
  elements.csvEditorTableMode.classList.remove('is-active');
  await refreshCsvEditorFileList(name);
  setCsvEditorStatus(`Opened ${name}${test ? ` · ${test.title}` : ''}.`);
}

async function openCsvEditorForTest(testId = null) {
  const test = testId ? getTestById(testId) : null;
  editorTargetTestId = test?.id || null;
  editorTargetFileName = test?.sourceFileName || null;
  if (test && (!editorTargetFileName || !await storeGet('files', editorTargetFileName))) {
    const base = safeStorageFileName(test.fileName || `${test.title}.csv`);
    const stored = await saveStorageBlob(base, new Blob([serializeTestCsv(test)], { type: 'text/csv;charset=utf-8' }));
    editorTargetFileName = stored.name;
    test.sourceFileName = stored.name;
    saveLibrary();
  }
  if (editorTargetFileName && await storeGet('files', editorTargetFileName)) {
    await loadCsvEditorFile(editorTargetFileName);
  } else {
    editorTargetFileName = null;
    elements.csvEditorSource.value = 'type,question,options,answer\r\n';
    editorRows = [];
    await refreshCsvEditorFileList('');
    setCsvEditorStatus('Choose a stored CSV or open a file from your computer.');
  }
  activeWorkspaceTab = { builtin: 'edit-csv' };
  renderWorkspaceTabs();
  openTransientScreen('editCsv');
}

async function openCsvEditorWorkspaceTab() {
  await openCsvEditorForTest(null);
  showScreen('editCsv');
}

async function handleCsvEditorComputerFile(file) {
  if (!file) return;
  if (file.size > MAX_FILE_SIZE) { setCsvEditorStatus('The CSV file exceeds the 10 MB limit.', true); return; }
  try {
    const stored = await saveStorageBlob(file.name, file);
    await loadCsvEditorFile(stored.name);
    setCsvEditorStatus(`Opened ${file.name} from your computer. Save to update it in Storage.`);
  } catch (error) { setCsvEditorStatus(error.message, true); }
}

function updateCsvEditorSourceFromRows() {
  const questions = normalizeEditableRows(editorRows);
  elements.csvEditorSource.value = serializeQuestionsToCsv(questions);
  editorRows = questions.map((question) => ({ ...question, options: [...question.options], answers: [...question.answers] }));
  if (editorMode === 'table') renderCsvEditorTable();
}

function transformCsvEditorRows(transform, successMessage) {
  try {
    if (editorMode === 'source') editorRowsFromSource();
    editorRows = transform(editorRows);
    if (!editorRows.length) throw new Error('No questions remain in the editor.');
    updateCsvEditorSourceFromRows();
    setCsvEditorStatus(successMessage);
  } catch (error) { setCsvEditorStatus(error.message, true); }
}

async function saveCsvEditor() {
  try {
    let questions;
    if (editorMode === 'table') questions = normalizeEditableRows(editorRows);
    else {
      const parsed = buildQuestions(elements.csvEditorSource.value);
      if (parsed.format !== DEFAULT && parsed.skippedRows.length) throw new Error(parsed.skippedRows[0].message);
      questions = parsed.questions;
    }
    if (!questions.length) throw new Error('The CSV contains no valid questions.');
    const canonical = serializeQuestionsToCsv(questions);
    const currentName = editorTargetFileName || safeStorageFileName(`${getTestById(editorTargetTestId)?.title || 'Edited Test'}.csv`);
    const stored = await saveStorageBlob(currentName, new Blob([canonical], { type: 'text/csv;charset=utf-8' }), { overwrite: Boolean(editorTargetFileName) });
    let test = getTestById(editorTargetTestId);
    if (!test) test = library.tests.find((entry) => entry.sourceFileName === currentName || (entry.sourceFileName === undefined && entry.fileName === currentName)) || null;
    if (test) {
      test.questions = questions;
      test.sourceFileName = stored.name;
      if (!library.sessions) library.sessions = {};
      delete library.sessions[test.id];
      if (library.activeRun?.testId === test.id) library.activeRun = null;
      if (currentRun?.testId === test.id) currentRun = null;
    } else if (stored.format === DEFAULT) {
      const title = currentName.replace(/\.csv$/i, '') || 'Edited Test';
      test = addImportedTest(currentName, questions, title, stored.name);
    }
    editorTargetFileName = stored.name;
    editorTargetTestId = test?.id ?? null;
    elements.csvEditorSource.value = canonical;
    editorRows = questions.map((question) => ({ ...question, options: [...question.options], answers: [...question.answers] }));
    if (editorMode === 'table') renderCsvEditorTable();
    saveLibrary();
    await refreshCsvEditorFileList(stored.name);
    renderLibrary(false);
    if (!elements.storageScreen.hidden) await renderStorage();
    if (stored.format !== DEFAULT) return setCsvEditorStatus(i18n.t('storage.special', { name: stored.name }));
    publishEvent('test:updated', { id: test.id, title: test.title, questionCount: questions.length, sourceFileName: stored.name });
    setCsvEditorStatus(`Saved ${questions.length} question(s) to ${stored.name} and synchronized Tests.`);
  } catch (error) { setCsvEditorStatus(error.message, true); }
}


function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* Settings and appearance */
const paletteInputs = document.querySelectorAll('[data-palette]');
const paletteDefaults = {
  light: { card: '#e7e7e7', answer: '#f1f1f1', ink: '#242424' },
  dark: { card: '#242424', answer: '#303030', ink: '#f1f1f1' },
};
function currentMode() { return settings.appearance.theme === 'dark' ? 'dark' : 'light'; }

for (const input of paletteInputs) {
  input.addEventListener('input', () => {
    const mode = currentMode();
    settings.appearance[mode] = { ...settings.appearance[mode], [input.dataset.palette]: input.value };
    applyAppearance();
    saveSettings();
  });
}
document.querySelector('#reset-palette').addEventListener('click', () => {
  delete settings.appearance[currentMode()];
  applyAppearance();
  saveSettings();
});

function applyAppearance() {
  const mode = currentMode();
  setQuestionCardTheme(mode);
  const palette = settings.appearance[mode];
  elements.questionPanel.classList.toggle('custom-palette', Boolean(palette));
  for (const input of paletteInputs) {
    const key = input.dataset.palette;
    const value = palette?.[key];
    input.value = /^#[0-9a-f]{6}$/i.test(value) ? value : paletteDefaults[mode][key];
    elements.questionPanel.style.setProperty('--question-' + key, input.value);
  }
  document.documentElement.dataset.theme = settings.appearance.theme === 'dark' ? 'dark' : 'light';
  document.documentElement.style.setProperty('--workspace-background', settings.appearance.backgroundColor);
  document.documentElement.style.setProperty('--accent', settings.appearance.accentColor);
  document.documentElement.style.setProperty('--accent-hover', shadeColor(settings.appearance.accentColor, -12));
  elements.backgroundColor.value = settings.appearance.backgroundColor;
  elements.accentColor.value = settings.appearance.accentColor;
  if (elements.darkQuestionTheme) elements.darkQuestionTheme.checked = settings.appearance.theme === 'dark';
  settings.files ||= {};
  const strength = document.querySelector('#texture-strength');
  strength.value = settings.appearance.textureStrength ?? 100;
  document.documentElement.style.setProperty('--texture-overlay', (100 - Number(strength.value)) + '%');
  document.querySelector('#infer-types').checked = Boolean(settings.files?.inferTypes);
  document.body.style.backgroundImage = backgroundImageUrl ? `url("${backgroundImageUrl}")` : 'none';
}

function shadeColor(hex, percent) {
  const value = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(value)) return hex;
  const number = Number.parseInt(value, 16);
  const amount = Math.round(2.55 * percent);
  const red = Math.max(0, Math.min(255, (number >> 16) + amount));
  const green = Math.max(0, Math.min(255, ((number >> 8) & 0xff) + amount));
  const blue = Math.max(0, Math.min(255, (number & 0xff) + amount));
  return `#${[red, green, blue].map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

async function loadBackgroundImage() {
  try {
    const stored = await storeGet('assets', 'app-background');
    if (backgroundImageUrl) URL.revokeObjectURL(backgroundImageUrl);
    backgroundImageUrl = stored?.blob ? URL.createObjectURL(stored.blob) : null;
    applyAppearance();
  } catch (error) {
    console.warn('Could not restore the background image.', error);
  }
}

function renderSettingsCategory(category) {
  activeSettingsCategory = category;
  document.querySelectorAll('.settings-category').forEach((button) => button.classList.toggle('is-active', button.dataset.category === category));
  document.querySelectorAll('[data-settings-section]').forEach((section) => { section.hidden = section.dataset.settingsSection !== category; });
  if (category === 'navigation') renderSettingsNavigation();
  if (category === 'questions') renderQuestionExtensionActions();
}

function updateDelayLabel() {
  const delay = Number(settings.questions.autoNextDelay);
  elements.autoNextDelayLabel.textContent = `${delay} ${i18n.t('settings.seconds')}`;
}

function openSettings(category = 'appearance') {
  openTransientScreen('settings');
  renderSettingsCategory(category);
}

function openHelp() {
  openTransientScreen('help');
}

async function resetApplicationSettings() {
  if (!window.confirm('Restore default application settings? Tests and installed extensions will be kept.')) return;
  settings = structuredClone(DEFAULT_SETTINGS);
  renderQuestionExtensionActions();
  saveSettings();
  await storeDelete('assets', 'app-background');
  if (backgroundImageUrl) URL.revokeObjectURL(backgroundImageUrl);
  backgroundImageUrl = null;
  applyAppearance();
  elements.automaticNext.checked = Boolean(settings.questions.automaticNext);
  elements.autoNextDelay.value = String(settings.questions.autoNextDelay);
  elements.darkQuestionTheme.checked = false;
  updateDelayLabel();
  library.view = 'grid';
  library.scale = 100;
  saveLibrary();
  renderLibrary(false);
  setLibraryScale(100);
  setStorageView('grid'); setStorageScale(100);
  renderWorkspaceTabs(); refreshStartupTabOptions(); renderSettingsNavigation();
}

async function resetExtensionPreferences() {
  if (!window.confirm('Reset extension preferences? Installed extensions and their collected content will remain.')) return;
  const records = await storeGetAll('extensionStorage');
  for (const item of records) {
    const raw = String(item.key || '');
    const localKey = raw.slice((String(item.extensionId || '').length + 1));
    if (item.kind === 'setting' || /^(settings|preferences)([.:]|$)/i.test(localKey) || localKey === 'prompt') {
      await storeDelete('extensionStorage', item.key);
    }
  }
  publishEvent('extension:settings-reset', {});
  showExtensionNotice('Extension preferences were reset. Study collections and installed packages were preserved.');
}

async function resetEntireApplication() {
  const confirmed = window.confirm('This permanently deletes all Tests, saved runs, Settings, installed Extensions, extension data, assets and Storage files from this browser. This cannot be undone. Continue?');
  if (!confirmed) return;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(LEGACY_LIBRARY_KEY);
  localStorage.removeItem(LEGACY_SESSION_KEY);
  localStorage.removeItem(SETTINGS_KEY);
  for (const store of ['extensions', 'extensionStorage', 'assets', 'files']) await storeClear(store);
  for (const url of storageObjectUrls.values()) URL.revokeObjectURL(url);
  storageObjectUrls.clear();
  if (backgroundImageUrl) URL.revokeObjectURL(backgroundImageUrl);
  window.location.reload();
}


/* Localization packs */
function getLocalizationRecords() {
  return extensionManager.list().filter((record) => record.enabled && record.manifest.type === 'localization');
}

function findCatalog(locale) {
  for (const record of getLocalizationRecords()) {
    if (record.manifest.locale !== locale) continue;
    return localizationCatalogs.get(record.id) || {};
  }
  return {};
}

function applyLocalization() {
  const locale = settings.localization.locale || 'en';
  i18n.set(locale, locale === 'en' ? {} : findCatalog(locale));
  refreshLanguageSelect();
  updateDelayLabel();
}

function refreshLanguageSelect() {
  const previous = settings.localization.locale || 'en';
  const locales = new Map([['en', 'English']]);
  getLocalizationRecords().forEach((record) => locales.set(record.manifest.locale, record.manifest.name));
  elements.languageSelect.replaceChildren();
  locales.forEach((label, locale) => {
    const option = document.createElement('option');
    option.value = locale;
    option.textContent = `${label} (${locale})`;
    elements.languageSelect.append(option);
  });
  if (!locales.has(previous)) {
    settings.localization.locale = 'en';
    saveSettings();
  }
  elements.languageSelect.value = settings.localization.locale;
  elements.noLanguagePacks.hidden = locales.size > 1;
}

/* Extensions */
const extensionManager = new ExtensionManager();

function extensionHasPermission(record, permission) {
  return (record.manifest.permissions || []).includes(permission);
}

function extensionFileText(record, path) {
  const content = extensionManager.getFile(record, path);
  if (!content) throw new Error(`Extension file not found: ${path}`);
  return new TextDecoder().decode(content);
}

function safeViewDocument(html, withApi = false) {
  const policy = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">';
  const bridge = withApi ? `<script>
(() => {
  let port = null;
  let requestId = 0;
  const pending = new Map();
  const request = (method, args) => new Promise((resolve, reject) => {
    if (!port) return reject(new Error('The Testforge tab API is not ready.'));
    const id = ++requestId;
    pending.set(id, { resolve, reject });
    port.postMessage({ type: 'request', id, method, args });
  });
  window.addEventListener('message', (event) => {
    if (event.source !== parent || event.data?.type !== 'TF_TAB_INIT' || !event.ports?.[0]) return;
    port = event.ports[0];
    port.onmessage = ({ data }) => {
      if (data.type !== 'response') return;
      const waiter = pending.get(data.id);
      if (!waiter) return;
      pending.delete(data.id);
      data.error ? waiter.reject(new Error(data.error)) : waiter.resolve(data.result);
    };
    port.start();
    window.TestforgeTab = Object.freeze({
      appVersion: ${JSON.stringify(APP_VERSION)},
      tests: Object.freeze({ create: (data) => request('tests.create', data) }),
      storage: Object.freeze({ get: (key) => request('storage.get', { key }), set: (key, value) => request('storage.set', { key, value }), createFile: (data) => request('files.storage.create', data), listFiles: () => request('files.storage.list', {}), deleteFile: (name) => request('files.storage.delete', { name }) }),
      assets: Object.freeze({ create: (data) => request('assets.create', data), remove: (id) => request('assets.remove', { id }) }),
      clipboard: Object.freeze({ writeText: (text) => request('clipboard.write', { text }) }),
      files: Object.freeze({ download: (data) => request('files.download', data) }),
      tabs: Object.freeze({ remove: (id) => request('tabs.remove', { id }) }),
      i18n: Object.freeze({
        t: (key, variables = {}) => request('i18n.translate', { key, variables }),
        apply: async (root = document) => {
          const selectors = '[data-tf-i18n], [data-tf-i18n-placeholder], [data-tf-i18n-title], [data-tf-i18n-aria-label]';
          const localizedElements = [...(root.matches?.(selectors) ? [root] : []), ...root.querySelectorAll(selectors)];
          for (const element of localizedElements) {
            let variables = {};
            try { variables = JSON.parse(element.dataset.tfI18nVars || '{}'); } catch { variables = {}; }
            const bindings = [
              ['tfI18n', null],
              ['tfI18nPlaceholder', 'placeholder'],
              ['tfI18nTitle', 'title'],
              ['tfI18nAriaLabel', 'aria-label'],
            ];
            for (const [datasetKey, attribute] of bindings) {
              const key = element.dataset[datasetKey];
              if (!key) continue;
              const value = await request('i18n.translate', { key, variables });
              if (attribute) element.setAttribute(attribute, value);
              else element.textContent = value;
            }
          }
          return true;
        }
      }),
      localFiles: Object.freeze({ create: (data) => request('files.storage.create', data), list: () => request('files.storage.list', {}), remove: (name) => request('files.storage.delete', { name }) })
    });
    window.dispatchEvent(new Event('testforge:ready'));
    window.TestforgeTab.i18n.apply().catch((error) => console.warn('Extension localization could not be applied:', error));
    const localizationObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) window.TestforgeTab.i18n.apply(node).catch((error) => console.warn('Dynamic extension localization failed:', error));
        }
      }
    });
    localizationObserver.observe(document.body, { childList: true, subtree: true });
  });
})();
</script>` : '';
  return `<!doctype html><html><head><meta charset="utf-8">${policy}<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:13px Arial,sans-serif;color:#222;background:#f1f1f1;margin:0;padding:18px}*{scrollbar-width:none}::-webkit-scrollbar{display:none}button,input,textarea,select{font:inherit}</style></head><body>${html}${bridge}</body></html>`;
}

function renderSandboxView(container, html, className = 'extension-view-frame', extensionRecord = null, tabId = null) {
  if (container === elements.extensionTabView) {
    const cached = [...container.children].find(node => node.tabId === tabId && node.viewHtml === html && node.ownerId === extensionRecord.id && node.locale === settings.localization.locale);
    for (const node of container.children) node.hidden = node !== cached;
    if (cached) return;
    discardTabViews(extensionRecord.id, tabId);
  } else container.replaceChildren();
  const frame = document.createElement('iframe');
  frame.tabId = tabId;
  frame.ownerId = extensionRecord?.id;
  frame.viewHtml = html;
  frame.locale = settings.localization.locale;
  frame.style.visibility = 'hidden';
  frame.addEventListener('load', () => { frame.style.visibility = ''; }, { once: true });
  frame.className = className;
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('title', 'Extension view');
  frame.srcdoc = safeViewDocument(html, Boolean(extensionRecord));
  if (extensionRecord) {
    const channel = new MessageChannel();
    channel.port1.onmessage = ({ data }) => {
      if (data?.type === 'request') {
        handleExtensionRequest(extensionRecord, channel.port1, data).catch((error) => {
          channel.port1.postMessage({ type: 'response', id: data.id, error: error.message });
        });
      }
    };
    frame.addEventListener('load', () => {
      frame.contentWindow.postMessage({ type: 'TF_TAB_INIT' }, '*', [channel.port2]);
    }, { once: true });
  }
  container.append(frame);
}

function extensionLocalizedText(extensionId, key, fallback) {
  if (!key) return fallback;
  const catalog = extensionLocaleCache.get(extensionId);
  const translated = lookupCatalogValue(catalog?.translated, key);
  if (typeof translated === 'string') return translated;
  const source = lookupCatalogValue(catalog?.source, key);
  return typeof source === 'string' ? source : fallback;
}

async function refreshExtensionLocaleCache() {
  extensionLocaleCache.clear();
  const locale = settings.localization?.locale || 'en';
  for (const record of extensionManager.list()) {
    if (record.manifest.type === 'localization') continue;
    const source = getExtensionSourceCatalog(record);
    const saved = await storeGet('extensionStorage', `${record.id}:localization.${locale}`);
    extensionLocaleCache.set(record.id, { source, translated: saved?.value || null });
  }
}

function getContributionList(extensionId) {
  if (!extensionContributions.has(extensionId)) extensionContributions.set(extensionId, { home: [], homePages: [], tabs: [], menu: [], commands: [], questionActions: [], resultActions: [], renderers: [] });
  return extensionContributions.get(extensionId);
}

function discardTabViews(extensionId, tabId) {
  for (const frame of [...elements.extensionTabView.children]) {
    if (frame.ownerId === extensionId && (tabId == null || tabId === frame.tabId)) {
      frame.controller?.dispose();
      frame.remove();
    }
  }
}

const questionStatus = document.querySelector('#question-status');
function renderQuestionStatus() {
  questionStatus.replaceChildren();
  for (const contribution of extensionContributions.values()) {
    if (contribution.status) questionStatus.append(createElement('span', '', contribution.status));
  }
}

function removeExtensionContributions(extensionId) {
  discardTabViews(extensionId);
  extensionContributions.delete(extensionId);
  renderQuestionStatus();
  extensionMenuCommands.delete(extensionId);
  if (activeWorkspaceTab?.extensionId === extensionId) { activeWorkspaceTab = null; showBuiltInHomePage(); }
  renderExtensionMenu();
  renderWorkspaceTabs();
  renderHomeContributions();
  if (!elements.testScreen.hidden && currentRun && !currentRun.completed) renderCurrentQuestion(true);
  else renderQuestionExtensionActions();
}

function validateContributionText(value, field, maxLength = 20000) {
  if (typeof value !== 'string' || !value.trim() || value.length > maxLength) throw new Error(`Invalid extension contribution: ${field}.`);
  return value;
}

function addExtensionContribution(record, category, data) {
  const contributions = getContributionList(record.id);
  if (category === 'home') {
    if (!extensionHasPermission(record, 'ui.home')) throw new Error(i18n.t('error.extensionPermission'));
    const id = validateContributionText(data.id, 'id', 80);
    const title = validateContributionText(data.title, 'title', 100);
    const titleKey = typeof data.titleKey === 'string' ? validateContributionText(data.titleKey, 'titleKey', 120) : null;
    const html = validateContributionText(data.html, 'html', 100000);
    contributions.home = contributions.home.filter((entry) => entry.id !== id);
    contributions.home.push({ id, title, titleKey, html });
    renderHomeContributions();
  } else if (category === 'homePage') {
    if (!extensionHasPermission(record, 'ui.home')) throw new Error(i18n.t('error.extensionPermission'));
    const id = validateContributionText(data.id, 'id', 80);
    const title = validateContributionText(data.title, 'title', 100);
    const titleKey = typeof data.titleKey === 'string' ? validateContributionText(data.titleKey, 'titleKey', 120) : null;
    const html = validateContributionText(data.html, 'html', 100000);
    contributions.homePages = contributions.homePages.filter((entry) => entry.id !== id);
    contributions.homePages.push({ id, title, titleKey, html });
    renderHomeContributions();
  } else if (category === 'tab') {
    if (!extensionHasPermission(record, 'ui.tabs')) throw new Error(i18n.t('error.extensionPermission'));
    const id = validateContributionText(data.id, 'id', 80);
    const title = validateContributionText(data.title, 'title', 100);
    const titleKey = typeof data.titleKey === 'string' ? validateContributionText(data.titleKey, 'titleKey', 120) : null;
    const mount = prepareTabView(data, record.files, permission => {
      if (!extensionHasPermission(record, permission)) throw new Error(i18n.t('error.extensionPermission'));
    });
    const html = mount ? null : validateContributionText(data.html, 'html', 100000);
    discardTabViews(record.id, id);
    contributions.tabs = contributions.tabs.filter((entry) => entry.id !== id);
    contributions.tabs.push({ id, title, titleKey, html, mount });
    renderWorkspaceTabs();
  } else if (category === 'removeTab') {
    if (!extensionHasPermission(record, 'ui.tabs')) throw new Error(i18n.t('error.extensionPermission'));
    const id = validateContributionText(data.id, 'id', 80);
    discardTabViews(record.id, id);
    contributions.tabs = contributions.tabs.filter((entry) => entry.id !== id);
    if (activeWorkspaceTab?.extensionId === record.id && activeWorkspaceTab?.id === id) showBuiltInHomePage();
    renderWorkspaceTabs();
  } else if (category === 'menu') {
    if (!extensionHasPermission(record, 'ui.menu')) throw new Error(i18n.t('error.extensionPermission'));
    const id = validateContributionText(data.id, 'id', 80);
    const title = validateContributionText(data.title, 'title', 100);
    const titleKey = typeof data.titleKey === 'string' ? validateContributionText(data.titleKey, 'titleKey', 120) : null;
    const command = validateContributionText(data.command, 'command', 80);
    contributions.menu = contributions.menu.filter((entry) => entry.id !== id);
    contributions.menu.push({ id, title, titleKey, command });
    renderExtensionMenu();
  } else if (category === 'questionAction') {
    if (!extensionHasPermission(record, 'ui.questions')) throw new Error(i18n.t('error.extensionPermission'));
    const id = validateContributionText(data.id, 'id', 80);
    const title = validateContributionText(data.title, 'title', 100);
    const titleKey = typeof data.titleKey === 'string' ? validateContributionText(data.titleKey, 'titleKey', 120) : null;
    const command = validateContributionText(data.command, 'command', 80);
    contributions.questionActions = contributions.questionActions.filter((entry) => entry.id !== id);
    const icon = ['bookmark-plus', 'pin', 'check', 'cross'].includes(data.icon) ? data.icon : id === 'add-to-subtest' ? 'bookmark-plus' : null;
    contributions.questionActions.push({ id, title, titleKey, command, icon, side: data.side === 'right' ? 'right' : 'left' });
    renderQuestionExtensionActions();
  } else if (category === 'resultAction') {
    if (!extensionHasPermission(record, 'ui.results')) throw new Error(i18n.t('error.extensionPermission'));
    const id = validateContributionText(data.id, 'id', 80);
    const title = validateContributionText(data.title, 'title', 100);
    const titleKey = typeof data.titleKey === 'string' ? validateContributionText(data.titleKey, 'titleKey', 120) : null;
    const command = validateContributionText(data.command, 'command', 80);
    contributions.resultActions = contributions.resultActions.filter((entry) => entry.id !== id);
    contributions.resultActions.push({ id, title, titleKey, command });
    renderResultExtensionActions();
  } else if (category === 'renderer') {
    if (!extensionHasPermission(record, 'ui.renderers')) throw new Error(i18n.t('error.extensionPermission'));
    const id = validateContributionText(data.id, 'id', 80);
    if (!['latex'].includes(id)) throw new Error(`Unsupported renderer: ${id}.`);
    contributions.renderers = contributions.renderers.filter((entry) => entry.id !== id);
    contributions.renderers.push({ id });
    if (!elements.testScreen.hidden && currentRun) renderCurrentQuestion(true);
  } else if (category === 'command') {
    if (!extensionHasPermission(record, 'commands')) throw new Error(i18n.t('error.extensionPermission'));
    const id = validateContributionText(data.id, 'id', 80);
    const title = validateContributionText(data.title, 'title', 100);
    const titleKey = typeof data.titleKey === 'string' ? validateContributionText(data.titleKey, 'titleKey', 120) : null;
    contributions.commands = contributions.commands.filter((entry) => entry.id !== id);
    contributions.commands.push({ id, title, titleKey });
    renderExtensionMenu();
  }
}

function renderHomeContributions() {
  elements.extensionHomePanels.replaceChildren();
  elements.extensionHomeNav.replaceChildren();
  const defaultButton = createElement('button', 'library-home-tab', i18n.t('library.title'));
  defaultButton.type = 'button';
  defaultButton.classList.toggle('is-active', !activeHomePage);
  defaultButton.addEventListener('click', showBuiltInHomePage);
  const homePages = [];

  extensionContributions.forEach((contributions, extensionId) => {
    contributions.home.forEach((entry) => {
      const section = createElement('section', 'extension-home-panel');
      section.append(createElement('h2', '', extensionLocalizedText(extensionId, entry.titleKey, entry.title)));
      const frameHost = createElement('div', 'extension-home-frame-host');
      renderSandboxView(frameHost, entry.html, 'extension-view-frame extension-home-frame', extensionManager.get(extensionId));
      section.append(frameHost);
      elements.extensionHomePanels.append(section);
    });
    contributions.homePages.forEach((entry) => homePages.push({ extensionId, ...entry }));
  });

  if (homePages.length) {
    elements.extensionHomeNav.hidden = false;
    elements.extensionHomeNav.append(defaultButton);
    homePages.forEach((entry) => {
      const button = createElement('button', 'library-home-tab', extensionLocalizedText(entry.extensionId, entry.titleKey, entry.title));
      button.type = 'button';
      button.classList.toggle('is-active', activeHomePage?.extensionId === entry.extensionId && activeHomePage?.id === entry.id);
      button.addEventListener('click', () => openExtensionHomePage(entry.extensionId, entry.id));
      elements.extensionHomeNav.append(button);
    });
  } else {
    elements.extensionHomeNav.hidden = true;
  }

  if (activeHomePage) {
    const current = homePages.find((entry) => entry.extensionId === activeHomePage.extensionId && entry.id === activeHomePage.id);
    if (current) {
      elements.libraryTitle.textContent = extensionLocalizedText(current.extensionId, current.titleKey, current.title);
      elements.extensionHomePanels.hidden = true;
      elements.testCollection.hidden = true;
      elements.extensionHomeLayoutView.hidden = false;
      renderSandboxView(elements.extensionHomeLayoutView, current.html, 'extension-view-frame extension-home-layout-frame', extensionManager.get(current.extensionId));
      return;
    }
  }
  activeHomePage = null;
  elements.libraryTitle.textContent = i18n.t('library.title');
  elements.extensionHomePanels.hidden = false;
  elements.testCollection.hidden = false;
  elements.extensionHomeLayoutView.hidden = true;
  elements.extensionHomeLayoutView.replaceChildren();
}

function openExtensionHomePage(extensionId, pageId) {
  activeHomePage = { extensionId, id: pageId };
  renderHomeContributions();
  showScreen('library');
}

function showBuiltInHomePage() {
  activeHomePage = null;
  activeWorkspaceTab = null;
  renderHomeContributions();
  renderWorkspaceTabs();
  showScreen('library');
}

function isRendererEnabled(id) {
  return [...extensionContributions.values()].some((contribution) => contribution.renderers?.some((entry) => entry.id === id));
}

const toolbar = elements.questionExtensionActions.closest('.question-card-toolbar');
const mobileRunner = matchMedia('(max-width: 760px), (pointer: coarse)');
const eye = document.querySelector('#runner-eye');
eye.onclick = () => {
  const collapsed = toolbar.parentElement.classList.toggle('collapsed');
  eye.setAttribute('aria-expanded', String(!collapsed));
};
const expandRunner = createElement('button', 'runner-expand');
expandRunner.type = 'button';
expandRunner.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/></svg>';
const runnerExpanded = () => document.body.classList.contains('runner-expanded');
let ownsFullscreen = false;
function setRunnerExpanded(enabled) {
  document.body.classList.toggle('runner-expanded', enabled);
  expandRunner.setAttribute('aria-pressed', String(enabled));
  expandRunner.setAttribute('aria-label', i18n.t(enabled ? 'runner.collapse' : 'runner.expand'));
  expandRunner.querySelector('path').setAttribute('d', enabled
    ? 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6'
    : 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6');
  if (!enabled && ownsFullscreen) {
    ownsFullscreen = false;
    if (document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
  }
}
function toggleRunnerFullscreen() {
  setRunnerExpanded(!runnerExpanded());
  if (runnerExpanded() && !document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().then(() => {
      ownsFullscreen = true;
      if (!runnerExpanded()) setRunnerExpanded(false);
    }).catch(() => {}); // Keep the in-page view on browsers without native fullscreen.
  }
  window.scrollTo(0, 0);
}
document.addEventListener('fullscreenchange', () => {
  if (ownsFullscreen && !document.fullscreenElement) setRunnerExpanded(false);
});
mobileRunner.addEventListener('change', () => {
  if (!mobileRunner.matches) setRunnerExpanded(false);
  renderQuestionExtensionActions();
});
bindSwipe(elements.questionPanel, () => {
  if (!mobileRunner.matches || !currentRun || currentRun.completed || isTransitioning ||
      elements.testScreen.hidden || !elements.answerSheetBackdrop.hidden) return null;
  return currentRun.position;
}, step => navigateTo(currentRun.position + step, step > 0 ? 'next' : 'back'));

const coreActions = [
  { id: 'back', button: elements.testExit, run: () => openLibrary(true) },
  { id: 'sheet', button: elements.answerSheetOpen, run: openAnswerSheet },
  { id: 'theme', side: 'right', button: elements.questionThemeToggle, run: toggleQuestionTheme },
];
const toolbarHandlers = new WeakMap();
toolbar.addEventListener('click', (event) => {
  const action = toolbarHandlers.get(event.target.closest('button'));
  if (!action) return;
  publishEvent('question:action', { id: action.id, extensionId: action.extensionId || null });
  action.run();
});

function renderQuestionExtensionActions() {
  const actions = [];
  extensionContributions.forEach((contribution, extensionId) => {
    for (const action of contribution.questionActions) {
      const title = extensionLocalizedText(extensionId, action.titleKey, action.title);
      const button = createElement('button', 'small-button question-extension-action');
      button.type = 'button';
      button.title = title;
      button.setAttribute('aria-label', title);
      if (action.icon) {
        button.classList.add('is-icon-action');
        button.append(makeSvgIcon(action.icon));
      } else button.textContent = title;
      actions.push({ ...action, extensionId, button, run: () => dispatchExtensionCommand(extensionId, action.command, {
        testId: currentRun?.testId, questionIndex: currentRun ? currentQuestionIndex() : -1,
      }) });
    }
  });
  if (mobileRunner.matches) setRunnerExpanded(runnerExpanded());
  const defaults = [coreActions[0], coreActions[1], ...actions.filter(a => a.side !== 'right'),
    { id: 'space' }, ...actions.filter(a => a.side === 'right'), coreActions[2]];
  if (mobileRunner.matches) defaults.push({ id: 'fullscreen', button: expandRunner, run: toggleRunnerFullscreen });
  const byKey = new Map(defaults.map(a => [JSON.stringify([a.extensionId || null, a.id]), a]));
  const preferences = settings.questions;
  const order = Array.isArray(preferences.toolbarOrder) ? [...new Set(preferences.toolbarOrder)] : [];
  const hidden = new Set(Array.isArray(preferences.hiddenActions) ? preferences.hiddenActions : []);
  for (const [key, action] of byKey) {
    if (order.includes(key)) continue;
    const space = order.indexOf(JSON.stringify([null, 'space']));
    if (action.extensionId && action.side !== 'right' && space >= 0) order.splice(space, 0, key);
    else order.push(key);
  }
  const layout = document.querySelector('#action-layout');
  layout.replaceChildren();
  toolbar.replaceChildren();
  let side = 'left';
  for (const key of order) {
    const action = byKey.get(key);
    if (!action) continue;
    const { button } = action;
    const row = createElement('div', 'navigation-settings-item');
    row.dataset.actionKey = key;
    const title = button === elements.questionThemeToggle ? i18n.t('settings.cardTheme') : button?.getAttribute('aria-label') || i18n.t('settings.space');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = !hidden.has(key);
    checkbox.setAttribute('aria-label', title);
    checkbox.onchange = () => {
      if (checkbox.checked) hidden.delete(key);
      else hidden.add(key);
      preferences.hiddenActions = [...hidden];
      saveSettings();
      renderQuestionExtensionActions();
    };
    row.append(createElement('span', 'navigation-drag-handle', '⠿'), createElement('span', '', title), checkbox);
    bindReorder(row, { commit() {
      const keys = [...layout.children].map(node => node.dataset.actionKey);
      let index = 0;
      preferences.toolbarOrder = order.map(id => byKey.has(id) ? keys[index++] : id);
      saveSettings();
      renderQuestionExtensionActions();
    } });
    layout.append(row);
    if (hidden.has(key)) continue;
    if (!button) {
      toolbar.append(elements.questionExtensionActions);
      side = 'right';
    } else {
      toolbarHandlers.set(button, { ...action, side });
      toolbar.append(button);
    }
  }
}
document.querySelector('#reset-actions').onclick = () => {
  delete settings.questions.toolbarOrder;
  delete settings.questions.hiddenActions;
  saveSettings();
  renderQuestionExtensionActions();
};

function renderResultExtensionActions() {
  if (!elements.resultExtensionActions) return;
  elements.resultExtensionActions.replaceChildren();
  extensionContributions.forEach((contribution, extensionId) => {
    contribution.resultActions.forEach((action) => {
      const button = createElement('button', 'secondary-button', extensionLocalizedText(extensionId, action.titleKey, action.title));
      button.type = 'button';
      button.addEventListener('click', () => {
        const test = currentTest();
        const questionResults = test && currentRun ? test.questions.map((question, index) => ({ index, status: answerStatus(index), selected: selectedAnswers(index) })) : [];
        dispatchExtensionCommand(extensionId, action.command, { testId: currentRun?.testId, questionResults });
      });
      elements.resultExtensionActions.append(button);
    });
  });
  elements.resultExtensionActions.hidden = elements.resultExtensionActions.childElementCount === 0;
}

function allWorkspaceTabDefinitions() {
  const definitions = [
    { key: 'core:tests', title: i18n.t('library.title'), kind: 'tests' },
    { key: 'core:storage', title: 'Storage', kind: 'storage' },
    { key: 'core:edit-csv', title: 'Edit CSV', kind: 'edit-csv' },
  ];
  extensionContributions.forEach((contributions, extensionId) => {
    if (!extensionManager.get(extensionId)?.enabled) return;
    contributions.tabs.forEach((entry) => definitions.push({
      key: `extension:${extensionId}:${entry.id}`, title: extensionLocalizedText(extensionId, entry.titleKey, entry.title), kind: 'extension', extensionId, id: entry.id,
    }));
  });
  return definitions;
}

function navigationVisibility() {
  settings.navigation = settings.navigation || {};
  settings.navigation.visibility = settings.navigation.visibility || {};
  return settings.navigation.visibility;
}

function isNavigationVisible(key) {
  return navigationVisibility()[key] !== false;
}

function workspaceTabDefinitions() {
  const visibility = navigationVisibility();
  const definitions = allWorkspaceTabDefinitions().filter((item) => visibility[item.key] !== false);
  const order = settings.navigation?.rowOrder || settings.navigation?.tabOrder || [];
  const rank = new Map(order.map((key, index) => [key, index]));
  return definitions.sort((a, b) => (rank.get(a.key) ?? 100000) - (rank.get(b.key) ?? 100000));
}

function allNavigationDefinitions() {
  const menus = [
    { key: 'menu:file', title: 'File', kind: 'menu' },
    { key: 'menu:extensions', title: 'Extensions', kind: 'menu' },
    { key: 'menu:help', title: 'Help', kind: 'menu' },
    { key: 'menu:settings', title: 'Settings', kind: 'menu' },
    { key: 'menu:divider', title: 'Separator', kind: 'divider' },
  ];
  return [...menus, ...allWorkspaceTabDefinitions()];
}

function renderSettingsNavigation() {
  if (!elements.navigationSettingsList || !elements.navigationVisibilityList) return;
  const definitions = allNavigationDefinitions();
  settings.navigation = settings.navigation || {};
  const saved = Array.isArray(settings.navigation.rowOrder) ? [...new Set(settings.navigation.rowOrder)] : [];
  const orderedKeys = [...saved, ...definitions.map((item) => item.key).filter((key) => !saved.includes(key))];
  settings.navigation.rowOrder = orderedKeys;
  const byKey = new Map(definitions.map((item) => [item.key, item]));
  elements.navigationSettingsList.replaceChildren();
  orderedKeys.filter((key) => isNavigationVisible(key)).forEach((key) => {
    const item = byKey.get(key);
    if (!item) return;
    const row = createElement('div', `navigation-settings-item${item.kind === 'divider' ? ' is-divider-item' : ''}`);
    row.dataset.navigationKey = key;
    row.append(createElement('span', 'navigation-drag-handle', '⠿'));
    row.append(createElement('span', 'navigation-settings-title', item.title));
    bindReorder(row, { commit() {
      const visibleOrder = [...elements.navigationSettingsList.querySelectorAll('.navigation-settings-item')].map((node) => node.dataset.navigationKey);
      const visibleSet = new Set(visibleOrder);
      const reordered = [...visibleOrder];
      let index = 0;
      settings.navigation.rowOrder = (settings.navigation.rowOrder || []).map((key) => visibleSet.has(key) ? reordered[index++] : key);
      for (const key of allNavigationDefinitions().map((item) => item.key)) {
        if (!settings.navigation.rowOrder.includes(key)) settings.navigation.rowOrder.push(key);
      }
      saveSettings();
      renderWorkspaceTabs();
    } });
    elements.navigationSettingsList.append(row);
  });

  elements.navigationVisibilityList.replaceChildren();
  definitions.forEach((item) => {
    const label = createElement('label', 'navigation-visibility-row');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = isNavigationVisible(item.key);
    checkbox.addEventListener('change', () => {
      const visibleCount = definitions.filter((entry) => entry.key !== item.key && entry.kind !== 'divider' && isNavigationVisible(entry.key)).length;
      if (!checkbox.checked && visibleCount === 0) {
        checkbox.checked = true;
        showError('At least one navigation item must remain visible.');
        return;
      }
      navigationVisibility()[item.key] = checkbox.checked;
      if (!checkbox.checked && settings.navigation.startTab === item.key) {
        const next = workspaceTabDefinitions().find((entry) => entry.key !== item.key);
        settings.navigation.startTab = next?.key || 'core:tests';
      }
      saveSettings();
      renderWorkspaceTabs();
      renderSettingsNavigation();
    });
    label.append(checkbox, createElement('span', '', item.title));
    elements.navigationVisibilityList.append(label);
  });
}

function switchWorkspaceTab(key) {
  const item = workspaceTabDefinitions().find((entry) => entry.key === key);
  if (!item) return;
  if (item.kind === 'tests') { showBuiltInHomePage(); return; }
  if (item.kind === 'storage') { openStorageScreen(); return; }
  if (item.kind === 'edit-csv') { openCsvEditorWorkspaceTab(); return; }
  openExtensionTab(item.extensionId, item.id);
}

function refreshStartupTabOptions() {
  const select = elements.startupTabSelect;
  if (!select) return;
  const definitions = workspaceTabDefinitions();
  const previous = settings.navigation?.startTab || 'core:tests';
  select.replaceChildren();
  definitions.forEach((item) => {
    const option = document.createElement('option');
    option.value = item.key;
    option.textContent = item.title;
    select.append(option);
  });
  const chosen = definitions.some((item) => item.key === previous) ? previous : definitions[0]?.key;
  if (chosen) {
    select.value = chosen;
    if (chosen !== previous) { settings.navigation.startTab = chosen; saveSettings(); }
  }
}

function renderWorkspaceTabs() {
  if (!elements.workspaceTabs) return;
  const row = elements.workspaceTabs;
  const menuItems = [elements.fileMenuButton?.parentElement, elements.extensionsMenuButton?.parentElement, elements.helpMenuButton, elements.settingsMenuButton].filter(Boolean);
  const divider = elements.menuDivider;
  const definitions = workspaceTabDefinitions();
  const tabItems = definitions.map((item) => {
    const active = item.kind === 'tests'
      ? !activeWorkspaceTab
      : item.kind === 'storage'
        ? activeWorkspaceTab?.builtin === 'storage'
        : item.kind === 'edit-csv'
          ? activeWorkspaceTab?.builtin === 'edit-csv'
          : activeWorkspaceTab?.extensionId === item.extensionId && activeWorkspaceTab?.id === item.id;
    const button = createElement('button', `workspace-tab navigation-item${active ? ' is-active' : ''}`, item.title);
    button.type = 'button';
    button.dataset.tabKey = item.key;
    button.dataset.navigationKey = item.key;
    button.addEventListener('click', () => switchWorkspaceTab(item.key));
    return button;
  });
  const dividerItem = divider || createElement('span', 'menu-vertical-divider');
  dividerItem.dataset.navigationKey = 'menu:divider';
  const itemMap = new Map([...menuItems, ...tabItems, dividerItem].map((item) => [item.dataset.navigationKey, item]));
  const definitionsAll = allNavigationDefinitions();
  const knownKeys = definitionsAll.map((item) => item.key);
  const savedOrder = Array.isArray(settings.navigation?.rowOrder) ? [...new Set(settings.navigation.rowOrder)] : [];
  const orderedKeys = [...savedOrder, ...knownKeys.filter((key) => !savedOrder.includes(key))];
  settings.navigation = settings.navigation || {};
  settings.navigation.rowOrder = orderedKeys;
  const visibleKeys = orderedKeys.filter((key) => itemMap.has(key) && isNavigationVisible(key));
  row.replaceChildren();
  for (const key of visibleKeys) {
    const item = itemMap.get(key);
    if (item) row.append(item);
  }
  const active = row.querySelector('.is-active');
  if (active && matchMedia('(max-width: 760px)').matches) {
    requestAnimationFrame(() => {
      if (!active.isConnected || row.classList.contains('expanded')) return;
      const box = active.getBoundingClientRect();
      if (box.right > row.clientWidth || box.left < 0) {
        const first = row.querySelector('.workspace-tab').getBoundingClientRect();
        row.scrollLeft += (box.right - first.left <= row.clientWidth - 12 ? first.left : box.left) - 6;
      }
    });
  }
  refreshStartupTabOptions();
}

function openStorageScreen() {
  activeHomePage = null;
  activeWorkspaceTab = { builtin: 'storage' };
  renderWorkspaceTabs();
  renderStorage();
  showScreen('storage');
}

function renderExtensionMenu() {
  elements.extensionMenuItems.replaceChildren();
  extensionContributions.forEach((contributions, extensionId) => {
    const menuCommandIds = new Set(contributions.menu.map((entry) => entry.command));
    contributions.menu.forEach((entry) => {
      const button = createElement('button', 'menu-command', extensionLocalizedText(extensionId, entry.titleKey, entry.title));
      button.type = 'button';
      button.addEventListener('click', () => dispatchExtensionCommand(extensionId, entry.command));
      elements.extensionMenuItems.append(button);
    });
    contributions.commands.filter((entry) => !menuCommandIds.has(entry.id)).forEach((entry) => {
      const button = createElement('button', 'menu-command', extensionLocalizedText(extensionId, entry.titleKey, entry.title));
      button.type = 'button';
      button.addEventListener('click', () => dispatchExtensionCommand(extensionId, entry.id));
      elements.extensionMenuItems.append(button);
    });
  });
}

async function loadTests() {
  const sources = [];
  const names = new Set();
  for (const file of await storeGetAll('files')) {
    if (classifyStoredFile(file) !== 'csv' || !file.blob || file.blob.size > MAX_FILE_SIZE) continue;
    try {
      const parsed = buildQuestions(await file.blob.text());
      sources.push({ ...parsed, name:file.name, label:file.displayName || file.packageName || file.name,
        subject:parsed.subject || file.manifest?.subject, variant:file.manifest?.variant });
      names.add(file.name);
    } catch { /* A stored CSV need not be a playable test. */ }
  }
  for (const test of library.tests) {
    if (names.has(test.sourceFileName)) continue;
    const { title: name, questions } = test;
    sources.push({ name, questions, subject: questions[0]?.subject, format: formatOf(questions) });
  }
  return sources;
}

function openExtensionTab(extensionId, tabId) {
  const record = extensionManager.get(extensionId);
  const entry = extensionContributions.get(extensionId)?.tabs.find((tab) => tab.id === tabId);
  if (!record || !entry) return;
  activeWorkspaceTab = { extensionId, id: tabId };
  renderWorkspaceTabs();
  if (entry.mount) {
    const container = elements.extensionTabView;
    let view;
    for (const child of container.children) {
      child.hidden = child.ownerId !== extensionId || child.tabId !== tabId;
      if (!child.hidden) view = child;
    }
    if (view) view.controller?.refresh();
    else {
      view = createElement('div');
      Object.assign(view, { ownerId: extensionId, tabId });
      container.append(view);
      entry.mount(view, { loadTests, writeQuestionText,
        importPackage: extensionHasPermission(record, 'files.storage') ? async file => {
          if (!view.isConnected || !extensionHasPermission(record, 'files.storage')) throw new Error(i18n.t('error.extensionPermission'));
          if (!(file instanceof File) || !/\.test\.zip$/i.test(file.name) || file.size > 3 * MAX_FILE_SIZE)
            throw new Error(i18n.t('error.packageTooLarge', {name:file.name}));
          await importPackage(file);
          if (!storageIsPersistent()) showError(i18n.t('storage.temporary'));
        } : undefined,
      }).then(controller => {
        if (!view.isConnected) return controller?.dispose();
        view.controller = controller;
        return controller.refresh();
      }).catch(error => {
        if (!view.isConnected) return;
        view.remove();
        showError(error.message);
      });
    }
  } else renderSandboxView(elements.extensionTabView, entry.html, 'extension-view-frame', record, tabId);
  openTransientScreen('extensionTab');
}

function dispatchExtensionCommand(extensionId, commandId, detail = {}) {
  const runtime = activeRuntimes.get(extensionId);
  if (runtime) runtime.port.postMessage({ type: 'command', id: commandId, detail });
  closeMenus();
}

function runtimeBootstrap(sourceBase64, permissions = []) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'"></head><body><script>
(() => {
  let port = null;
  let requestId = 0;
  const listeners = new Map();
  const pending = new Map();
  const grantedPermissions = new Set(${JSON.stringify(permissions)});
  const requirePermission = (permission) => {
    if (!grantedPermissions.has(permission)) throw new Error('Missing permission: ' + permission);
  };
  const send = (type, data = {}) => port && port.postMessage({ type, ...data });
  const request = (method, args) => new Promise((resolve, reject) => {
    const id = ++requestId;
    pending.set(id, { resolve, reject });
    send('request', { id, method, args });
  });
  const api = {
    version: '1.0.0',
    appVersion: '${APP_VERSION}',
    commands: { register: (item) => { requirePermission('commands'); send('register', { category: 'command', data: item }); } },
    events: { on: (name, callback) => { requirePermission('events'); if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(callback); return () => listeners.get(name)?.delete(callback); } },
    storage: {
      get: (key) => { requirePermission('storage'); return request('storage.get', { key }); },
      set: (key, value) => { requirePermission('storage'); return request('storage.set', { key, value }); }
    },
    tests: {
      list: () => { requirePermission('tests.read'); return request('tests.list', {}); },
      read: (id) => { requirePermission('tests.read'); return request('tests.read', { id }); },
      create: (data) => { requirePermission('tests.write'); return request('tests.create', data); }
    },
    files: { download: (data) => { requirePermission('files.download'); return request('files.download', data); } },
    localFiles: { create: (data) => { requirePermission('files.storage'); return request('files.storage.create', data); }, list: () => { requirePermission('files.storage'); return request('files.storage.list', {}); }, remove: (name) => { requirePermission('files.storage'); return request('files.storage.delete', { name }); } },
    assets: { create: (data) => { requirePermission('assets.write'); return request('assets.create', data); }, remove: (id) => { requirePermission('assets.write'); return request('assets.remove', { id }); } },
    clipboard: { writeText: (text) => { requirePermission('clipboard.write'); return request('clipboard.write', { text }); } },
    i18n: { t: (key, variables = {}) => { requirePermission('i18n'); return request('i18n.translate', { key, variables }); } },
    ui: {
      registerHomePanel: (data) => { requirePermission('ui.home'); send('register', { category: 'home', data }); },
      registerHomePage: (data) => { requirePermission('ui.home'); send('register', { category: 'homePage', data }); },
      registerTab: (data) => { requirePermission('ui.tabs'); send('register', { category: 'tab', data }); },
      removeTab: (id) => { requirePermission('ui.tabs'); send('register', { category: 'removeTab', data: { id } }); },
      addMenuItem: (data) => { requirePermission('ui.menu'); send('register', { category: 'menu', data }); },
      setQuestionStatus: (text) => { requirePermission('ui.questions'); return request('questions.status', { text }); },
      listQuestionActions: () => { requirePermission('ui.questions'); return request('questions.actions', {}); },
      addQuestionAction: (data) => { requirePermission('ui.questions'); send('register', { category: 'questionAction', data }); },
      addResultAction: (data) => { requirePermission('ui.results'); send('register', { category: 'resultAction', data }); },
      registerRenderer: (data) => { requirePermission('ui.renderers'); send('register', { category: 'renderer', data }); },
      setTheme: (theme) => { requirePermission('ui.theme'); send('theme', { theme }); },
      notify: (message) => { requirePermission('ui.notify'); send('notify', { message: String(message).slice(0, 500) }); }
    }
  };
  window.addEventListener('message', (event) => {
    if (event.source !== parent || event.data?.type !== 'TF_INIT' || !event.ports?.[0]) return;
    port = event.ports[0];
    port.onmessage = async ({ data }) => {
      if (data.type === 'response') {
        const waiter = pending.get(data.id);
        if (!waiter) return;
        pending.delete(data.id);
        data.error ? waiter.reject(new Error(data.error)) : waiter.resolve(data.result);
      } else if (data.type === 'event') {
        (listeners.get(data.name) || []).forEach((callback) => { try { callback(data.detail); } catch (error) { console.error(error); } });
      } else if (data.type === 'command') {
        (listeners.get('command') || []).forEach((callback) => { try { callback(data.id, data.detail || {}); } catch (error) { console.error(error); } });
      }
    };
    port.start();
    window.Testforge = api;
    const encoded = ${JSON.stringify(sourceBase64)};
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const source = new TextDecoder().decode(bytes);
    const script = document.createElement('script');
    script.textContent = source;
    document.body.append(script);
    const extension = window.TestforgeExtension;
    if (!extension || typeof extension.activate !== 'function') { send('log', { level: 'error', message: 'entry must define TestforgeExtension.activate(api)' }); return; }
    try { extension.activate(api); send('ready'); } catch (error) { send('log', { level: 'error', message: String(error?.stack || error) }); }
  }, { once: false });
})();
</script></body></html>`;
}

function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

async function startFeatureExtension(record) {
  stopFeatureExtension(record);
  const source = extensionFileText(record, record.manifest.entry);
  const frame = document.createElement('iframe');
  frame.className = 'extension-runtime-frame';
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.srcdoc = runtimeBootstrap(encodeBase64(source), record.manifest.permissions || []);
  const channel = new MessageChannel();
  const runtime = { frame, port: channel.port1, record };
  activeRuntimes.set(record.id, runtime);

  const ready = new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('The extension did not finish activation within 8 seconds.')), 8000);
    channel.port1.onmessage = async ({ data }) => {
      try {
        if (data.type === 'ready') {
          window.clearTimeout(timeout);
          channel.port1.postMessage({ type: 'event', name: 'app:ready', detail: { version: APP_VERSION } });
          resolve(true);
        } else if (data.type === 'register') addExtensionContribution(record, data.category, data.data || {});
        else if (data.type === 'notify') {
          if (!extensionHasPermission(record, 'ui.notify')) throw new Error('Missing permission: ui.notify');
          showExtensionNotice(data.message);
        }
        else if (data.type === 'theme') applyExtensionTheme(record, data.theme || {});
        else if (data.type === 'request') await handleExtensionRequest(record, channel.port1, data);
        else if (data.type === 'log') {
          console[data.level === 'error' ? 'error' : 'log'](`[Extension ${record.id}]`, data.message);
          if (data.level === 'error') {
            window.clearTimeout(timeout);
            reject(new Error(data.message));
          }
        }
      } catch (error) {
        console.error(`[Extension ${record.id}]`, error);
        if (data.type === 'request') channel.port1.postMessage({ type: 'response', id: data.id, error: error.message });
      }
    };
  });

  frame.addEventListener('load', () => {
    frame.contentWindow.postMessage({ type: 'TF_INIT' }, '*', [channel.port2]);
  }, { once: true });
  document.body.append(frame);
  try {
    await ready;
  } catch (error) {
    stopFeatureExtension(record);
    throw error;
  }
}

function stopFeatureExtension(record) {
  const runtime = activeRuntimes.get(record.id);
  if (runtime) {
    runtime.port.close();
    runtime.frame.remove();
    activeRuntimes.delete(record.id);
  }
  removeExtensionContributions(record.id);
  const currentAccent = settings.appearance.accentColor;
  document.documentElement.style.setProperty('--accent', currentAccent);
  document.documentElement.style.setProperty('--accent-hover', shadeColor(currentAccent, -12));
}

async function handleExtensionRequest(record, port, request) {
  const { id, method, args = {} } = request;
  const permissions = record.manifest.permissions || [];
  const requirePermission = (permission) => {
    if (!permissions.includes(permission)) throw new Error(`Missing permission: ${permission}`);
  };
  let result;
  if (method === 'questions.status') {
    requirePermission('ui.questions');
    if (typeof args.text !== 'string' || args.text.length > 64) throw new Error('Expected up to 64 characters.');
    getContributionList(record.id).status = args.text.trim();
    renderQuestionStatus();
  } else if (method === 'questions.actions') {
    requirePermission('ui.questions');
    result = [...toolbar.querySelectorAll('button')].map((button) => {
      const action = toolbarHandlers.get(button);
      return { id: action.id, extensionId: action.extensionId || null, side: action.side || 'left',
        title: button.getAttribute('aria-label') || button.title };
    });
  } else if (method === 'storage.get' || method === 'storage.set') {
    requirePermission('storage');
    if (typeof args.key !== 'string' || !/^[a-zA-Z0-9._-]{1,100}$/.test(args.key)) throw new Error('Storage keys must be 1–100 simple characters.');
    const key = `${record.id}:${args.key}`;
    if (method === 'storage.get') {
      const stored = await storeGet('extensionStorage', key);
      result = stored ? stored.value : null;
    } else {
      const encoded = JSON.stringify(args.value);
      if (encoded.length > 100000) throw new Error('An extension storage value cannot exceed 100 KB.');
      await storePut('extensionStorage', { key, extensionId: record.id, value: args.value, kind: /^(settings|preferences)([.:]|$)|^prompt$/i.test(args.key) ? 'setting' : 'data' });
      result = true;
    }
  } else if (method === 'tests.list') {
    requirePermission('tests.read');
    result = library.tests.map((test) => ({ id: test.id, title: test.title, fileName: test.fileName, format: formatOf(test.questions), subject: test.questions[0]?.subject, questionCount: test.questions.length }));
  } else if (method === 'tests.read') {
    requirePermission('tests.read');
    const test = getTestById(args.id);
    result = test ? { id: test.id, title: test.title, format: formatOf(test.questions), subject: test.questions[0]?.subject, questions: test.questions.map((question) => ({ type: question.type, question: question.question, options: [...question.options], answers: [...question.answers], ...(question.points ? { points: question.points } : {}) })) } : null;
  } else if (method === 'tabs.remove') {
    requirePermission('ui.tabs');
    if (typeof args.id !== 'string' || !args.id.trim() || args.id.length > 80) throw new Error('A valid tab id is required.');
    const contributions = extensionContributions.get(record.id);
    discardTabViews(record.id, args.id);
    if (contributions) contributions.tabs = contributions.tabs.filter((entry) => entry.id !== args.id);
    if (activeWorkspaceTab?.extensionId === record.id && activeWorkspaceTab?.id === args.id) showBuiltInHomePage();
    renderWorkspaceTabs();
    result = true;
  } else if (method === 'i18n.translate') {
    requirePermission('i18n');
    const key = typeof args.key === 'string' ? args.key.slice(0, 200) : '';
    if (!key) throw new Error('A translation key is required.');
    const locale = settings.localization?.locale || 'en';
    const stored = await storeGet('extensionStorage', `${record.id}:localization.${locale}`);
    const translated = lookupCatalogValue(stored?.value, key);
    const sourcePath = record.manifest.localization?.source || 'locales/en.json';
    let sourceCatalog = {};
    try { sourceCatalog = JSON.parse(extensionFileText(record, sourcePath)); } catch { sourceCatalog = {}; }
    const source = lookupCatalogValue(sourceCatalog, key);
    const message = typeof translated === 'string' ? translated : (typeof source === 'string' ? source : key);
    result = interpolateMessage(message, args.variables || {});
  } else if (method === 'assets.create') {
    requirePermission('assets.write');
    const filename = typeof args.filename === 'string' ? args.filename.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120) : 'image';
    const mimeType = typeof args.mimeType === 'string' ? args.mimeType.toLowerCase() : '';
    const dataBase64 = typeof args.dataBase64 === 'string' ? args.dataBase64 : '';
    if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(mimeType)) throw new Error('Only PNG, JPEG, GIF and WebP images are supported.');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(dataBase64) || dataBase64.length > 8 * 1024 * 1024) throw new Error('The encoded image is invalid or too large.');
    const binary = atob(dataBase64);
    if (!binary.length || binary.length > 6 * 1024 * 1024) throw new Error('An image cannot exceed 6 MB.');
    const id = makeId();
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const blob = new Blob([bytes], { type: mimeType });
    await storePut('assets', { key: `${QUESTION_IMAGE_PREFIX}${id}`, id, kind: 'question-image', filename, blob });
    result = { id, uri: `tfasset://${id}`, filename, size: blob.size, mimeType };
  } else if (method === 'assets.remove') {
    requirePermission('assets.write');
    if (typeof args.id !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(args.id)) throw new Error('A valid image asset id is required.');
    await storeDelete('assets', `${QUESTION_IMAGE_PREFIX}${args.id}`);
    result = true;
  } else if (method === 'clipboard.write') {
    requirePermission('clipboard.write');
    if (typeof args.text !== 'string' || args.text.length > 100000) throw new Error('Clipboard text must be a string no longer than 100 KB.');
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(args.text); copied = true; }
      catch { /* Use the legacy host-document fallback below. */ }
    }
    if (!copied) {
      const field = document.createElement('textarea');
      field.value = args.text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.left = '-10000px';
      document.body.append(field);
      field.select();
      copied = document.execCommand('copy');
      field.remove();
    }
    if (!copied) throw new Error('Clipboard access is unavailable in this browser context.');
    result = true;
  } else if (method === 'files.storage.create') {
    requirePermission('files.storage');
    const filename = safeStorageFileName(args.filename || 'file.txt');
    let blob;
    if (typeof args.content === 'string') blob = new Blob([args.content], { type: args.mimeType || 'text/plain;charset=utf-8' });
    else if (typeof args.dataBase64 === 'string' && /^[A-Za-z0-9+/]*={0,2}$/.test(args.dataBase64) && args.dataBase64.length <= 16 * 1024 * 1024) {
      const binary = atob(args.dataBase64);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      blob = new Blob([bytes], { type: args.mimeType || 'application/octet-stream' });
    } else throw new Error('Provide file content or base64 data.');
    const stored = await saveStorageBlob(filename, blob);
    result = { name: stored.name, mimeType: stored.mimeType, size: stored.size, uri: `storage://${encodeURIComponent(stored.name)}` };
    if (!elements.storageScreen.hidden) renderStorage();
  } else if (method === 'files.storage.list') {
    requirePermission('files.storage');
    result = (await storeGetAll('files')).filter(file => !file.isDirectory).map((file) => ({ name: file.name, displayName:displayName(file), mimeType: file.mimeType, size: file.size || file.blob?.size || 0, createdAt: file.createdAt || 0 }));
  } else if (method === 'files.storage.delete') {
    requirePermission('files.storage');
    if (typeof args.name !== 'string' || !args.name || args.name.includes('/') || args.name.includes('\\')) throw new Error('A valid storage file name is required.');
    if ((await storeGet('files', args.name))?.isDirectory) throw new Error('Expected a file.');
    result = await storeDelete('files', args.name);
    releaseFileUrls(args.name);
    if (!elements.storageScreen.hidden) renderStorage();
  } else if (method === 'files.download') {
    requirePermission('files.download');
    const filename = typeof args.filename === 'string' ? args.filename.replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 120) : '';
    const content = typeof args.content === 'string' ? args.content : '';
    if (!filename) throw new Error('A valid download filename is required.');
    if (new TextEncoder().encode(content).byteLength > 10 * 1024 * 1024) throw new Error('An extension download cannot exceed 10 MB.');
    const mimeType = typeof args.mimeType === 'string' && /^[a-z0-9.+-]+\/[a-z0-9.+-]+(?:;charset=utf-8)?$/i.test(args.mimeType)
      ? args.mimeType : 'text/plain;charset=utf-8';
    downloadBlob(filename, new Blob([content], { type: mimeType }));
    result = true;
  } else if (method === 'tests.create') {
    requirePermission('tests.write');
    const title = typeof args.title === 'string' ? args.title.trim().slice(0, 160) : '';
    if (!title) throw new Error('A test title is required.');
    if (!Array.isArray(args.questions) || !args.questions.length || args.questions.length > 20000) throw new Error('A test must contain between 1 and 20,000 questions.');
    const questions = args.questions.map((question, index) => {
      return createQuestionRecord(question, { label: `Question ${index + 1}` }).question;
    });
    if (formatOf(questions) !== DEFAULT || args.questions.some(q => q.format && q.format !== DEFAULT))
      throw new Error('Tests accepts only Default format.');
    const test = addImportedTest(`${title}.csv`, questions, title, null);
    if (typeof args.parentTestId === 'string' && getTestById(args.parentTestId)) test.parentTestId = args.parentTestId;
    if (!saveLibrary()) {
      library.tests = library.tests.filter((item) => item.id !== test.id);
      throw new Error('The test could not be saved to local storage.');
    }
    renderLibrary(!elements.libraryScreen.hidden || !elements.emptyScreen.hidden);
    if (!elements.storageScreen.hidden) renderStorage();
    publishEvent('test:created', { id: test.id, title: test.title, questionCount: questions.length, parentTestId: args.parentTestId || null });
    result = { id: test.id, title: test.title, questionCount: questions.length };
  } else {
    throw new Error(`Unknown extension API method: ${method}`);
  }
  port.postMessage({ type: 'response', id, result });
}

function applyExtensionTheme(record, theme) {
  if (!extensionHasPermission(record, 'ui.theme')) throw new Error(i18n.t('error.extensionPermission'));
  if (theme.accent && /^#[0-9a-f]{6}$/i.test(theme.accent)) {
    document.documentElement.style.setProperty('--accent', theme.accent);
    document.documentElement.style.setProperty('--accent-hover', shadeColor(theme.accent, -12));
  }
}

function showExtensionNotice(message) {
  elements.errorMessage.textContent = String(message).slice(0, 500);
  elements.errorToast.classList.add('notice-toast');
  elements.errorToast.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => {
    elements.errorToast.classList.remove('notice-toast');
    hideError();
  }, 2600);
}

async function enableLocalizationExtension(record) {
  const path = `locales/${record.manifest.locale}.json`;
  const catalog = JSON.parse(extensionFileText(record, path));
  localizationCatalogs.set(record.id, catalog);
  applyLocalization();
}

function disableLocalizationExtension(record) {
  localizationCatalogs.delete(record.id);
  if (settings.localization.locale === record.manifest.locale) {
    settings.localization.locale = 'en';
    saveSettings();
  }
  applyLocalization();
}

registerDefaultTypes(extensionManager, {
  featureEnable: startFeatureExtension,
  featureDisable: stopFeatureExtension,
  localizationEnable: enableLocalizationExtension,
  localizationDisable: disableLocalizationExtension,
});

async function initialiseExtensions() {
  await extensionManager.loadInstalled();
  // Activate enabled packages after their dependencies, without blocking the app on a broken package.
  const pending = new Map(extensionManager.list().filter((record) => record.enabled).map((record) => [record.id, record]));
  while (pending.size) {
    let progressed = false;
    for (const [id, record] of [...pending]) {
      const dependencies = record.manifest.dependencies || [];
      if (dependencies.some((dependency) => pending.has(dependency))) continue;
      pending.delete(id);
      progressed = true;
      const missingDependency = dependencies.find((dependency) => !extensionManager.get(dependency)?.enabled);
      try {
        if (!checkVersionRange(APP_VERSION, record.manifest.engines.testforge)) throw new Error(`This extension requires Testforge ${record.manifest.engines.testforge}.`);
        if (missingDependency) throw new Error(`Dependency is missing or disabled: ${missingDependency}.`);
        if (record.manifest.type === 'localization') await enableLocalizationExtension(record);
        else await startFeatureExtension(record);
      } catch (error) {
        console.error(`Could not activate extension ${record.id}.`, error);
        record.enabled = false;
        await storePut('extensions', record);
      }
    }
    if (!progressed) {
      for (const record of pending.values()) {
        console.error(`Could not activate extension ${record.id}: dependency cycle detected.`);
        record.enabled = false;
        await storePut('extensions', record);
      }
      pending.clear();
    }
  }
  await refreshExtensionLocaleCache();
  applyLocalization();
  renderExtensions();
  renderWorkspaceTabs();
}

async function installExtensionFile(file) {
  if (!file) return;
  hideError();
  let installedRecord = null;
  try {
    installedRecord = await extensionManager.install(file);
    if (installedRecord.manifest.type === 'localization') await enableLocalizationExtension(installedRecord);
    else await startFeatureExtension(installedRecord);
    await refreshExtensionLocaleCache();
    renderWorkspaceTabs();
    renderExtensionMenu();
    renderQuestionExtensionActions();
    renderResultExtensionActions();
    renderExtensions();
    showScreen('extensions');
    showExtensionNotice(i18n.t('extensions.installed', { name: installedRecord.manifest.name }));
  } catch (error) {
    if (installedRecord) {
      installedRecord.enabled = false;
      await storePut('extensions', installedRecord).catch(() => {});
      extensionManager.items.set(installedRecord.id, installedRecord);
      stopFeatureExtension(installedRecord);
    }
    showError(i18n.t('error.invalidArchive', { message: error instanceof Error ? error.message : 'unknown error' }));
  }
}

function flattenTranslationStrings(value, prefix = '', output = new Map()) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    if (typeof value === 'string' && prefix) output.set(prefix, value);
    return output;
  }
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === 'string') output.set(path, child);
    else flattenTranslationStrings(child, path, output);
  }
  return output;
}

function translationPlaceholders(value) {
  return [...new Set(String(value).match(/\{([a-zA-Z0-9_.-]+)\}/g) || [])].sort();
}

function lookupCatalogValue(catalog, key) {
  if (!catalog || !key) return undefined;
  if (Object.hasOwn(catalog, key) && typeof catalog[key] === 'string') return catalog[key];
  return key.split('.').reduce((value, part) => value && typeof value === 'object' ? value[part] : undefined, catalog);
}

function interpolateMessage(message, variables = {}) {
  return String(message).replace(/\{([a-zA-Z0-9_.-]+)\}/g, (whole, key) => {
    const value = key.split('.').reduce((object, part) => object && typeof object === 'object' ? object[part] : undefined, variables);
    return value === undefined || value === null ? whole : String(value);
  });
}

function getExtensionSourceCatalog(record) {
  const explicit = record.manifest.localization?.source;
  const localeFile = explicit || (record.files || []).map((file) => file.path).find((path) => /^locales\/(en|source)\.json$/i.test(path))
    || (record.files || []).map((file) => file.path).find((path) => /^locales\/[^/]+\.json$/i.test(path));
  if (localeFile) {
    try {
      const catalog = JSON.parse(extensionFileText(record, localeFile));
      if (catalog && typeof catalog === 'object' && !Array.isArray(catalog)) return catalog;
    } catch (error) {
      console.warn(`Could not read source strings for ${record.id}.`, error);
    }
  }
  return {
    extension: {
      name: record.manifest.name,
      description: record.manifest.description,
    },
  };
}

function openExtensionLocalization(record) {
  if (!record || record.manifest.type === 'localization') return;
  const source = getExtensionSourceCatalog(record);
  localizationTargetExtensionId = record.id;
  elements.extensionLocalizationTitle.textContent = `Localization · ${record.manifest.name}`;
  elements.extensionLocalizationLocale.value = settings.localization.locale && settings.localization.locale !== 'en'
    ? settings.localization.locale : 'uk';
  elements.extensionLocalizationSource.value = JSON.stringify(source, null, 2);
  elements.extensionLocalizationTranslation.value = '';
  elements.extensionLocalizationSourceCount.textContent = `${flattenTranslationStrings(source).size} source strings`;
  elements.extensionLocalizationStatus.textContent = 'Copy source strings, translate values, then load or save the JSON translation.';
  elements.extensionLocalizationBackdrop.hidden = false;
  loadExtensionTranslation();
  elements.extensionLocalizationTranslation.focus();
}

async function copyExtensionSourceStrings() {
  const source = elements.extensionLocalizationSource.value;
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(source);
    else {
      elements.extensionLocalizationSource.focus();
      elements.extensionLocalizationSource.select();
      if (!document.execCommand('copy')) throw new Error('Clipboard access is unavailable.');
    }
    elements.extensionLocalizationStatus.textContent = 'Source strings copied.';
  } catch (error) {
    elements.extensionLocalizationStatus.textContent = error.message;
  }
}

async function loadExtensionTranslation() {
  const extensionId = localizationTargetExtensionId;
  const locale = elements.extensionLocalizationLocale.value.trim();
  if (!extensionId || !/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})?$/.test(locale)) {
    elements.extensionLocalizationStatus.textContent = 'Enter a valid locale code, for example uk or de-DE.';
    return;
  }
  const saved = await storeGet('extensionStorage', `${extensionId}:localization.${locale}`);
  if (saved?.value) {
    elements.extensionLocalizationTranslation.value = JSON.stringify(saved.value, null, 2);
    elements.extensionLocalizationStatus.textContent = `Loaded saved ${locale} translation.`;
  } else {
    elements.extensionLocalizationTranslation.value = elements.extensionLocalizationSource.value;
    elements.extensionLocalizationStatus.textContent = `No ${locale} translation exists yet. Source JSON was copied into the editor as a starting point.`;
  }
}

async function saveExtensionTranslation() {
  const extensionId = localizationTargetExtensionId;
  const locale = elements.extensionLocalizationLocale.value.trim();
  if (!extensionId) return;
  if (!/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})?$/.test(locale)) {
    elements.extensionLocalizationStatus.textContent = 'Enter a valid locale code, for example uk or de-DE.';
    return;
  }
  try {
    const source = JSON.parse(elements.extensionLocalizationSource.value);
    const translated = JSON.parse(elements.extensionLocalizationTranslation.value);
    if (!translated || typeof translated !== 'object' || Array.isArray(translated)) throw new Error('Translation must be a JSON object.');
    const sourceStrings = flattenTranslationStrings(source);
    const translatedStrings = flattenTranslationStrings(translated);
    const missing = [...sourceStrings.keys()].filter((key) => !translatedStrings.has(key));
    const extra = [...translatedStrings.keys()].filter((key) => !sourceStrings.has(key));
    if (missing.length || extra.length) {
      const parts = [];
      if (missing.length) parts.push(`Missing keys: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}`);
      if (extra.length) parts.push(`Unknown keys: ${extra.slice(0, 5).join(', ')}${extra.length > 5 ? '…' : ''}`);
      throw new Error(parts.join('. '));
    }
    for (const [key, sourceValue] of sourceStrings) {
      const translatedValue = translatedStrings.get(key);
      if (JSON.stringify(translationPlaceholders(sourceValue)) !== JSON.stringify(translationPlaceholders(translatedValue))) {
        throw new Error(`Placeholder mismatch in “${key}”. Keep placeholders such as {count} unchanged.`);
      }
    }
    const key = `${extensionId}:localization.${locale}`;
    await storePut('extensionStorage', { key, extensionId, kind: 'localization', locale, value: translated, updatedAt: Date.now() });
    if (locale === (settings.localization?.locale || 'en')) {
      const cached = extensionLocaleCache.get(extensionId) || { source, translated: null };
      extensionLocaleCache.set(extensionId, { ...cached, source, translated });
      renderWorkspaceTabs();
      renderQuestionExtensionActions();
      renderResultExtensionActions();
      renderExtensionMenu();
      if (!elements.libraryScreen.hidden) renderHomeContributions();
    }
    publishEvent('extension:localization-updated', { extensionId, locale });
    if (!elements.extensionTabScreen.hidden && activeWorkspaceTab?.extensionId === extensionId) {
      const activeId = activeWorkspaceTab.id;
      openExtensionTab(extensionId, activeId);
    }
    elements.extensionLocalizationStatus.textContent = `Saved ${locale} translation (${translatedStrings.size} strings).`;
    showExtensionNotice(`Localization saved for ${extensionManager.get(extensionId)?.manifest.name || extensionId}.`);
  } catch (error) {
    elements.extensionLocalizationStatus.textContent = error.message;
  }
}

function renderExtensions() {
  elements.extensionsList.replaceChildren();
  const records = extensionManager.list();
  if (!records.length) {
    elements.extensionsList.append(createElement('p', 'extensions-empty', i18n.t('extensions.empty')));
  }
  records.forEach((record) => {
    const card = createElement('article', 'extension-card');
    const details = createElement('div', 'extension-details');
    const titleRow = createElement('div', 'extension-title-row');
    titleRow.append(createElement('h2', '', record.manifest.name));
    const kind = record.manifest.type === 'localization' ? i18n.t('extensions.localization') : i18n.t('extensions.feature');
    titleRow.append(createElement('span', 'extension-kind', kind));
    const compatible = checkVersionRange(APP_VERSION, record.manifest.engines.testforge);
    titleRow.append(createElement('span', `extension-compatibility${compatible ? ' is-compatible' : ' is-incompatible'}`, compatible ? i18n.t('extensions.compatible') : i18n.t('extensions.incompatible')));
    details.append(titleRow);
    details.append(createElement('p', 'extension-description', record.manifest.description));
    details.append(createElement('p', 'extension-meta', `${record.manifest.author} · v${record.manifest.version} · ${record.manifest.id}`));
    const actions = createElement('div', 'extension-actions');
    const toggle = createElement('button', 'small-button', record.enabled ? i18n.t('extensions.disable') : i18n.t('extensions.enable'));
    toggle.type = 'button';
    toggle.disabled = !compatible && !record.enabled;
    toggle.addEventListener('click', async () => {
      try {
        await extensionManager.setEnabled(record.id, !record.enabled);
        if (record.manifest.type === 'localization') applyLocalization();
        renderExtensions();
      } catch (error) { showError(i18n.t('error.extensionActionFailed', { message: error.message })); }
    });
    const remove = createElement('button', 'small-button danger-button', i18n.t('extensions.remove'));
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      if (!window.confirm(i18n.t('extensions.confirmRemove'))) return;
      try {
        await extensionManager.remove(record.id);
        await removeExtensionStorage(record.id);
        if (record.manifest.type === 'localization') applyLocalization();
        renderExtensions();
      } catch (error) { showError(i18n.t('error.extensionActionFailed', { message: error.message })); }
    });
    const localize = createElement('button', 'small-button extension-localize-button', i18n.t('extensions.editLocalization'));
    localize.type = 'button';
    localize.disabled = record.manifest.type === 'localization';
    localize.title = record.manifest.type === 'localization' ? i18n.t('extensions.localizationPackInfo') : i18n.t('extensions.editLocalizationHint');
    localize.addEventListener('click', () => openExtensionLocalization(record).catch((error) => showError(`Could not open localization editor: ${error.message}`)));
    actions.append(toggle, localize, remove);
    const status = createElement('span', `extension-status${record.enabled ? ' is-enabled' : ''}`, record.enabled ? i18n.t('extensions.enabled') : i18n.t('extensions.disabled'));
    card.append(details, status, actions);
    elements.extensionsList.append(card);
  });
  renderExtensionMenu();
  refreshLanguageSelect();
}

async function removeExtensionStorage(extensionId) {
  const keys = await storeGetAll('extensionStorage');
  for (const item of keys) if (item.extensionId === extensionId) await storeDelete('extensionStorage', item.key);
}

function openExtensions() {
  renderExtensions();
  openTransientScreen('extensions');
}

/* Configuration and portable workspace files */
function downloadBlob(fileName, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function downloadJson(fileName, value, mimeType = 'application/json') {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: `${mimeType};charset=utf-8` });
  downloadBlob(fileName, blob);
}

function bytesToBase64(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw new Error('A workspace contains invalid binary data.');
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function blobToBase64(blob) {
  return { data: bytesToBase64(new Uint8Array(await blob.arrayBuffer())), type: blob.type || 'application/octet-stream' };
}

async function exportConfiguration() {
  closeMenus();
  try {
    const background = await storeGet('assets', 'app-background');
    const configuration = {
      format: 'testforge-configuration',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: structuredClone(settings),
      preferences: { view: library.view, scale: library.scale },
      backgroundImage: background?.blob ? await blobToBase64(background.blob) : null,
    };
    downloadJson('testforge-configuration.json', configuration);
  } catch (error) {
    showError(`Configuration export failed: ${error.message}`);
  }
}

async function importConfigurationFile(file) {
  if (!file) return;
  try {
    if (file.size > 12 * 1024 * 1024) throw new Error('The configuration file is larger than 12 MB.');
    const configuration = JSON.parse(await file.text());
    if (configuration.format !== 'testforge-configuration' || !configuration.settings || typeof configuration.settings !== 'object') {
      throw new Error('This is not a Testforge configuration file.');
    }
    settings = deepMerge(DEFAULT_SETTINGS, configuration.settings);
    settings.questions.autoNextDelay = Math.min(5, Math.max(0.25, Number(settings.questions.autoNextDelay) || 1));
    if (!/^#[0-9a-f]{6}$/i.test(settings.appearance.backgroundColor)) settings.appearance.backgroundColor = DEFAULT_SETTINGS.appearance.backgroundColor;
    if (!/^#[0-9a-f]{6}$/i.test(settings.appearance.accentColor)) settings.appearance.accentColor = DEFAULT_SETTINGS.appearance.accentColor;
    if (configuration.preferences?.view === 'rows' || configuration.preferences?.view === 'grid') library.view = configuration.preferences.view;
    if (Number.isFinite(configuration.preferences?.scale)) library.scale = Math.max(30, Math.min(300, configuration.preferences.scale));
    saveSettings();
    saveLibrary();
    elements.automaticNext.checked = Boolean(settings.questions.automaticNext);
    elements.autoNextDelay.value = String(settings.questions.autoNextDelay);
    updateDelayLabel();
    if (configuration.backgroundImage?.data) {
      const imageBytes = base64ToBytes(configuration.backgroundImage.data);
      if (imageBytes.byteLength > 8 * 1024 * 1024) throw new Error('The saved background image is larger than 8 MB.');
      const blob = new Blob([imageBytes], { type: configuration.backgroundImage.type || 'image/png' });
      await storePut('assets', { key: 'app-background', blob });
    } else if (Object.hasOwn(configuration, 'backgroundImage') && configuration.backgroundImage === null) {
      await storeDelete('assets', 'app-background');
    }
    applyAppearance();
    await loadBackgroundImage();
    applyLocalization();
    if (!elements.libraryScreen.hidden) renderLibrary(false);
    showExtensionNotice('Configuration imported.');
  } catch (error) {
    showError(`Configuration import failed: ${error.message}`);
  }
}

function openWorkspaceExportDialog() {
  closeMenus();
  for (const checkbox of [elements.exportTests, elements.exportSettings, elements.exportExtensions, elements.exportFiles]) {
    checkbox.checked = true;
  }
  elements.workspaceExportBackdrop.hidden = false;
  elements.workspaceExportConfirm.focus();
}

function closeModal(name) {
  if (name === 'workspace-export' && !elements.workspaceExportBackdrop.hidden) {
    elements.workspaceExportBackdrop.hidden = true;
    elements.fileMenuButton.focus({ preventScroll: true });
  }
  if (name === 'extension-localization') {
    elements.extensionLocalizationBackdrop.hidden = true;
    localizationTargetExtensionId = null;
  }
}

function resourceReferences(test) {
  const files = new Set();
  const assets = new Set();
  const texts = [];
  for (const question of test.questions || []) {
    texts.push(question.question, ...(question.options || []), ...(question.answers || []));
  }
  for (const text of texts) {
    for (const match of String(text || '').matchAll(/storage:\/\/([^\s)\]]+)/g)) {
      let name = match[1];
      try { name = decodeURIComponent(name); } catch { /* Keep the original resource name. */ }
      files.add(name);
    }
    for (const match of String(text || '').matchAll(/tfasset:\/\/([a-zA-Z0-9_-]+)/g)) assets.add(match[1]);
  }
  if (test.sourceFileName) files.add(test.sourceFileName);
  return { files, assets };
}

async function exportWorkspace() {
  closeModal('workspace-export');
  closeMenus();
  try {
    const includeTests = elements.exportTests.checked;
    const includeSettings = elements.exportSettings.checked;
    const includeExtensions = elements.exportExtensions.checked;
    const includeFiles = elements.exportFiles.checked;
    if (![includeTests, includeSettings, includeExtensions, includeFiles].some(Boolean)) {
      throw new Error('Select at least one workspace category to export.');
    }

    const requiredFileNames = new Set();
    const requiredAssetKeys = new Set();
    if (includeTests) {
      for (const test of library.tests) {
        const references = resourceReferences(test);
        references.files.forEach((name) => requiredFileNames.add(name));
        references.assets.forEach((id) => requiredAssetKeys.add(`${QUESTION_IMAGE_PREFIX}${id}`));
      }
    }
    if (includeSettings && backgroundImageUrl) requiredAssetKeys.add('app-background');

    // A partial export only needs the referenced blobs, even in a large workspace.
    const dependencies = async (store, keys) => {
      const records = await Promise.all([...keys].map(key => storeGet(store, key)));
      return records.filter(Boolean);
    };
    const [installedExtensions, extensionStorage, selectedAssets, selectedFiles] = await Promise.all([
      includeExtensions ? storeGetAll('extensions') : [],
      includeExtensions ? storeGetAll('extensionStorage') : [],
      includeFiles ? storeGetAll('assets') : dependencies('assets', requiredAssetKeys),
      includeFiles ? storeGetAll('files') : dependencies('files', requiredFileNames),
    ]);

    const packBlobRecord = async (record, blobField = 'blob') => {
      const copy = { ...record };
      const blob = copy[blobField];
      delete copy[blobField];
      if (blob instanceof Blob) copy.blobData = await blobToBase64(blob);
      return copy;
    };
    const packedFiles = await Promise.all(selectedFiles.map((file) => packBlobRecord(file)));
    const packedAssets = await Promise.all(selectedAssets.map((asset) => packBlobRecord(asset)));
    const packedExtensions = includeExtensions ? installedExtensions.map((record) => ({
      id: record.id,
      manifest: record.manifest,
      enabled: Boolean(record.enabled),
      installedAt: record.installedAt || Date.now(),
      files: (record.files || []).map((entry) => ({ path: entry.path, content: bytesToBase64(entry.content) })),
    })) : undefined;

    const workspace = {
      format: 'testforge-workspace',
      version: 2,
      categories: {
        tests: includeTests,
        settings: includeSettings,
        extensions: includeExtensions,
        files: includeFiles,
      },
      exportedAt: new Date().toISOString(),
      ...(includeTests ? { library: structuredClone(library) } : {}),
      ...(includeSettings ? { settings: structuredClone(settings) } : {}),
      ...(includeExtensions ? { extensions: packedExtensions, extensionStorage } : {}),
      ...(includeFiles ? { files: packedFiles, assets: packedAssets } : {}),
      dependencies: {
        files: includeTests && !includeFiles ? packedFiles : [],
        assets: (includeTests || includeSettings) && !includeFiles ? packedAssets : [],
      },
    };
    downloadJson('testforge-workspace.testforge', workspace, 'application/x-testforge-workspace');
    showExtensionNotice('Workspace export created. Selected categories and required resources are included.');
  } catch (error) {
    showError(`Workspace export failed: ${error.message}`);
  }
}

function validateWorkspaceLibrary(value) {
  if (!value || !Array.isArray(value.tests)) throw new Error('The workspace does not contain a valid test library.');
  if (value.tests.length > 5000) throw new Error('The workspace contains too many tests.');
  for (const [testIndex, test] of value.tests.entries()) {
    if (!test || typeof test.title !== 'string' || !Array.isArray(test.questions) || !test.questions.length) {
      throw new Error(`Test ${testIndex + 1} is invalid.`);
    }
    for (const [questionIndex, question] of test.questions.entries()) {
      if (special(question?.type)) createQuestionRecord(question);
      if (!question || (!special(question.type) && !['single_choice', 'multiple_choice'].includes(question.type))
        || (question.points != null && (!Number.isSafeInteger(question.points) || question.points < 1))
        || typeof question.question !== 'string' || !Array.isArray(question.options) || !Array.isArray(question.answers)) {
        throw new Error(`Test ${testIndex + 1}, question ${questionIndex + 1} is invalid.`);
      }
    }
  }
}

async function importWorkspaceFile(file) {
  if (!file) return;
  try {
    if (file.size > 100 * 1024 * 1024) throw new Error('The workspace file is larger than 100 MB.');
    const workspace = JSON.parse(await file.text());
    if (workspace.format !== 'testforge-workspace' || ![1, 2].includes(workspace.version)) throw new Error('Unsupported Testforge workspace format.');
    const categories = workspace.version === 1
      ? { tests: true, settings: true, extensions: true, files: true }
      : workspace.categories;
    if (!categories || !Object.values(categories).some(Boolean)) throw new Error('The workspace does not contain any selected categories.');
    if (categories.tests) validateWorkspaceLibrary(workspace.library);
    const included = Object.entries(categories).filter(([, value]) => value).map(([key]) => key).join(', ');
    if (!window.confirm(`Import ${included} from this workspace? Selected categories will replace the matching local data. Other categories will remain unchanged.`)) return;

    const extensionPayload = categories.extensions ? (workspace.extensions || []) : [];
    const restoredExtensions = extensionPayload.map((record) => {
      if (!record?.manifest || typeof record.id !== 'string' || record.manifest.id !== record.id || !Array.isArray(record.files)) {
        throw new Error('An installed extension record in the workspace is invalid.');
      }
      const paths = new Set();
      const files = record.files.map((entry) => {
        if (typeof entry.path !== 'string' || entry.path.startsWith('/') || entry.path.split('/').includes('..') || paths.has(entry.path)) {
          throw new Error(`Unsafe or duplicate extension path in ${record.id}.`);
        }
        paths.add(entry.path);
        return { path: entry.path, content: base64ToBytes(entry.content) };
      });
      return { id: record.id, manifest: record.manifest, enabled: Boolean(record.enabled), installedAt: Number(record.installedAt) || Date.now(), files };
    });

    const decodeBlobRecords = (records) => (records || []).map((record) => {
      const copy = { ...record };
      if (copy.blobData) {
        // Earlier exports wrapped the encoded {type, data} a second time.
        const { data, type } = copy.blobData;
        const encoded = typeof data === 'string' ? data : data?.data;
        copy.blob = new Blob([base64ToBytes(encoded)], { type: type || 'application/octet-stream' });
        delete copy.blobData;
      }
      return copy;
    });
    const selectedFileRecords = categories.files ? decodeBlobRecords(workspace.files) : [];
    const selectedAssetRecords = categories.files ? decodeBlobRecords(workspace.assets) : [];
    const dependencyFiles = decodeBlobRecords(workspace.dependencies?.files);
    const dependencyAssets = decodeBlobRecords(workspace.dependencies?.assets);
    const filesToUpsert = [...new Map([...selectedFileRecords, ...dependencyFiles].filter((item) => {
      if (typeof item.name !== 'string' || typeof item.key !== 'string' || item.name !== item.key || !(item.blob instanceof Blob)) {
        throw new Error('An invalid Storage file record was found in the workspace.');
      }
      return true;
    }).map((item) => [item.key, item])).values()];
    const assetsToUpsert = [...new Map([...selectedAssetRecords, ...dependencyAssets].filter((item) => {
      if (typeof item.key !== 'string') throw new Error('An invalid asset record was found in the workspace.');
      return true;
    }).map((item) => [item.key, item])).values()];

    if (categories.tests) {
      const importedLibrary = workspace.library;
      const restoredSessions = importedLibrary.sessions && typeof importedLibrary.sessions === 'object' ? importedLibrary.sessions : {};
      if (importedLibrary.activeRun?.testId && !restoredSessions[importedLibrary.activeRun.testId]) restoredSessions[importedLibrary.activeRun.testId] = importedLibrary.activeRun;
      Object.values(restoredSessions).forEach((run) => { if (run && !Number.isInteger(run.maxPosition)) run.maxPosition = Number.isInteger(run.position) ? run.position : 0; });
      library = {
        version: 5,
        view: importedLibrary.view === 'rows' ? 'rows' : 'grid',
        scale: Math.max(30, Math.min(300, Number(importedLibrary.scale) || 100)),
        tests: importedLibrary.tests,
        activeRun: importedLibrary.activeRun || null,
        sessions: restoredSessions,
        groups: Array.isArray(importedLibrary.groups) ? importedLibrary.groups : [],
        groupOrder: Array.isArray(importedLibrary.groupOrder) ? importedLibrary.groupOrder : ['__default__'],
      };
      saveLibrary();
    }
    if (categories.settings) {
      settings = deepMerge(DEFAULT_SETTINGS, workspace.settings || {});
      settings.questions.autoNextDelay = Math.min(5, Math.max(0.25, Number(settings.questions.autoNextDelay) || 1));
      saveSettings();
    }
    if (categories.extensions) {
      await storeClear('extensions');
      await storeClear('extensionStorage');
      for (const record of restoredExtensions) await storePut('extensions', record);
      for (const item of workspace.extensionStorage || []) {
        if (typeof item.key === 'string' && typeof item.extensionId === 'string') await storePut('extensionStorage', item);
      }
    }
    if (categories.files) {
      await storeClear('files');
      await storeClear('assets');
    }
    // Test source CSVs and referenced image assets are imported even when the general Files category is unchecked.
    for (const item of filesToUpsert) await storePut('files', item);
    for (const asset of assetsToUpsert) await storePut('assets', asset);
    if (categories.settings && !assetsToUpsert.some((asset) => asset.key === 'app-background')) await storeDelete('assets', 'app-background');

    if (categories.files || filesToUpsert.length || assetsToUpsert.length) {
      for (const cache of [storageObjectUrls, questionImageUrls]) {
        for (const url of cache.values()) URL.revokeObjectURL(url);
        cache.clear();
      }
    }
    currentRun = null;
    if (categories.settings) {
      elements.automaticNext.checked = Boolean(settings.questions.automaticNext);
      elements.autoNextDelay.value = String(settings.questions.autoNextDelay);
      updateDelayLabel();
      applyAppearance();
      await loadBackgroundImage();
      applyLocalization();
    }
    renderWorkspaceTabs();
    renderSettingsNavigation();
    renderLibrary(!elements.libraryScreen.hidden || !elements.emptyScreen.hidden);
    if (!elements.storageScreen.hidden) await renderStorage();
    if (categories.extensions) window.location.reload();
    else showExtensionNotice(`Workspace imported: ${included}.`);
  } catch (error) {
    showError(`Workspace import failed: ${error.message}`);
  }
}

/* Event bindings */
elements.fileMenuButton.addEventListener('click', () => togglePopup(elements.fileMenuButton, elements.fileMenu, elements.extensionsMenuButton, elements.extensionsMenu));
elements.extensionsMenuButton.addEventListener('click', () => { if (!elements.extensionMenuItems.childElementCount) openExtensions(); else togglePopup(elements.extensionsMenuButton, elements.extensionsMenu, elements.fileMenuButton, elements.fileMenu); });
elements.menuOpenFile.addEventListener('click', () => openFilePicker());
elements.menuExportWorkspace.addEventListener('click', openWorkspaceExportDialog);
elements.workspaceExportConfirm.addEventListener('click', () => exportWorkspace().catch((error) => showError(`Workspace export failed: ${error.message}`)));
document.querySelectorAll('[data-close-modal]').forEach((button) => button.addEventListener('click', () => closeModal(button.dataset.closeModal)));
elements.extensionLocalizationCopy.addEventListener('click', copyExtensionSourceStrings);
elements.extensionLocalizationLoad.addEventListener('click', loadExtensionTranslation);
elements.extensionLocalizationSave.addEventListener('click', saveExtensionTranslation);
elements.menuImportWorkspace.addEventListener('click', () => {
  closeMenus();
  elements.workspaceInput.click();
});
elements.workspaceInput.addEventListener('change', (event) => { importWorkspaceFile(event.target.files?.[0]); event.target.value = ''; });
elements.menuManageExtensions.addEventListener('click', openExtensions);
elements.helpMenuButton.addEventListener('click', () => openHelp());
elements.settingsMenuButton.addEventListener('click', () => openSettings());
document.addEventListener('pointerdown', (event) => {
  if (!fileActions.contains(event.target) && !elements.fileMenu.contains(event.target) && !elements.fileMenuButton.contains(event.target)
    && !elements.extensionsMenu.contains(event.target) && !elements.extensionsMenuButton.contains(event.target)) closeMenus();
});
elements.dropArea.addEventListener('click', () => openFilePicker());
elements.fileInput.addEventListener('change', (event) => { importFiles(event.target.files, activeImportGroupId); elements.fileInput.value = ''; });
elements.viewRows.addEventListener('click', () => { setView('rows'); renderLibrary(); });
elements.viewGrid.addEventListener('click', () => { setView('grid'); renderLibrary(); });
elements.scaleDown.addEventListener('click', () => setLibraryScale(library.scale - 10));
elements.scaleUp.addEventListener('click', () => setLibraryScale(library.scale + 10));
elements.groupsSortToggle.addEventListener('click', () => { pendingGroupDeletes.clear(); isSortingGroups = !isSortingGroups; renderLibrary(false); });
elements.groupCreateButton.addEventListener('click', createTestGroup);
document.querySelector('#tests-apply').onclick = () => {
  library.groups = library.groups.filter(group => !pendingGroupDeletes.has(group.id));
  for (const test of library.tests) if (pendingGroupDeletes.has(test.groupId)) test.groupId = null;
  pendingGroupDeletes.clear();
  library.groupOrder = [...elements.testCollection.children].map(node => node.dataset.groupId);
  isSortingGroups = false;
  saveLibrary();
  renderLibrary(false);
};
document.querySelector('#storage-apply').onclick = () => {
  settings.storage.categoryOrder = [...elements.storageList.children].map(node => node.dataset.categoryKey);
  isSortingStorageGroups = false;
  saveSettings();
  renderStorage();
};
elements.scaleValue.addEventListener('click', editLibraryScale);
elements.scaleValue.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); editLibraryScale(); } });
elements.setupBack.addEventListener('click', () => openLibrary(false));
elements.startTest.addEventListener('click', startTest);

elements.questionBack.addEventListener('click', moveBack);
elements.questionNext.addEventListener('click', onNextClick);

elements.answerSheetClose.addEventListener('click', closeAnswerSheet);
elements.answerSheetBackdrop.addEventListener('click', (event) => { if (event.target === elements.answerSheetBackdrop) closeAnswerSheet(); });
elements.resultLibrary.addEventListener('click', () => openLibrary(true));
elements.resultRetry.addEventListener('click', retryTest);
elements.errorClose.addEventListener('click', hideError);
elements.settingsBack.addEventListener('click', returnToPreviousScreen);
elements.extensionsBack.addEventListener('click', returnToPreviousScreen);
elements.helpBack.addEventListener('click', returnToPreviousScreen);
elements.extensionDropArea.addEventListener('click', () => elements.extensionInput.click());
elements.extensionInput.addEventListener('change', (event) => { installExtensionFile(event.target.files?.[0]); elements.extensionInput.value = ''; });
document.querySelector('#storage-create').onclick = () => storageDialog('create');
elements.storageBack.addEventListener('click', () => {
  if (openPackageId) openPackageId = null;
  else if (directoryId) directoryId = directories.get(directoryId)?.parentId || null;
  else return returnToPreviousScreen();
  renderStorage();
});
elements.storageContextMenu.addEventListener('click', (event) => { const action = event.target.closest('[data-storage-action]')?.dataset.storageAction; if (action) handleStorageContextAction(action); });
document.addEventListener('pointerdown', (event) => { if (!elements.storageContextMenu.hidden && !elements.storageContextMenu.contains(event.target)) closeStorageContextMenu(); });
elements.storageSortToggle.addEventListener('click', () => { isSortingStorageGroups = !isSortingStorageGroups; renderStorage(); });
elements.storageFileInput.addEventListener('change', (event) => { importStorageFiles(event.target.files); event.target.value = ''; });
elements.storageDrop.addEventListener('click', () => elements.storageFileInput.click());
elements.storageViewRows.addEventListener('click', () => { setStorageView('rows'); renderStorage(); });
elements.storageViewGrid.addEventListener('click', () => { setStorageView('grid'); renderStorage(); });
elements.storageScaleDown.addEventListener('click', () => setStorageScale((settings.storage?.scale || 100) - 10));
elements.storageScaleUp.addEventListener('click', () => setStorageScale((settings.storage?.scale || 100) + 10));
elements.csvEditorFileSelect.addEventListener('change', (event) => { loadCsvEditorFile(event.target.value).catch((error) => setCsvEditorStatus(error.message, true)); });
elements.csvEditorFileInput.addEventListener('change', (event) => { handleCsvEditorComputerFile(event.target.files?.[0]); event.target.value = ''; });
elements.csvEditorSourceMode.addEventListener('click', () => setCsvEditorMode('source'));
elements.csvEditorTableMode.addEventListener('click', () => setCsvEditorMode('table'));
elements.csvEditorSource.addEventListener('input', () => setCsvEditorStatus('Unsaved source changes.'));
elements.csvEditorShuffle.addEventListener('click', () => transformCsvEditorRows((rows) => shuffleQuestions(rows), 'Questions shuffled.'));
elements.csvEditorDedupe.addEventListener('click', () => {
  try {
    if (editorMode === 'source') editorRowsFromSource();
    const result = removeDuplicateQuestions(editorRows);
    editorRows = result.rows;
    updateCsvEditorSourceFromRows();
    setCsvEditorStatus(`Removed ${result.removed} duplicate question(s).`);
  } catch (error) { setCsvEditorStatus(error.message, true); }
});
elements.csvEditorBalance.addEventListener('click', () => transformCsvEditorRows((rows) => balanceCorrectAnswers(rows), 'Correct answer positions balanced.'));
elements.csvEditorSave.addEventListener('click', saveCsvEditor);
elements.editCsvBack.addEventListener('click', returnToPreviousScreen);
elements.contextMenu.addEventListener('click', (event) => { const action = event.target.closest('[data-context-action]')?.dataset.contextAction; if (action) handleTestContextAction(action); });
document.addEventListener('pointerdown', (event) => { if (!elements.contextMenu.hidden && !elements.contextMenu.contains(event.target)) closeTestContextMenu(); });

document.querySelectorAll('input[name="question-order"]').forEach((input) => {
  input.addEventListener('change', (event) => {
    preferredOrder = event.target.value === 'shuffle' ? 'shuffle' : 'csv';
    elements.orderCsvLabel.classList.toggle('is-selected', preferredOrder === 'csv');
    elements.orderShuffleLabel.classList.toggle('is-selected', preferredOrder === 'shuffle');
  });
});
document.querySelectorAll('.settings-category').forEach((button) => button.addEventListener('click', () => renderSettingsCategory(button.dataset.category)));
elements.resetSettingsButton.addEventListener('click', resetApplicationSettings);
elements.resetExtensionSettingsButton.addEventListener('click', resetExtensionPreferences);
elements.resetApplicationButton.addEventListener('click', resetEntireApplication);

elements.backgroundColor.addEventListener('input', (event) => {
  settings.appearance.backgroundColor = event.target.value;
  saveSettings();
  applyAppearance();
});
elements.accentColor.addEventListener('input', (event) => {
  settings.appearance.accentColor = event.target.value;
  saveSettings();
  applyAppearance();
});
document.querySelector('#texture-strength').oninput = event => {
  settings.appearance.textureStrength = Number(event.target.value);
  applyAppearance();
  saveSettings();
};
document.querySelector('#infer-types').onchange = event => {
  settings.files.inferTypes = event.target.checked;
  saveSettings();
};
elements.backgroundImageInput.addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
    showError(i18n.t('settings.imageTooLarge'));
    elements.backgroundImageInput.value = '';
    return;
  }
  try {
    await storePut('assets', { key: 'app-background', blob: file });
    await loadBackgroundImage();
  } catch (error) { showError(i18n.t('error.imageSaveFailed', { message: error.message })); }
  elements.backgroundImageInput.value = '';
});
elements.backgroundImageRemove.addEventListener('click', async () => {
  await storeDelete('assets', 'app-background');
  if (backgroundImageUrl) URL.revokeObjectURL(backgroundImageUrl);
  backgroundImageUrl = null;
  applyAppearance();
});
elements.automaticNext.addEventListener('change', (event) => {
  settings.questions.automaticNext = event.target.checked;
  saveSettings();
  if (!settings.questions.automaticNext && autoAdvanceTimer) {
    window.clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
    isTransitioning = false;
    hideCountdown();
    renderCurrentQuestion(false);
  }
});
elements.autoNextDelay.addEventListener('input', (event) => {
  settings.questions.autoNextDelay = Number(event.target.value);
  updateDelayLabel();
  saveSettings();
});
elements.darkQuestionTheme.addEventListener('change', (event) => { settings.appearance.theme = event.target.checked ? 'dark' : 'light'; saveSettings(); applyAppearance(); });
function toggleQuestionTheme() {
  settings.appearance.theme = settings.appearance.theme === 'dark' ? 'light' : 'dark';
  applyAppearance();
  saveSettings();
}

elements.startupTabSelect.addEventListener('change', (event) => {
  settings.navigation = settings.navigation || {};
  settings.navigation.startTab = event.target.value;
  saveSettings();
});
elements.languageSelect.addEventListener('change', async (event) => {
  settings.localization.locale = event.target.value;
  saveSettings();
  await refreshExtensionLocaleCache();
  applyLocalization();
  renderWorkspaceTabs();
  renderExtensionMenu();
  renderQuestionExtensionActions();
  renderResultExtensionActions();
  if (!elements.libraryScreen.hidden) { renderLibrary(false); renderHomeContributions(); }
  if (!elements.extensionTabScreen.hidden && activeWorkspaceTab?.extensionId) {
    const activeExtensionTab = { ...activeWorkspaceTab };
    openExtensionTab(activeExtensionTab.extensionId, activeExtensionTab.id);
  }
  if (!elements.testScreen.hidden && currentRun) renderCurrentQuestion(true);
  if (!elements.setupScreen.hidden && selectedTestId) {
    const selectedTest = getTestById(selectedTestId);
    if (selectedTest) elements.setupCountLabel.textContent = i18n.t('setup.questions', { count: selectedTest.questions.length });
  }
  if (!elements.extensionsScreen.hidden) renderExtensions();
});

let highlightedDropZone;
function highlightDropZone(zone) {
  if (zone === highlightedDropZone) return;
  highlightedDropZone?.classList.remove('is-dragging');
  highlightedDropZone = zone;
  zone?.classList.add('is-dragging');
}
document.addEventListener('dragover', event => {
  if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return;
  event.preventDefault();
  let zone = null;
  if (!event.target.closest('.main-nav-row')) {
    if (!elements.emptyScreen.hidden) zone = elements.dropArea;
    if (!elements.storageScreen.hidden && !openPackageId) zone = elements.storageDrop;
    if (!elements.extensionsScreen.hidden) zone = elements.extensionDropArea;
    if (!elements.libraryScreen.hidden) zone = event.target.closest('.test-group')?.querySelector('.upload-tile');
  }
  highlightDropZone(zone);
});
document.addEventListener('dragleave', event => {
  if (!event.relatedTarget) highlightDropZone(null);
});
document.addEventListener('drop', (event) => {
  highlightDropZone(null);
  const types = Array.from(event.dataTransfer?.types || []);
  if (types.some((type) => type.startsWith('application/x-testforge-'))) { event.preventDefault(); return; }
  const files = Array.from(event.dataTransfer?.files || []);
  if (!files.length) return;
  event.preventDefault();
  if (event.target.closest('.main-nav-row')) return;
  if (!elements.storageScreen.hidden) {
    if (!openPackageId) void importStorageFiles(files);
    return;
  }
  if (elements.emptyScreen.hidden && elements.libraryScreen.hidden && elements.extensionsScreen.hidden) return;
  const groupId = event.target.closest('[data-group-id]')?.dataset.groupId;
  const extensionFiles = files.filter((file) => file.name.toLowerCase().endsWith('.testex.zip'));
  const testFiles = files.filter((file) => !file.name.toLowerCase().endsWith('.testex.zip'));
  if (testFiles.length && elements.extensionsScreen.hidden) importFiles(testFiles, groupId === '__default__' ? null : groupId);
  if (extensionFiles.length) extensionFiles.reduce((promise, file) => promise.then(() => installExtensionFile(file)), Promise.resolve());
});
document.addEventListener('keydown', (event) => {
  if (elements.extensionTabView.querySelector(':scope > .immersive:not([hidden])')) return;
  if ((event.metaKey || event.ctrlKey) && event.key === ',') {
    event.preventDefault();
    openSettings('navigation');
    return;
  }
  if (event.key === 'Escape') {
    if ((openPackageId || directoryId) && !elements.storageScreen.hidden && elements.storageContextMenu.hidden && sortMenu.hidden &&
        elements.workspaceExportBackdrop.hidden && elements.fileMenu.hidden) elements.storageBack.click();
    if (runnerExpanded() && elements.answerSheetBackdrop.hidden) setRunnerExpanded(false);
    closeSort();
    if (isSortingGroups && !elements.libraryScreen.hidden) elements.groupsSortToggle.click();
    if (isSortingStorageGroups && !elements.storageScreen.hidden) elements.storageSortToggle.click();
    closeMenus(); closeTestContextMenu(); closeStorageContextMenu(); if (!elements.answerSheetBackdrop.hidden) closeAnswerSheet(); closeModal('workspace-export'); closeModal('extension-localization'); }
  if (event.target.closest?.('input,select,textarea,[contenteditable]')) return;
  if (elements.testScreen.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowLeft' && !elements.questionBack.disabled) moveBack();
  if (event.key === 'ArrowRight' && !elements.questionNext.disabled) onNextClick();
});

async function initialise() {
  renderQuestionExtensionActions();
  elements.automaticNext.checked = Boolean(settings.questions.automaticNext);
  elements.autoNextDelay.value = String(settings.questions.autoNextDelay);
  elements.darkQuestionTheme.checked = settings.appearance.theme === 'dark';
  updateDelayLabel();
  setLibraryScale(library.scale || 100);
  setView(library.view || 'grid');
  applyAppearance();
  await loadBackgroundImage();
  await initialiseExtensions();
  renderWorkspaceTabs();
  applyLocalization();
  // Old view preferences migrate to the grid default only once; explicit v3 choices are preserved.
  if (library.view !== 'rows' && library.view !== 'grid') library.view = 'grid';
  elements.backgroundColor.value = settings.appearance.backgroundColor;
  elements.accentColor.value = settings.appearance.accentColor;
  if (elements.darkQuestionTheme) elements.darkQuestionTheme.checked = settings.appearance.theme === 'dark';
  if (!restoreActiveRun()) {
    const startTab = settings.navigation?.startTab || 'core:tests';
    const startExists = workspaceTabDefinitions().some((entry) => entry.key === startTab);
    const target = startExists ? startTab : (workspaceTabDefinitions()[0]?.key || 'core:tests');
    if (target === 'core:storage') openStorageScreen();
    else if (target === 'core:tests') {
      if (library.tests.length) { renderLibrary(); showScreen('library'); }
      else showScreen('empty');
    } else {
      switchWorkspaceTab(target);
    }
  }
  publishEvent('app:ready', { version: APP_VERSION });
}

initialise().catch((error) => {
  console.error('Testforge failed to initialise.', error);
  showError(i18n.t('error.initialiseFailed', { message: error.message }));
  showScreen('empty');
});
