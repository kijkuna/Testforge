// Only modules shipped with the site can register native renderers.
// Sandbox messages select a known configuration field, never a module URL.
const views = new Map();

export function registerTabView(field, adapter) {
  if (views.has(field)) throw new Error('Duplicate tab renderer.');
  views.set(field, adapter);
}

export function prepareTabView(data, files, requirePermission) {
  for (const [field, adapter] of views) {
    if (!Object.hasOwn(data, field) || !data[field]) continue;
    for (const permission of adapter.permissions) requirePermission(permission);
    const config = adapter.validate(data[field], files);
    return async (root, services) => adapter.mount(root, config, {
      importPackage: services.importPackage,
      writeQuestionText: services.writeQuestionText,
      loadTests: adapter.permissions.includes('tests.read') ? services.loadTests : undefined,
    });
  }
  return null;
}
