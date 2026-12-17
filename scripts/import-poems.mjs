import fs from 'node:fs';
import path from 'node:path';

const SOURCE_HTML = 'C:\\Users\\15408\\Desktop\\1\\随笔\\苔庭诗帖.html';
const OUT_DIR = path.resolve(process.cwd(), 'src/content/poems');

const CATEGORY_MAP = {
  0: '心绪',
  1: '山川',
  2: '祈祷',
  3: '叙事',
  4: '断章',
};

function cleanPoemBody(raw, title, date) {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  // Skip leading empty lines
  while (i < lines.length && lines[i].trim() === '') i++;

  let manuscriptNote = '';
  const normTitle = title.replace(/[《》\s]/g, '');

  // Inspect up to 3 non-empty header lines before the first blank line
  let checked = 0;
  while (i < lines.length && checked < 3) {
    const trimmed = lines[i].trim();
    if (trimmed === '') {
      i++;
      break;
    }

    const normLine = trimmed.replace(/[《》\s]/g, '');
    const isTitleOnly = normLine === normTitle;
    const isTitleWithDate = date && normLine.startsWith(normTitle) && normLine.includes(date);
    const isDateOnly = date && trimmed === date;
    const isDateWithNote = /^\d{4}(?:\.\d{1,2}){0,2}\s*[（(].*[)）]$/.test(trimmed);
    const isParenNote = /^[（(].*[)）]$/.test(trimmed);

    if (isTitleOnly || isTitleWithDate || isDateOnly) {
      i++;
      checked++;
      continue;
    }

    if (isDateWithNote) {
      const m = trimmed.match(/[（(](.*)[)）]/);
      if (m) manuscriptNote = m[1].trim();
      i++;
      checked++;
      continue;
    }

    if (isParenNote) {
      manuscriptNote = trimmed.slice(1, -1).trim();
      i++;
      checked++;
      continue;
    }

    break;
  }

  // Strip only leading/trailing completely empty lines, never touch internal spaces or indentation
  let start = i;
  while (start < lines.length && lines[start].trim() === '') start++;
  let end = lines.length - 1;
  while (end >= start && lines[end].trim() === '') end--;

  const body = lines.slice(start, end + 1).join('\n');
  return { body, manuscriptNote };
}

function main() {
  const html = fs.readFileSync(SOURCE_HTML, 'utf8');
  const match = html.match(/<script[^>]*id=["']poems-data["'][^>]*>([\s\S]*?)<\/script>/);
  if (!match) {
    throw new Error('Could not find #poems-data script tag in ' + SOURCE_HTML);
  }

  const poems = JSON.parse(match[1]);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const existing of fs.readdirSync(OUT_DIR)) {
    if (existing.endsWith('.md')) {
      fs.unlinkSync(path.join(OUT_DIR, existing));
    }
  }

  poems.forEach((p, idx) => {
    const { body, manuscriptNote } = cleanPoemBody(p.raw || '', p.title || '', p.date || '');
    const theme = CATEGORY_MAP[p.category] ?? '心绪';

    const fmLines = [
      '---',
      `title: ${JSON.stringify(p.title || '无题')}`,
      `date: ${JSON.stringify(p.date || '')}`,
      `theme: ${JSON.stringify(theme)}`,
      `excerpt: ${JSON.stringify(p.excerpt || '')}`,
      `sourceFile: ${JSON.stringify(p.file || '')}`,
      `manuscriptNote: ${JSON.stringify(manuscriptNote)}`,
      `order: ${idx + 1}`,
      '---',
      '',
    ];

    const outPath = path.join(OUT_DIR, `${p.id}.md`);
    fs.writeFileSync(outPath, fmLines.join('\n') + body + '\n', 'utf8');
  });

  console.log(`Imported ${poems.length} poems into ${OUT_DIR}`);
}

main();
