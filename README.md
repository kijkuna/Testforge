# Testforge 0.8.1

Testforge is a static, browser-based test runner built with plain HTML, CSS and JavaScript. It has no npm dependencies, package manager or build step. The repository root can be published directly with GitHub Pages.

## Run locally

Use a local HTTP server (ES modules, IndexedDB, image processing and sandboxed extension frames work more predictably over HTTP than from `file://`):

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Import tests

Use **File → Open CSV**, the first tile in Grid/Rows, or drag `.csv` files onto the page. Required columns are `type`, `question`, `options` and `answer`; their order does not matter. Default format question types are `single_choice` and `multiple_choice`. Options and answers are separated by `|` inside their respective fields. Fields containing commas, quotes or line breaks should use standard CSV quoting.

```csv
type,question,options,answer
single_choice,What is the capital of UK?,"London|Paris|Berlin",London
multiple_choice,Which are languages?,"Python|Java|HTML|CSS","Python|Java"
```


## Built-in Storage

Drop files anywhere in Storage to add them as files. Drop CSVs on a Tests group to import them into that group. If the browser refuses to store a CSV, Testforge still opens its parsed questions. Keep the original CSV. In a private window, export the workspace before closing the session.

The **Storage** workspace tab is a local file manager backed by IndexedDB. It accepts arbitrary files (including TXT, CSV and images), supports download and deletion, and exposes `storage://filename` references to the Markdown renderer:

```markdown
![Historical map](storage://europe-map.webp)
```

Images imported into Storage or written there by an extension are automatically converted to WebP when the browser can decode and encode them. Animated and vector formats are preserved. If conversion is unavailable or fails, the original file is retained; no conversion preference is required.

## Extensions

Extensions are `.testex.zip` archives. Current types:

- `feature`: classic JavaScript entry running in a sandboxed iframe with a capability-checked API.
- `localization`: data-only translation package with a `locales/<locale>.json` catalog.

Feature extensions can register core-managed workspace tabs, menu entries, question actions, result actions and optional renderers. The entire top navigation row (File, Extensions, Help, Settings, separator, Tests, Storage, Edit CSV and extension tabs) is configured in **Settings → Navigation**. Drag items in that settings panel, toggle visibility with the checkboxes, and choose the start-up workspace. The top navigation itself is not draggable, so dragging onto it cannot trigger file import.

See [Extension Developer Guide](docs/EXTENSIONS.md) for manifests, permissions, API methods, sandbox rules and examples. [Architecture notes](docs/ARCHITECTURE.md) describe data ownership, progress sessions and Storage.

## Local data and portable Workspace

- Tests, run sessions, view preferences and UI settings are stored in `localStorage`.
- Installed extensions, extension-scoped key/value data, local assets and Storage files are stored in IndexedDB.
- **Export Workspace** opens a category-selection dialog for Tests, Settings, Extensions and Files. All categories are selected by default. Required source files and referenced assets are included as dependencies even when the Files category is not selected.
- Workspace import validates the archive data, replaces the current local workspace after confirmation and reloads the app.
- Data belongs to the current browser origin/profile. There is no server, account or cross-device synchronization.
- If IndexedDB is unavailable, extension and file storage falls back to memory for the current page session and will not survive a reload.

## Markdown and LaTeX

Question text and answer options use the core's safe Markdown subset: headings, emphasis, strike-through, ordered/unordered lists, blockquotes, fenced/inline code, HTTPS/mailto links and images. Raw HTML is not interpreted. The optional Markdown & LaTeX extension enables `$...$` inline formulas and `$$...$$` display formulas, converted locally into MathML. Its parser supports common school-math syntax (fractions, roots, scripts, Greek letters, common operators and elementary functions); it is not a full TeX/AMS-LaTeX implementation and does not load a CDN.

Images in questions can use `storage://` URIs or legacy `tfasset://` URIs. Workspace export includes all associated local files.
