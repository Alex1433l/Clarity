import JSZip from 'jszip';

export interface ImportedNote {
  title: string;
  content: string;
  path: string[];
}

const SUPPORTED_EXTENSIONS = new Set(['html', 'htm', 'md', 'markdown', 'txt']);
const IGNORED_PATH_PARTS = new Set(['__MACOSX', 'assets', 'images']);

function extensionOf(path: string): string {
  return path.split('.').pop()?.toLowerCase() ?? '';
}

function fileNameWithoutExtension(path: string): string {
  const name = path.split('/').pop() ?? path;
  return name.replace(/\.(html?|markdown?|txt)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Anotação importada';
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  }[character] ?? character));
}

function sanitizeHtml(value: string): string {
  const document = new DOMParser().parseFromString(value, 'text/html');
  document.querySelectorAll('script, style, iframe, object, embed, form, link, meta, base').forEach((element) => element.remove());
  document.querySelectorAll('*').forEach((element) => {
    [...element.attributes].forEach((attribute) => {
      if (attribute.name.toLowerCase().startsWith('on')) element.removeAttribute(attribute.name);
      if (['href', 'src', 'action'].includes(attribute.name.toLowerCase()) && /^(javascript|data):/i.test(attribute.value.trim())) {
        element.removeAttribute(attribute.name);
      }
    });
  });
  return document.body.innerHTML.trim();
}

function markdownToHtml(value: string): { title: string | null; content: string } {
  const lines = value.replace(/\r\n?/g, '\n').split('\n');
  let title: string | null = null;
  const html: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const closeList = () => {
    if (listType) html.push(`</${listType}>`);
    listType = null;
  };

  for (const line of lines) {
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (heading) {
      closeList();
      const level = heading[1].length;
      const headingText = escapeHtml(heading[2].trim());
      if (!title && level === 1) title = heading[2].trim();
      html.push(`<h${level}>${headingText}</h${level}>`);
    } else if (unordered || ordered) {
      const nextType = unordered ? 'ul' : 'ol';
      if (listType !== nextType) {
        closeList();
        listType = nextType;
        html.push(`<${listType}>`);
      }
      html.push(`<li>${escapeHtml((unordered?.[1] ?? ordered?.[1]).trim())}</li>`);
    } else if (line.trim()) {
      closeList();
      html.push(`<p>${escapeHtml(line.trim())}</p>`);
    } else {
      closeList();
    }
  }

  closeList();
  return { title, content: html.join('') };
}

function titleFromHtml(value: string, fallback: string): string {
  const document = new DOMParser().parseFromString(value, 'text/html');
  return document.querySelector('h1')?.textContent?.trim()
    || document.querySelector('title')?.textContent?.trim()
    || fallback;
}

function buildPath(rawPath: string): string[] {
  return rawPath
    .split('/')
    .filter((part) => part && !IGNORED_PATH_PARTS.has(part))
    .map((part) => fileNameWithoutExtension(part));
}

async function parseFile(path: string, content: string): Promise<ImportedNote> {
  const extension = extensionOf(path);
  const fallbackTitle = fileNameWithoutExtension(path);
  if (extension === 'html' || extension === 'htm') {
    return { title: titleFromHtml(content, fallbackTitle), content: sanitizeHtml(content), path: buildPath(path) };
  }

  const markdown = markdownToHtml(content);
  return {
    title: markdown.title ?? fallbackTitle,
    content: markdown.content,
    path: buildPath(path),
  };
}

export async function parseNotionExport(file: File): Promise<ImportedNote[]> {
  if (file.name.toLowerCase().endsWith('.zip')) {
    const zip = await JSZip.loadAsync(file);
    const entries: Promise<ImportedNote>[] = [];
    zip.forEach((path, entry) => {
      const extension = extensionOf(path);
      if (entry.dir || !SUPPORTED_EXTENSIONS.has(extension) || path.split('/').some((part) => IGNORED_PATH_PARTS.has(part))) return;
      entries.push(entry.async('string').then((content) => parseFile(path, content)));
    });
    const notes = await Promise.all(entries);
    return notes.filter((note) => note.content.trim() && note.path.length > 0);
  }

  const extension = extensionOf(file.name);
  if (!SUPPORTED_EXTENSIONS.has(extension)) throw new Error('unsupported');
  const content = await file.text();
  const note = await parseFile(file.name, content);
  return note.content.trim() ? [note] : [];
}
