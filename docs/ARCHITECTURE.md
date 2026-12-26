# Testforge architecture

This document describes the implementation in Testforge `0.8.1`.

## Runtime layout

```text
index.html + styles.css
        │
        ▼
     app.js  ──────────────── screens, navigation, test runner and host APIs
        │
        ├── src/core/questions.js   CSV parsing, normalization and scoring
        ├── src/core/i18n.js        translation lookup and formatting
        ├── src/core/storage.js     IndexedDB wrapper and schema migration
        ├── src/core/zip.js         ZIP reader, path checks and CRC validation
        ├── src/core/extensions.js  package manager, permissions and type registry
        ├── src/core/markdown.js    safe Markdown DOM renderer and resource references
        ├── src/core/mathml.js      dependency-free LaTeX subset to MathML
        └── src/core/run-state.js   resumable run validation and progress calculation
```

There is no build step or runtime package dependency. Browser-native ES modules load from the repository root; GitHub Pages can serve the files directly.

## Data ownership

| Data | Storage | Scope |
|---|---|---|
| Tests, display mode and scale | `localStorage` library record | Current browser origin/profile |
| Per-test run sessions | `localStorage` `sessions[testId]` | One resumable session per test |
| Application preferences | `localStorage` | Current browser origin/profile |
| Installed extension snapshots | IndexedDB `extensions` | Current browser origin/profile |
| Extension namespaced key/value data | IndexedDB `extensionStorage` | Namespaced by extension id |
| Legacy image assets/background | IndexedDB `assets` | Current browser origin/profile |
| User files and question images | IndexedDB `files` | Current browser origin/profile |

`src/core/storage.js` maintains the `extensions`, `extensionStorage`, `assets` and `files` stores. The database schema was upgraded to version 2; the new `files` store is created without deleting existing stores or their records.

No user data is uploaded to a server. There is no login or built-in synchronization.

## Startup and migration

1. Load settings and the local test library.
2. Migrate legacy library/session records into the version 4 library shape, including any legacy `activeRun` into `sessions[testId]`.
3. Open IndexedDB and load the background image.
4. Read installed packages and activate enabled feature/localization extensions.
5. Restore an active unfinished run if the last page state was inside a test; otherwise open the configured start-up workspace tab.
6. Render the workspace tab bar from built-in tabs and extension contributions.

The library stores test records, view mode, zoom, run sessions and the optional last active run. A run session stores the ordered question indices, current position, selected answers, checked states, run mode and completion flag. `run-state.js` validates the saved order before resuming. The per-test session survives leaving the runner and opening the app again. Progress is the proportion of checked questions; 100% is reserved for a completed test. Skipping unanswered questions therefore does not falsely increase completion progress.

The main navigation bar owns built-in Tests, Storage and Edit CSV tabs plus every contributed extension tab. Tab order, visibility and start-up tab are user settings. Reordering is performed from Settings → Navigation; the top bar itself is not draggable. The separator is a normal persisted item. Hiding the built-in Tests tab does not remove the test APIs; an installed extension can be selected as the start-up workspace.

## Local Storage resource pipeline

The IndexedDB `files` store contains `{ key, name, mimeType, size, blob, createdAt }` records. File names are sanitized and made unique. Files can be imported in the Storage view or created by an extension with the `files.storage` capability.

The WebP conversion step is applied automatically at write time for supported still images. The host attempts `createImageBitmap` plus canvas `toBlob('image/webp')`; on unsupported browsers or conversion errors the original Blob is saved. Animated GIF, SVG, AVIF and existing WebP files are preserved.

Markdown image links can point to `storage://<encoded-filename>`. The renderer creates an image element with a storage reference; the host resolves the file from IndexedDB and supplies an object URL. The older `tfasset://<id>` scheme remains supported for backwards compatibility. Deleting a file removes it from Storage; any question still referencing it will display an unavailable-image state rather than silently embedding a copy.


## CSV source synchronization and editor

Every CSV imported through Tests is stored as a Blob in the IndexedDB `files` store. The test record carries `sourceFileName`, which links the parsed questions to that exact stored CSV. Edit CSV uses this association to load the source, edit either the raw source or the parsed row model, and overwrite the original Storage file on Save. The corresponding test record is updated in the same operation, and its stale run session is invalidated because question content may have changed.

`src/core/csv-editor.js` owns the pure parse/serialize/transform helpers. `src/core/grouping.js` provides stable grouping independent of presentation and is currently used by Storage to render Images, CSV and Text sections.

Wrong Answers stores question references in its own extension namespace using a key scoped to the parent test ID. Manually selected questions and incorrect/partial results therefore accumulate per original test. `tests.create` accepts an optional `parentTestId` to preserve the relationship when a Subtest is generated.

## Markdown and LaTeX rendering

`src/core/markdown.js` creates DOM nodes from a restricted Markdown subset and never interprets author-provided HTML. Supported elements include headings, paragraphs, emphasis, lists, blockquotes, code, safe HTTPS/mailto links and images. The extension contribution `ui.renderers` can enable the currently supported `latex` renderer. `src/core/mathml.js` converts a common school-math LaTeX subset into MathML elements using `createElementNS`; it does not evaluate arbitrary code or load external scripts. It is not a full TeX engine.

## Extension pipeline

`src/core/zip.js` reads and validates archive paths, local/central headers, bounds, compression methods, declared/unpacked size and CRC-32. `src/core/extensions.js` validates manifests, app version ranges, dependencies and permissions, then stores an immutable package snapshot in IndexedDB.

The shared installer supports `feature` and `localization` type handlers. `registerType(type, handler)` is available to core source modules; arbitrary third-party packages cannot register new package types at runtime in this version.

### Feature extensions

Feature code runs inside sandboxed iframes with no same-origin permission. A private `MessageChannel` connects the iframe to the host. The host checks the owning manifest's permission for every operation. Extension code cannot access the host DOM, `localStorage` or IndexedDB directly.

Contribution points:

- `ui.home`: add a panel or alternative home page.
- `ui.tabs`: add/remove a tab in the core-managed workspace navigation.
- `ui.menu` and `commands`: add menu actions and extension commands.
- `ui.questions`: add buttons/actions to the current question card.
- `ui.results`: add actions to the completed-test screen.
- `ui.renderers`: register an optional renderer contribution. Currently only `latex` is supported.
- `ui.theme`: set the active session accent color.
- `events`: subscribe to application and test lifecycle events.
- `storage`: read/write namespaced extension data.
- `tests.read` / `tests.write`: read test records or create validated tests.
- `files.storage`: create, list and delete files in the shared local Storage.
- `files.download`: request a user-visible download.
- `assets.write`: manage the legacy asset store.
- `clipboard.write`: request host-mediated text copying.

The feature runtime exposes `api.ui.addQuestionAction`, `api.ui.addResultAction`, `api.ui.registerRenderer`, and `api.localFiles.create/list/remove`. A contributed tab receives `window.TestforgeTab` with `tests.create`, `storage.get/set/createFile/listFiles/deleteFile`, `clipboard.writeText`, `files.download`, and tab-management methods. Every API method is checked by the host against the installed manifest. Extensions never receive arbitrary DOM access.

The Wrong Answers extension uses the question/result action slots and extension-scoped storage. Text to CSV and Question Builder use the common tabs and test/storage APIs. Markdown & LaTeX enables the renderer slot; actual Markdown parsing remains in the core.

### Localization

Localization extensions are data-only and provide `locales/<locale>.json`. UI strings resolve through stable message keys; English is the fallback. Plural rules use `Intl.PluralRules`. Feature extensions may declare `localization.source`, request `i18n`, and annotate their sandboxed HTML with `data-tf-i18n*` attributes. The core applies saved translations on initial render and observes dynamically inserted elements. Contribution labels can use `titleKey` so host-rendered tabs and actions follow the selected locale.

## Test scoring and Answer Sheet

`src/core/questions.js` validates imported and extension-created questions. Options and answer values preserve case after Unicode normalization. Exact duplicate option values are collapsed; a case-insensitive fallback is allowed only when it identifies one unambiguous option.

The Answer Sheet is a view over `currentRun.order`. Cell states are unanswered (grey), fully correct (green), incorrect (red), and partial multiple-choice (orange). Partial answers do not enter the three legend counters. Each question is at most one point; multiple-choice scoring is rounded to tenths per question and totals are accumulated in integer tenths, capped at the question count.

## Workspace backup and restore

Workspace export can include selected categories (Tests, Settings, Extensions and Files). Required source files and referenced assets are added as dependencies. Workspace export contains the test library and all per-test sessions, settings, every installed extension (enabled or disabled) with the original package file bytes, extension-scoped data, legacy assets and every Storage Blob. Workspace import validates the library, extension paths and file records before replacing local stores and reloading the app.

Backups are local files, not cloud sync. Large Storage files increase the workspace export size because Blobs are encoded into the portable JSON container.

## Security and known limits

- Installed extensions are third-party code. Sandboxing and permissions reduce access but do not make malicious code harmless; install only trusted packages.
- The package system has no signing, public repository or automatic update service.
- Storage file deletion does not currently scan every test and extension to rewrite dangling `storage://` references.
- The automatic WebP conversion pipeline depends on browser image decode/canvas encode support; if conversion is unsupported the original file is retained.
- The LaTeX parser covers common school notation, not full TeX/AMS-LaTeX packages or arbitrary custom macros.
- There is no cross-device synchronization.
