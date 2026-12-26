# Feature extension boilerplate

1. Copy this directory to a new project folder.
2. Change `id`, `name`, `description`, `author` and the version range in `manifest.json`.
3. Add only the permissions your code needs.
4. Implement `TestforgeExtension.activate(api)` in `main.js`.
5. From this directory, create the archive so `manifest.json` stays at the ZIP root:

```sh
zip -r my-extension.testex.zip manifest.json main.js README.md
```

See `../docs/EXTENSIONS.md` in the repository for the API reference, security model and additional examples.
