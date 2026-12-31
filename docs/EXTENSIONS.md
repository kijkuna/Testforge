# Testforge extension developer guide

This document describes the extension system implemented in Testforge `0.8.1`. It intentionally documents only APIs and contribution points that are present in this version.

## 1. Overview

An extension is a ZIP archive whose filename ends in `.testex.zip`. It is installed from **Extensions** by dropping a `.testex.zip` archive onto the inline drop row or clicking that row to choose a file. Testforge stores the archive's files and enabled state in IndexedDB; it does not upload the package to a server.

There are two registered extension types:

| Type | Purpose | Required content |
|---|---|---|
| `feature` | Adds feature code, panels, tabs, commands, menu items, events and supported theme changes | `manifest.json` and the JavaScript entry file |
| `localization` | Adds one application language | `manifest.json` and `locales/<locale>.json` |

The installer is type-handler based. `ExtensionManager.registerType(type, handler)` registers validation and lifecycle handlers. The ZIP reader and installation flow are shared; type-specific rules are handled by the registered type. This is the intended extension point for adding another package type in the source code.

### Runtime lifecycle

1. The user selects a `.testex.zip` archive.
2. Testforge reads the ZIP central directory and extracts files in the browser.
3. Archive paths, entry count, total unpacked size, checksums, the manifest, required files, extension type and application compatibility are validated.
4. The package record is written to IndexedDB.
5. If enabled, the corresponding type handler activates it.
6. On the next application launch, enabled packages are read from IndexedDB and activated again.
7. Disabling an extension stops its runtime and removes its registered UI contributions. Removing it also deletes its extension-scoped key/value data.

The application does not have a package repository or automatic update service. An extension author distributes the archive; the user installs it locally.

## 2. Archive structure

Paths are relative to the archive root. Do not include an enclosing project directory.

### Feature extension

```text
hello-panel.testex.zip
├── manifest.json
├── main.js
├── README.md                 # optional
└── assets/                   # optional; package-owned resources
    └── icon.svg
```

`manifest.json` and the file declared in `entry` are required. Other files may be included in the package. In this release, the runtime entry is a classic JavaScript file, not an ES module. It must define `globalThis.TestforgeExtension` (or `window.TestforgeExtension`) with an `activate(api)` function.

### Localization extension

```text
ukrainian-language.testex.zip
├── manifest.json
├── locales/
│   └── uk.json
└── README.md                 # optional
```

A localization archive contains one locale. The `locale` manifest field determines the required JSON path.

### ZIP constraints

- File names must be UTF-8 and paths must be relative.
- ZIP Store (method `0`) and DEFLATE (method `8`) are supported.
- DEFLATE requires browser support for `DecompressionStream('deflate-raw')`.
- ZIP64, multi-disk and encrypted ZIP archives are not supported.
- The compressed archive is limited to 20 MB.
- The unpacked content is limited to 30 MB and 300 entries.
- `manifest.json` is limited to 256 KB; a feature entry script is limited to 5 MB; a localization catalog is limited to 1 MB.
- Duplicate paths, absolute paths, `.` / `..` path segments, mismatched local/central headers, truncated entries, invalid CRC-32 values and unsupported compression methods are rejected.

A standard ZIP tool can create a package. Run it from the directory containing `manifest.json` and `main.js`:

```sh
zip -r hello-panel.testex.zip manifest.json main.js README.md assets
```

The archive should contain `manifest.json` at its root, not inside an extra directory.

## 3. Manifest format

### Feature manifest

```json
{
  "id": "org.example.hello-panel",
  "name": "Hello panel",
  "description": "Adds a panel to the test library.",
  "version": "1.0.0",
  "type": "feature",
  "author": "Example author",
  "engines": {
    "testforge": ">=0.8.1 <1.0.0"
  },
  "entry": "main.js",
  "permissions": [
    "ui.home",
    "ui.tabs",
    "ui.menu",
    "commands",
    "events",
    "storage",
    "tests.read",
    "tests.write",
    "files.download",
    "ui.theme",
    "ui.notify"
  ],
  "dependencies": []
}
```

### Localization manifest

```json
{
  "id": "org.example.localization.uk",
  "name": "Ukrainian language",
  "description": "Ukrainian interface translation.",
  "version": "1.0.0",
  "type": "localization",
  "author": "Example author",
  "locale": "uk",
  "engines": {
    "testforge": ">=0.8.1 <1.0.0"
  }
}
```

### Manifest fields

| Field | Required | Description |
|---|---:|---|
| `id` | Yes | Stable unique id, lowercase letters, digits, dots and hyphens; 3–96 characters |
| `name` | Yes | Display name |
| `description` | Yes | Short description |
| `version` | Yes | Extension version in `major.minor.patch` form |
| `type` | Yes | `feature` or `localization` |
| `author` | Yes | Author or publisher name |
| `engines.testforge` | Yes | Supported Testforge version range |
| `entry` | Feature only | Path to the classic JavaScript entry file |
| `locale` | Localization only | Locale id such as `uk`, `en-GB` or `de` |
| `permissions` | No | Explicit capability list for feature extensions |
| `dependencies` | No | Array of extension ids that must already be installed and enabled when this package is installed or enabled; enabled dependents block disabling a dependency, and any installed dependents block its removal |

The current version-range parser accepts space-separated exact versions and the operators `>=`, `<=`, `>`, `<`, `=`, `^` and `~`. For predictable compatibility, use a lower and upper bound, for example `">=0.8.1 <1.0.0"`. Prerelease version semantics are not implemented.

The installer rejects unknown permission names. The currently accepted permissions are:

- `commands`
- `events`
- `storage`
- `tests.read`
- `tests.write`
- `files.download`
- `files.storage`
- `ui.questions`
- `ui.results`
- `ui.renderers`
- `assets.write`
- `clipboard.write`
- `ui.home`
- `ui.tabs`
- `ui.menu`
- `ui.theme`
- `ui.notify`

A permission is not granted merely because it appears in the manifest: the host API checks it when the extension calls a protected method.

## 4. Creating a feature extension

1. Create a directory and add `manifest.json`.
2. Set a globally unique id under a reverse-domain namespace you control.
3. Set `type` to `feature`, choose a compatible version range and declare only the permissions you need.
4. Create the JavaScript entry file and define `TestforgeExtension.activate(api)`.
5. Test it with the local Testforge instance.
6. Create the archive with `manifest.json` at the ZIP root.
7. Install the archive from the Extensions menu and check the browser console for runtime errors.

### Minimal working extension

```js
window.TestforgeExtension = {
  activate(api) {
    api.commands.register({
      id: 'hello',
      title: 'Say hello'
    });

    api.events.on('command', (commandId) => {
      if (commandId === 'hello') {
        api.ui.notify('Hello from my extension.');
      }
    });
  }
};
```

This example requires `commands`, `events` and `ui.notify`. Commands appear in the **Extensions** menu. The host sends a `command` event to the extension when the command is selected.

### Adding a home panel

The `ui.home` permission allows an extension to add a panel to the test-library screen:

```js
api.ui.registerHomePanel({
  id: 'reading-reminder',
  title: 'Reading reminder',
  html: '<p>Remember to review your notes.</p>'
});

api.ui.registerHomePage({
  id: 'custom-dashboard',
  title: 'Study dashboard',
  html: '<h2>My own home page</h2><p>A self-contained workspace.</p>'
});
```

The HTML is rendered in a separate sandboxed iframe. It is not inserted into the application's own DOM.

### Adding a custom workspace tab

The `ui.tabs` permission allows an extension to register a view in the **core workspace tab bar**, beside the built-in **Tests** tab:

```js
api.ui.registerTab({
  id: 'statistics',
  title: 'Statistics',
  html: '<h2>Statistics</h2><p>Your custom view goes here.</p>'
});
```

The core owns the tab strip, active state and switching. The extension does not create its own tab navigation. The contribution is removed when the extension is disabled or removed. A tab view is rendered in a separate sandboxed iframe with its own HTML, inline CSS and inline JavaScript. The view does not receive the full feature runtime `api`; it receives the narrower `window.TestforgeTab` bridge described below.

### Adding a menu item

```js
api.commands.register({ id: 'open-report', title: 'Open report' });
api.ui.addMenuItem({
  id: 'report-menu-item',
  title: 'Open report',
  command: 'open-report'
});
api.events.on('command', (commandId) => {
  if (commandId === 'open-report') {
    api.ui.notify('The report command was selected.');
  }
});
```

Menu items require `ui.menu`; command registration requires `commands`; the event subscription requires `events`; and notifications require `ui.notify`.

## 5. Feature API reference

The `activate(api)` function receives a capability object. The feature script runs in a hidden iframe with `sandbox="allow-scripts"`, a restrictive Content Security Policy, and a `MessagePort` bridge. It has no direct access to the host DOM or host JavaScript objects.

### `api.version` and `api.appVersion`

Read-only strings containing the extension API version (`1.0.0`) and Testforge app version (`0.8.1`).

### `api.commands.register({ id, title })`

Registers a command. Requires `commands`. The extension receives the selected command id through `api.events.on('command', callback)`.

Command ids should be unique within an extension. Registration is in-memory and repeated activation registers the commands again.

### `api.events.on(name, callback)`

Subscribes to an application event. Requires `events`.

Implemented events:

| Event | Detail |
|---|---|
| `app:ready` | `{ version }` |
| `test:imported` | `{ id, title, questionCount }` |
| `test:started` | `{ testId, questionCount }` |
| `question:action` | `{ id, extensionId }` on toolbar clicks, with `null` for core actions |
| `question:answered` | `{ testId, questionIndex, correct, selected }` |
| `test:completed` | `{ testId, points, total, correct, incorrect, unanswered, partial, percent }` |
| `command` | The command id as a string |

The method returns an unsubscribe function. Event details are structured-cloneable plain data.

### `api.storage.get(key)` and `api.storage.set(key, value)`

Requires `storage`. Provides extension-scoped key/value storage in IndexedDB. Keys must contain 1–100 letters, digits, dots, underscores or hyphens. Values must be JSON-serializable and are limited to 100 KB per write. One extension cannot read another extension's storage through this API.

```js
const previous = await api.storage.get('last-import');
await api.storage.set('last-import', { title: 'History', count: 24 });
```

Removing an extension removes its stored values.

### `api.tests.list()` and `api.tests.read(id)`

Requires `tests.read`.

- `list()` returns `{ id, title, fileName, questionCount }` for every imported test.
- `read(id)` returns `null` if the test does not exist. Otherwise it returns the test metadata and its question objects, including answer keys.

This permission exposes correct answers. Request it only when the extension genuinely needs them, and explain that requirement to users.

### `api.ui.registerHomePanel({ id, title, html })`

Requires `ui.home`. Adds a panel to the built-in library screen. `id` and `title` are limited to 80 and 100 characters; `html` is limited to 100 KB.

### `api.ui.registerHomePage({ id, title, html })`

Requires `ui.home`. Registers an alternative home workspace. Testforge adds a small view selector above the library; choosing the contribution opens the HTML in a sandboxed iframe instead of the built-in test grid. The default **Tests** view remains available. An extension can pre-populate the HTML from its runtime (for example, by calling `api.tests.list()` first when it has `tests.read`). This provides an extension point for alternative home layouts without letting extension code rewrite the host DOM.

### `api.ui.registerTab({ id, title, html })`

Requires `ui.tabs`. Registers a tab in the core workspace tab bar beside **Tests**. The core owns tab layout, active styling and switching. The contribution uses the same id, title and HTML limits as a home panel.

### `api.ui.removeTab(id)`

Requires `ui.tabs`. Removes a tab previously registered by the calling extension. If that tab is currently open, the core returns to **Tests**.



### `api.ui.addMenuItem({ id, title, command })`

Requires `ui.menu`. Adds an item to the Extensions menu. Selecting it dispatches the specified command id to the extension runtime.

### `api.ui.setTheme({ accent })`

Requires `ui.theme`. The current API accepts an `accent` property containing a six-digit CSS hex color (for example `#7da84b`). Other theme properties are ignored. The setting is applied for the active session and is restored from application settings when the extension runtime is stopped.

### `api.ui.notify(message)`

Requires `ui.notify`. Shows a short host notification. The message is truncated to 500 characters.

## 6.1. Extension UI localization

Feature extensions can ship a source string catalog and opt into host-mediated localization. Add `"i18n"` to `permissions` and declare the source catalog in the manifest:

```json
{
  "permissions": ["ui.tabs", "i18n"],
  "localization": { "source": "locales/en.json" }
}
```

Use the stable catalog keys in contributed HTML:

```html
<h2 data-tf-i18n="ui.title">Question Builder</h2>
<input data-tf-i18n-placeholder="ui.questionPlaceholder" placeholder="Write a question">
<button data-tf-i18n-title="ui.addImage" title="Add image">…</button>
```

The core applies `data-tf-i18n`, `data-tf-i18n-placeholder`, `data-tf-i18n-title` and `data-tf-i18n-aria-label` in the sandboxed extension frame. Dynamic nodes are observed and translated when they are inserted. `data-tf-i18n-vars` may contain a JSON object for `{placeholder}` interpolation. Avoid putting `data-tf-i18n` on an element with child controls: text localization sets `textContent`; put the key on a child `<span>` instead.

For programmatic labels, use `window.TestforgeTab.i18n.t(key, variables)` or `window.TestforgeTab.i18n.apply(root)`. The runtime waits for the `testforge:ready` event before exposing the bridge. Feature contributions such as tabs, home pages, menu items, question actions and result actions may also provide `titleKey`; the host resolves it from the extension source catalog and the user's saved translation.

The Extensions manager's **Localization** action opens a JSON editor for a feature extension. It shows the source keys, can copy the source catalog, and saves a locale-specific translation. Saving requires exactly the same keys and preserves all `{variable}` placeholders; unknown or missing keys are rejected. Changes are applied to current navigation labels and reloaded extension views without restarting the application.

## 6. Localization extensions

Localization packages use the same `.testex.zip` installer and extension list as feature packages, but have their own manifest validation and activation rules. They do not execute JavaScript.

### Translation file

The file path must be `locales/<locale>.json`, where `<locale>` matches the manifest's `locale` value.

The JSON object uses the same key paths as the core `i18n.t()` calls and `data-i18n` attributes. Nested JSON objects represent key namespaces.

```json
{
  "menu": {
    "file": "Файл",
    "extensions": "Розширення",
    "settings": "Налаштування"
  },
  "setup": {
    "start": "Почати тест"
  }
}
```

### Missing translations and fallback

English is the built-in fallback catalog. For each requested key, Testforge:

1. checks the selected localization extension;
2. uses the English value if the selected pack does not define that key;
3. returns the key itself if neither catalog contains it.

A localization pack can be partial; every English key does not have to be copied into each language package.

### Variables and plural forms

Messages can contain `{variable}` placeholders:

```json
{
  "runner": {
    "incorrect": "Incorrect. Correct answer: {answer}"
  }
}
```

The application supplies the values when it calls `i18n.t(key, parameters)`.

For plural forms, use an object whose keys are valid `Intl.PluralRules` categories and whose values are strings. Always include `other`; the installer validates this:

```json
{
  "library": {
    "questionCount": {
      "one": "{count} question",
      "other": "{count} questions"
    }
  }
}
```

The selected locale determines the plural category. Ukrainian, for example, may provide `one`, `few`, `many` and `other` forms.

### Adding a language

1. Copy the localization example directory.
2. Set `type` to `localization` and choose a locale id in `manifest.json`.
3. Add `locales/<locale>.json`.
4. Use existing application keys; keys not present in the package fall back to English.
5. Package the files as `<language>.testex.zip`.
6. Install and enable the package. Select the language in **Settings → Localization**.

Localization packages can be enabled, disabled and removed in the Extensions manager. Disabling the currently selected language returns the app to English.

## 7. Installation, debugging and removal

1. Start Testforge from a local HTTP server or GitHub Pages.
2. Open **Extensions**, then drop or choose the archive in the extension drop area.
3. Select the archive.
4. The extension manager displays its name, description, type, version, author, id, compatibility status and enabled state.
5. Use **Disable** or **Enable** to control activation; use **Remove** to uninstall. A dependency cannot be disabled while an enabled extension depends on it, and it cannot be removed while any installed extension depends on it.

Feature runtime exceptions are visible in the browser developer console and are forwarded to the host console where possible. Open the browser developer tools before enabling a package during development. After changing an extension source file, rebuild the ZIP and reinstall it; installed archives are stored as package snapshots.

Common errors include:

- missing or malformed `manifest.json`;
- wrong archive suffix or manifest path;
- invalid semantic version or incompatible `engines.testforge` range;
- missing entry or localization JSON file;
- undeclared permission;
- missing or disabled dependency;
- unsupported ZIP compression, encrypted archives, CRC mismatch or archive size limits.

## 8. Security model and current limits

Feature extension code runs in a sandboxed iframe with scripts enabled but without `allow-same-origin`. The frame receives a private `MessagePort` and only the API methods described above. The runtime Content Security Policy blocks network connections and external resources. Contributed HTML views use separate sandboxed iframes; they do not receive the full runtime API, but core workspace tab views receive the narrow `window.TestforgeTab` bridge documented in section 9.

This limits accidental or malicious access to the host DOM, application storage and browser origin. It is not a signed-package system: users should install only extensions from developers they trust. A feature script can still consume CPU or memory inside its own frame, and any host capability explicitly granted in the manifest should be treated as sensitive. There is no digital signature verification or review marketplace in this release.

The current UI API is contribution-based. Extensions can add panels, alternative home workspaces, global workspace tabs, menu items, commands, notifications and an accent color. Workspace tabs are rendered by the core in one shared text-only tab bar; the extension supplies the isolated view, not its own tab navigation. An extension can remove one of its own tabs with `api.ui.removeTab(id)`. Alternative home workspaces replace the visible library content while selected, but are rendered in isolated frames. Extensions cannot arbitrarily rewrite built-in HTML, patch existing host components, intercept core file reads or access the host DOM.

## 9. Core workspace tabs and shared test creation

Feature extensions with `ui.tabs` can register a tab from their runtime entry:

```js
api.ui.registerTab({
  id: 'my-tool',
  title: 'My Tool',
  html: '<main><h1>My Tool</h1><p>Runs in an isolated frame.</p></main>'
});

// Remove a previously registered tab owned by this extension.
api.ui.removeTab('my-tool');
```

The core renders these tabs beside the built-in **Tests** tab in the single top navigation row. All contributed views are sandboxed; tab switching is owned by Testforge, not by the extension.

A contributed view receives a limited `window.TestforgeTab` bridge after the host connects it:

```js
const result = await window.TestforgeTab.tests.create({
  title: 'Imported questions',
  questions: [{
    type: 'single_choice',
    question: 'Which language is used here?',
    options: ['Rust', 'HTML', 'CSS'],
    answers: ['Rust']
  }]
});

await window.TestforgeTab.files.download({
  filename: 'questions.csv',
  content: 'type,question,options,answer\nsingle_choice,Question,One|Two,One',
  mimeType: 'text/csv;charset=utf-8'
});

// Close a tab registered by this extension.
await window.TestforgeTab.tabs.remove('my-tool');
```

The bridge exposes only these methods in this release. It also provides `window.TestforgeTab.i18n.t(key, variables)` and `window.TestforgeTab.i18n.apply(root)` when the manifest grants `i18n`; `apply` translates the `data-tf-i18n*` attributes described above. Each operation is checked again by the host against the installed extension's manifest permissions: `tests.create` requires `tests.write`, downloads require `files.download`, local extension key/value access requires `storage`, asset creation/removal requires `assets.write`, clipboard access requires `clipboard.write`, and tab removal requires `ui.tabs`. The created test is validated by the core and added to the same local library used by CSV imports.

## 10. Testforge 0.8.1 capability APIs

The host enforces every capability against the installed extension manifest. Request only the permissions the extension actually needs. The full runtime API is exposed as `window.Testforge`; extension-owned workspace tabs receive the narrower `window.TestforgeTab` bridge.

### Question and result actions

Declare `ui.questions` and/or `ui.results`, then register actions from `activate(api)`:

```js
api.ui.addQuestionAction({
  id: 'add-to-set',
  title: 'Add to Set',
  icon: 'bookmark-plus',
  side: 'left',
  command: 'example.add-current'
});
api.ui.addResultAction({
  id: 'make-review-test',
  title: 'Create review test',
  command: 'example.create-review'
});

api.events.on('command', (commandId, detail) => {
  if (commandId === 'example.add-current') {
    // detail contains testId and the original questionIndex.
  }
});
```

With `ui.questions`, call `await api.ui.listQuestionActions()` to read visible buttons in the user’s display order. The flexible space is a layout item and is omitted from the result. The returned side reflects the current position relative to that space. Settings → Questions can override the initial order and hide actions. Use stable IDs to keep these preferences across updates. Each item exposes `id`, `extensionId`, `title` and `side`. Core IDs are `back`, `sheet` and `theme`. Use `api.events.on('question:action', ({ id, extensionId }) => console.log(extensionId, id))` with `events` to observe clicks. Only the owner receives the command.

Registering the same ID again updates your own action. Supported icons are `bookmark-plus`, `pin`, `check` and `cross`. Unknown icons fall back to the title. Set `side` to `right` to appear before the theme switch. Other values use the left group. Missing permissions throw. The host rejects blank IDs, titles and commands.

Question actions appear inside the active question card; result actions appear on the completed-test screen. Commands are delivered to the owning extension runtime. Use `tests.read` and/or `tests.write` when the handler needs to read or create tests.

### Optional Markdown and LaTeX renderer

Declare `ui.renderers` and register the supported renderer:

```js
api.ui.registerRenderer({ id: 'latex' });
```

The currently supported renderer id is `latex`. It enables `$...$` inline and `$$...$$` display formulas in the safe core Markdown renderer. Formulas are converted locally into MathML. The parser covers a common school-math subset (fractions, roots, scripts, Greek letters, common operators and elementary functions); it is not a complete TeX/AMS-LaTeX implementation and does not load a CDN. Markdown emphasis, lists, links, code and image syntax are handled by the core renderer.

### Shared local Storage

Declare `files.storage` to create, list or remove files in the user's shared local Storage. In the extension runtime:

```js
const file = await api.localFiles.create({
  filename: 'image.webp',
  mimeType: 'image/webp',
  dataBase64: '...'
});
const files = await api.localFiles.list();
await api.localFiles.remove(file.name);
```

In an extension-owned workspace tab, use the limited bridge:

```js
const file = await window.TestforgeTab.storage.createFile({
  filename: 'source.txt',
  mimeType: 'text/plain;charset=utf-8',
  content: 'Question; Option A|Option B; Option A'
});
const files = await window.TestforgeTab.storage.listFiles();
await window.TestforgeTab.storage.deleteFile(file.name);
```

Text files should pass `content`; binary files should pass `dataBase64`. The host automatically converts supported still images to WebP when the browser can decode and encode them. Animated and vector formats are preserved; unsupported conversions fall back to the original file. The response includes the actual stored filename and a `storage://` URI. A question can reference an image using `![alt](storage://image.webp)`. The host resolves that URI to a local object URL when rendering the question or answer. The Storage `files` store is included in Workspace backup and restore.

### Core workspace navigation

Extensions with `ui.tabs` can register and remove tabs using `api.ui.registerTab({ id, title, html })` and `api.ui.removeTab(id)`. The core owns the tab bar, order, active underline, startup-tab setting and switching. Users can hide the built-in Tests tab and choose an extension tab as the startup workspace. The built-in Storage tab remains available.

## 11. Included examples

Development copies use `dist/extensions/` for local installation archives. This directory is excluded from Git.

- `hello-panel.testex.zip` — home panel, alternative home workspace, command, menu item, events and scoped storage.
- `study-tools.testex.zip` — custom tab and read-only test library API.
- `text-to-csv.testex.zip` — TXT parser, duplicate removal, question shuffle, manual A–H correct-answer balancing, CSV export, editable prompt and direct test creation with its TXT source saved to Storage.
- `question-builder.testex.zip` — visual single-/multiple-choice editor with safe Markdown preview and images stored in shared Storage.
- `wrong-answers.testex.zip` — Add to Subtest question action, persistent Subtest collection and creation of a test from incorrect or partially correct answers.
- `markdown-latex.testex.zip` — optional inline/display LaTeX renderer backed by the local MathML subset.
- `ukrainian-language.testex.zip` — Ukrainian localization package.
- `extension-boilerplate.testex.zip` — minimal starter package.

The editable feature-extension sources are under `examples/extensions/`; the localization example is under `examples/localization-uk/`; the boilerplate is under `boilerplate/`. The standard CSV importer remains built into Tests and is also available through **File → Open CSV**. Text to CSV is a separate optional preparation tab.

## 12. Legacy assets compatibility

Older extensions may still use the `assets.write` capability and the legacy `window.Testforge.assets` / `window.TestforgeTab.assets` methods. These methods store binary data in the legacy workspace-assets store and return a `tfasset://ASSET_ID` URI. The Markdown renderer continues to resolve existing `tfasset://` references for backward compatibility.

For new extensions, prefer the shared Storage API (`files.storage`) and `storage://filename` references. New still-image uploads are automatically converted to WebP when supported and are visible in the Storage workspace tab.


### Parent-linked tests

`tests.create({ title, questions, parentTestId })` accepts an optional `parentTestId`. The core stores the relationship on the new test record when the referenced parent exists. This is used by Wrong Answers to create a Subtest associated with its originating test.

### Site-provided tab views

The site registers trusted views in `extensions/index.js`. Each registration specifies a configuration field, required permissions, a validator and a mount function. The host always checks `ui.tabs` and any additional permissions before validation. Only the trusted view receives local rendering services. ZIP packages cannot register a host module or provide a script URL. Regular HTML tabs keep their sandbox and `window.TestforgeTab` bridge.

### Native exam tabs

A feature with `ui.tabs` and `tests.read` can register a native exam instead of sending HTML. The host validates the configuration and renders its own controls. The feature runtime remains sandboxed. No extension script is evaluated inside the parent document.

```js
api.ui.registerTab({
  id: 'practice',
  title: 'Practice',
  exam: {
    title: 'Практика',
    minutes: 45,
    references: [{ name: 'Математика', pages: ['materials/math-1.png'] }],
    blocks: [['Математика'], [['Фізика', 'Хімія']]]
  }
});
```

The optional `exam.references` array adds up to 20 reference viewers. Give each a name and an ordered list of 1–20 PNG paths relative to the extension archive root. Missing files and non-PNG paths reject registration. Omitting the array hides the reference buttons. The host revokes the local image URLs when it disposes of the tab.

Each block contains subject slots. A string represents one subject and a list represents one elective slot. Each enabled slot takes one CSV. The host reads playable CSVs and library questions locally. It sends no raw Storage files to the extension. The same host API supports the bundled NMT Simulator. The current native exam UI is Ukrainian.

Use a nonempty title and subject names of up to 100 characters. Specify an integer from 1 through 300 minutes. Each list must have 1–20 entries. Missing permissions or malformed configurations reject registration. Removing the tab or disabling the extension disposes of its timer and attempt.

With `tests.read`, `api.tests.list()` and `api.tests.read(id)` expose `format` and optional `subject`. `api.tests.read(id)` includes an optional positive integer `points` per question. For example, `const weight = (await api.tests.read(id)).questions[0].points` returns `undefined` when a question uses the default weight. Invalid weights are reported as invalid CSV rows and reject a package import. See [NMT format](../extensions/nmt-simulator/README.md) for scoring and package layout.

The host offers per-subject random or fixed file selection and requests fullscreen on the timed start gesture. If denied, the attempt continues in the browser window. During a timed block, loss of focus or visibility and fullscreen exit trigger a local warning. The third incident ends the attempt. User names and warning counts are not sent to the extension.

### `api.ui.setQuestionStatus(text)`

A feature with `ui.questions` can show one short plain-text status centered above the current question in Tests. Each call replaces that extension’s previous value. Other extensions keep their own values. Pass an empty string to clear it. Disabling or removing the extension also clears its status.

```js
await api.ui.setQuestionStatus('00:00:05');
```

The runtime throws if the permission is missing. The host checks the permission too and rejects requests for non-string values or strings longer than 64 UTF-16 code units. The host renders text only and truncates long labels visually. Save any persistent data separately using the storage API.

[Answer Time](../extensions/answer-time/main.js) combines this method with `question:answered`, scoped storage and a sandboxed tab. It counts fully correct answers from the moment the extension is enabled, including correct answers on new attempts. Skipped, partial and incorrect answers earn no time. Opening a saved attempt does not replay checked questions. NMT Simulator runs separately.

### Package formats and Storage

A package has manifest.json, test.csv and optional relative images. An explicit Default manifest overrides stale format labels on choice-only CSVs. The subject and variant are metadata, independent of the runner. The Tests runner accepts single_choice and multiple_choice in Default format. Other formats stay in Storage, including when imported through Tests. Extension-specific validators, grading and question types are registered by trusted site modules. Sandbox code cannot register executable format handlers.

    {"format":"Default format","subject":"Історія України","variant":7}

The native exam renderer can use an optional package import service with the files.storage permission in addition to ui.tabs and tests.read. For example, its host-side adapter can call

    if (services.importPackage) await services.importPackage(new File([bytes], 'practice.test.zip'));

Without permission the service is absent and manual Storage import still works. Invalid packages and oversized files reject the promise. This service is unavailable to iframe scripts. Local file listings expose displayName for presentation. Keep using name as the stable storage:// identifier across renames and folder moves.
