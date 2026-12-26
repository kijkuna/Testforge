const ASSET_SCHEME = /^tfasset:\/\/([a-zA-Z0-9_-]{1,120})$/;
const DATA_IMAGE = /^data:image\/(?:png|jpeg|gif|webp);base64,[a-zA-Z0-9+/=]+$/;
import { renderLatexMath } from './mathml.js?v=0.8.1';

function appendText(parent, value) {
  if (value) parent.append(document.createTextNode(value));
}

function appendInline(parent, source, options = {}) {
  const pattern = /(?<display>\$\$([\s\S]+?)\$\$)|(?<inline>\$((?:\\.|[^$\n])+?)\$)|(?<image>!\[([^\]]*)\]\(([^)\s]+)\))|(?<link>\[([^\]]+)\]\(([^)\s]+)\))|(?<code>`([^`]+)`)|(?<bold>\*\*(.+?)\*\*|__(.+?)__)|(?<strike>~~(.+?)~~)|(?<italic>\*(.+?)\*)/g;
  let cursor = 0;
  let match;
  while ((match = pattern.exec(source))) {
    appendText(parent, source.slice(cursor, match.index));
    const groups = match.groups || {};
    if (groups.display || groups.inline) {
      const display = Boolean(groups.display);
      const formula = (display ? groups.display : groups.inline).slice(display ? 2 : 1, display ? -2 : -1);
      if (options.latex) parent.append(renderLatexMath(formula, display));
      else appendText(parent, match[0]);
    } else if (groups.image) {
      const alt = groups.image ? groups.image.slice(2, groups.image.indexOf('](')) : '';
      const url = groups.image.slice(groups.image.indexOf('](') + 2, -1);
      const asset = url.match(ASSET_SCHEME);
      const storage = url.match(/^storage:\/\/(.+)$/i);
      if (asset || storage || DATA_IMAGE.test(url) || /^https:\/\//i.test(url)) {
        const image = document.createElement('img');
        image.className = 'markdown-image';
        image.alt = alt;
        image.loading = 'lazy';
        if (asset) image.dataset.assetId = asset[1];
        else if (storage) {
          try { image.dataset.storageName = decodeURIComponent(storage[1]); }
          catch { image.alt = alt || 'Invalid storage path'; }
        } else image.src = url;
        parent.append(image);
      } else appendText(parent, alt || '[image]');
    } else if (groups.link) {
      const label = groups.link.slice(1, groups.link.indexOf(']('));
      const href = groups.link.slice(groups.link.indexOf('](') + 2, -1);
      if (/^(https:\/\/|mailto:)/i.test(href)) {
        const link = document.createElement('a');
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        appendText(link, label);
        parent.append(link);
      } else appendText(parent, label);
    } else if (groups.code) {
      const code = document.createElement('code');
      appendText(code, groups.code.slice(1, -1));
      parent.append(code);
    } else if (groups.bold) {
      const content = groups.bold.startsWith('**') ? groups.bold.slice(2, -2) : groups.bold.slice(2, -2);
      const node = document.createElement('strong');
      appendText(node, content);
      parent.append(node);
    } else if (groups.strike) {
      const node = document.createElement('del');
      appendText(node, groups.strike.slice(2, -2));
      parent.append(node);
    } else if (groups.italic) {
      const node = document.createElement('em');
      appendText(node, groups.italic.slice(1, -1));
      parent.append(node);
    }
    cursor = pattern.lastIndex;
  }
  appendText(parent, source.slice(cursor));
}

/** Render a deliberately small, safe Markdown subset without accepting raw HTML. */
export function renderMarkdown(container, markdown, options = {}) {
  container.replaceChildren();
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    if (/^```/.test(line.trim())) {
      index += 1;
      const codeLines = [];
      while (index < lines.length && !/^```/.test(lines[index].trim())) codeLines.push(lines[index++]);
      if (index < lines.length) index += 1;
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.textContent = codeLines.join('\n');
      pre.append(code);
      container.append(pre);
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const node = document.createElement(`h${heading[1].length}`);
      appendInline(node, heading[2], options);
      container.append(node);
      index += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote = document.createElement('blockquote');
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        const paragraph = document.createElement('p');
        appendInline(paragraph, lines[index++].replace(/^>\s?/, ''), options);
        quote.append(paragraph);
      }
      container.append(quote);
      continue;
    }

    const listMatch = line.match(/^\s*([-+*]|\d+\.)\s+(.+)$/);
    if (listMatch) {
      const ordered = /^\d/.test(listMatch[1]);
      const list = document.createElement(ordered ? 'ol' : 'ul');
      while (index < lines.length) {
        const item = lines[index].match(/^\s*([-+*]|\d+\.)\s+(.+)$/);
        if (!item || /^\d/.test(item[1]) !== ordered) break;
        const li = document.createElement('li');
        appendInline(li, item[2], options);
        list.append(li);
        index += 1;
      }
      container.append(list);
      continue;
    }

    const paragraphLines = [];
    while (index < lines.length && lines[index].trim()
      && !/^```/.test(lines[index].trim())
      && !/^#{1,6}\s+/.test(lines[index])
      && !/^>\s?/.test(lines[index])
      && !/^\s*([-+*]|\d+\.)\s+/.test(lines[index])) {
      paragraphLines.push(lines[index++]);
    }
    const paragraph = document.createElement('p');
    paragraphLines.forEach((text, lineIndex) => {
      if (lineIndex) paragraph.append(document.createElement('br'));
      appendInline(paragraph, text, options);
    });
    container.append(paragraph);
  }
}
