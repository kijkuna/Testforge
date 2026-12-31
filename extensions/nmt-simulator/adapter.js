export function examConfig(data, files = []) {
  const validName = value => typeof value === 'string' && value.trim() && value.length <= 100;
  const validList = list => Array.isArray(list) && list.length > 0 && list.length <= 20;
  if (!validName(data.title) || !Number.isInteger(data.minutes) || data.minutes < 1 || data.minutes > 300 ||
      !validList(data.blocks) || !data.blocks.every(block => validList(block) && block.every(slot =>
        validName(slot) || (validList(slot) && slot.every(validName))))) throw new Error('Invalid exam configuration.');
  const refs = data.references ?? [];
  if (!Array.isArray(refs) || refs.length > 20) throw new Error('Invalid exam references.');
  const references = refs.map(ref => {
    if (!validName(ref?.name) || !validList(ref.pages)) throw new Error('Invalid exam reference.');
    const pages = ref.pages.map(path => {
      const file = files.find(item => item.path === path);
      if (!file || !/\.png$/i.test(path)) throw new Error('Missing PNG in exam package.');
      return new Blob([file.content], { type: 'image/png' });
    });
    return { name:ref.name, pages };
  });
  return { ...data, references };
}

function stylesheet(file) {
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL(file, import.meta.url).href;
    link.onload = resolve;
    link.onerror = () => {
      link.remove();
      reject(new Error('Не вдалося завантажити стилі. Відкрийте вкладку ще раз.'));
    };
    document.head.append(link);
  });
}

let resources;
export async function mount(root, config, { loadTests, writeQuestionText, importPackage }) {
  resources ??= Promise.all([
    import('./exam.js'), stylesheet('exam.css'), stylesheet('exam-entry.css'),
  ]).catch(error => {
    resources = null;
    throw error;
  });
  const [{ mountExam }] = await resources;
  if (!root.isConnected) return;
  root.classList.add('exam-view');
  return mountExam(root, config, loadTests, writeQuestionText, importPackage);
}
