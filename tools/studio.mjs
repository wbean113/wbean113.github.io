import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();
const PORT = Number(process.env.STUDIO_PORT || 4399);
const STUDIO_HTML = path.join(ROOT, 'tools', 'studio.html');
const IMG_DIR = path.join(ROOT, 'public', 'img');
const GALLERY_JSON = path.join(ROOT, 'src', 'data', 'gallery.json');

const SECTIONS = new Set(['poems', 'fiction', 'notes', 'travel']);
const ALL_SECTIONS = new Set(['poems', 'fiction', 'notes', 'travel', 'projects']);
const SECTION_LABELS = { poems: '诗', fiction: '小说', notes: '随笔', travel: '行旅', projects: '代码' };
const POEM_THEMES = new Set(['心绪', '山川', '祈祷', '叙事', '断章']);

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

function makeSlug(prefix = '') {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const cleanPrefix = (prefix || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const rand = crypto.randomBytes(3).toString('hex');
  return cleanPrefix ? `${cleanPrefix}-${rand}` : `${y}-${m}-${day}-${rand}`;
}

function autoExcerpt(body, provided = '') {
  const clean = (provided || '').trim();
  if (clean) return clean;
  const lines = (body || '').replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    const t = line.replace(/^[#>\-*`\s]+/, '').trim();
    if (t) return t.length > 42 ? `${t.slice(0, 42)}…` : t;
  }
  return '';
}

function getMaxPoemOrder() {
  const dir = path.join(ROOT, 'src', 'content', 'poems');
  if (!fs.existsSync(dir)) return 0;
  let max = 0;
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.md')) continue;
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    const m = text.match(/^order:\s*(\d+)/m);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max;
}

function readGallery() {
  if (!fs.existsSync(GALLERY_JSON)) return [];
  try {
    return JSON.parse(fs.readFileSync(GALLERY_JSON, 'utf8'));
  } catch {
    return [];
  }
}

function countMd(section) {
  const dir = path.join(ROOT, 'src', 'content', section);
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).length;
}

function listImages() {
  if (!fs.existsSync(IMG_DIR)) return [];
  return fs.readdirSync(IMG_DIR).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f));
}

function parseFrontmatterMeta(text) {
  const norm = text.replace(/\r\n/g, '\n');
  const m = norm.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!m) return {};
  const fm = m[1];
  const getVal = (key) => {
    const line = fm.match(new RegExp(`^${key}:\\s*(.*)$`, 'm'));
    if (!line) return '';
    let v = line[1].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      try {
        if (v.startsWith('"')) return JSON.parse(v);
      } catch { /* fallback */ }
      return v.slice(1, -1);
    }
    return v;
  };
  return {
    title: getVal('title'),
    date: getVal('date'),
    theme: getVal('theme'),
    excerpt: getVal('excerpt'),
    hidden: /^hidden:\s*true\b/im.test(fm),
  };
}

function resolveItemPath(section, filename) {
  if (!ALL_SECTIONS.has(section)) throw new Error('不支持的栏目');
  const base = path.basename(String(filename || ''));
  if (!base.endsWith('.md') || base !== filename) throw new Error('非法文件名');
  const dir = path.join(ROOT, 'src', 'content', section);
  const full = path.join(dir, base);
  if (!full.startsWith(dir + path.sep) || !fs.existsSync(full)) {
    throw new Error('找不到对应文件');
  }
  return full;
}

function setFrontmatterHidden(text, hidden) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const norm = text.replace(/\r\n/g, '\n');
  const m = norm.match(/^---\n([\s\S]*?)\n---(\n[\s\S]*)?$/);
  if (!m) {
    return `---\nhidden: ${hidden}\n---\n${norm}`.replace(/\n/g, eol);
  }
  let fm = m[1];
  const rest = m[2] ?? '\n';
  if (/^hidden:\s*.*$/m.test(fm)) {
    fm = fm.replace(/^hidden:\s*.*$/m, `hidden: ${hidden}`);
  } else {
    fm = `${fm}\nhidden: ${hidden}`;
  }
  return `---\n${fm}\n---${rest}`.replace(/\n/g, eol);
}

function buildMarkdown(section, data, orderOverride) {
  const title = (data.title || '无题').trim();
  const date = (data.date || todayStr()).trim();
  const body = (data.body || '').replace(/\r\n/g, '\n').replace(/^\n+|\n+$/g, '');
  const excerpt = autoExcerpt(body, data.excerpt);

  const lines = ['---', `title: ${JSON.stringify(title)}`, `date: ${JSON.stringify(date)}`];

  if (section === 'poems') {
    const theme = POEM_THEMES.has(data.theme) ? data.theme : '心绪';
    const order = typeof orderOverride === 'number' ? orderOverride : getMaxPoemOrder() + 1;
    lines.push(
      `theme: ${JSON.stringify(theme)}`,
      `excerpt: ${JSON.stringify(excerpt)}`,
      `sourceFile: ${JSON.stringify(data.sourceFile || '')}`,
      `manuscriptNote: ${JSON.stringify(data.manuscriptNote || '')}`,
      `order: ${order}`
    );
  } else if (section === 'fiction') {
    const chars = body.replace(/\s+/g, '').length;
    const words = (data.words || '').trim() || `约 ${chars} 字`;
    lines.push(
      `chapter: ${JSON.stringify((data.chapter || '').trim())}`,
      `words: ${JSON.stringify(words)}`,
      `excerpt: ${JSON.stringify(excerpt)}`
    );
  } else if (section === 'notes') {
    lines.push(
      `mood: ${JSON.stringify((data.mood || '随笔').trim())}`,
      `excerpt: ${JSON.stringify(excerpt)}`
    );
  } else if (section === 'travel') {
    lines.push(
      `location: ${JSON.stringify((data.location || '').trim())}`,
      `cover: ${JSON.stringify((data.cover || '').trim())}`,
      `excerpt: ${JSON.stringify(excerpt)}`
    );
  }

  lines.push('---', '');
  return lines.join('\n') + body + '\n';
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 32 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('请求体积过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('JSON 格式错误'));
      }
    });
    req.on('error', reject);
  });
}

const MIME_MAP = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  try {
    if (req.method === 'GET' && url.pathname === '/') {
      const html = fs.readFileSync(STUDIO_HTML, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (req.method === 'GET' && url.pathname.startsWith('/img/')) {
      const name = path.basename(decodeURIComponent(url.pathname));
      const full = path.join(IMG_DIR, name);
      if (full.startsWith(IMG_DIR) && fs.existsSync(full)) {
        const ext = path.extname(name).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
        fs.createReadStream(full).pipe(res);
        return;
      }
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/status') {
      const gallery = readGallery();
      sendJson(res, 200, {
        ok: true,
        counts: {
          poems: countMd('poems'),
          fiction: countMd('fiction'),
          notes: countMd('notes'),
          travel: countMd('travel'),
          projects: countMd('projects'),
          gallery: gallery.length,
        },
        images: listImages(),
        gallery,
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/items') {
      const items = [];
      for (const sec of ALL_SECTIONS) {
        const dir = path.join(ROOT, 'src', 'content', sec);
        if (!fs.existsSync(dir)) continue;
        for (const file of fs.readdirSync(dir)) {
          if (!file.endsWith('.md')) continue;
          const raw = fs.readFileSync(path.join(dir, file), 'utf8');
          const meta = parseFrontmatterMeta(raw);
          items.push({
            section: sec,
            sectionLabel: SECTION_LABELS[sec],
            filename: file,
            title: meta.title || file.replace(/\.md$/, ''),
            date: meta.date || '',
            theme: meta.theme || '',
            excerpt: meta.excerpt || '',
            hidden: Boolean(meta.hidden),
          });
        }
      }
      items.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.filename.localeCompare(b.filename));
      sendJson(res, 200, { ok: true, items });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/items/toggle-hide') {
      const data = await readJsonBody(req);
      const full = resolveItemPath(data.section, data.filename);
      const nextHidden = Boolean(data.hidden);
      const raw = fs.readFileSync(full, 'utf8');
      fs.writeFileSync(full, setFrontmatterHidden(raw, nextHidden), 'utf8');
      sendJson(res, 200, { ok: true, hidden: nextHidden });
      return;
    }

    if (req.method === 'DELETE' && url.pathname === '/api/items') {
      const data = await readJsonBody(req);
      const full = resolveItemPath(data.section, data.filename);
      fs.unlinkSync(full);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/write') {
      const body = await readJsonBody(req);
      const section = body.section;
      if (!SECTIONS.has(section)) {
        sendJson(res, 400, { ok: false, error: '不支持的栏目' });
        return;
      }
      const slug = makeSlug(body.slug);
      const dir = path.join(ROOT, 'src', 'content', section);
      fs.mkdirSync(dir, { recursive: true });
      const filePath = path.join(dir, `${slug}.md`);
      const content = buildMarkdown(section, body);
      fs.writeFileSync(filePath, content, 'utf8');
      sendJson(res, 200, {
        ok: true,
        slug,
        filePath: path.relative(ROOT, filePath),
        previewUrl: `http://localhost:4321/${section}/${slug}/`,
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/import') {
      const payload = await readJsonBody(req);
      const section = payload.section;
      if (!SECTIONS.has(section)) {
        sendJson(res, 400, { ok: false, error: '不支持的栏目' });
        return;
      }
      const items = Array.isArray(payload.items) ? payload.items : [];
      const dir = path.join(ROOT, 'src', 'content', section);
      fs.mkdirSync(dir, { recursive: true });
      let nextOrder = section === 'poems' ? getMaxPoemOrder() + 1 : 0;
      const files = [];

      for (const item of items) {
        const baseName = (item.filename || '').replace(/\.(md|txt)$/i, '');
        const slug = makeSlug(baseName);
        const filePath = path.join(dir, `${slug}.md`);
        let mdContent = '';
        if (item.hasFrontmatter && item.rawContent) {
          mdContent = item.rawContent.replace(/\r\n/g, '\n');
        } else {
          mdContent = buildMarkdown(section, {
            title: item.title || baseName || '无题',
            date: item.date || todayStr(),
            theme: item.theme,
            excerpt: item.excerpt,
            sourceFile: item.filename || '',
            body: item.body || '',
          }, section === 'poems' ? nextOrder++ : undefined);
        }
        fs.writeFileSync(filePath, mdContent, 'utf8');
        files.push(path.relative(ROOT, filePath));
      }

      sendJson(res, 200, { ok: true, count: files.length, files });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/gallery') {
      const data = await readJsonBody(req);
      const match = String(data.dataUrl || '').match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
      if (!match) {
        sendJson(res, 400, { ok: false, error: '请先选择有效的图片文件' });
        return;
      }
      const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
      const base = path.basename(String(data.filename || 'photo'), path.extname(String(data.filename || '')))
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const fileName = `${makeSlug(base || 'photo')}.${ext}`;
      fs.mkdirSync(IMG_DIR, { recursive: true });
      fs.writeFileSync(path.join(IMG_DIR, fileName), Buffer.from(match[2], 'base64'));

      const entry = {
        title: (data.title || '无题影像').trim(),
        location: (data.location || '').trim(),
        date: (data.date || todayStr()).trim(),
        image: `/img/${fileName}`,
        caption: (data.caption || '').trim(),
      };

      const gallery = readGallery();
      gallery.unshift(entry);
      fs.mkdirSync(path.dirname(GALLERY_JSON), { recursive: true });
      fs.writeFileSync(GALLERY_JSON, JSON.stringify(gallery, null, 2) + '\n', 'utf8');
      sendJson(res, 200, { ok: true, entry, gallery });
      return;
    }

    if (req.method === 'DELETE' && url.pathname === '/api/gallery') {
      const data = await readJsonBody(req);
      const target = String(data.image || '');
      const gallery = readGallery().filter((item) => item.image !== target);
      fs.writeFileSync(GALLERY_JSON, JSON.stringify(gallery, null, 2) + '\n', 'utf8');
      sendJson(res, 200, { ok: true, gallery });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/project') {
      const data = await readJsonBody(req);
      const title = (data.title || 'unnamed-project').trim();
      const slug = makeSlug(title);
      const stackArr = Array.isArray(data.stack)
        ? data.stack
        : String(data.stack || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean);
      const body = (data.body || '').replace(/\r\n/g, '\n').trim();
      const excerpt = autoExcerpt(body, data.excerpt);

      const fm = [
        '---',
        `title: ${JSON.stringify(title)}`,
        `date: ${JSON.stringify((data.date || String(new Date().getFullYear())).trim())}`,
        `stack: ${JSON.stringify(stackArr)}`,
        `repo: ${JSON.stringify((data.repo || '').trim())}`,
        `demo: ${JSON.stringify((data.demo || '').trim())}`,
        `status: ${JSON.stringify((data.status || '运行中').trim())}`,
        `excerpt: ${JSON.stringify(excerpt)}`,
        '---',
        '',
      ].join('\n');

      const dir = path.join(ROOT, 'src', 'content', 'projects');
      fs.mkdirSync(dir, { recursive: true });
      const filePath = path.join(dir, `${slug}.md`);
      fs.writeFileSync(filePath, fm + (body || excerpt) + '\n', 'utf8');
      sendJson(res, 200, {
        ok: true,
        filePath: path.relative(ROOT, filePath),
        previewUrl: 'http://localhost:4321/projects/',
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/publish') {
      await execFileAsync('git', ['add', '-A'], { cwd: ROOT });
      const { stdout: statusOut } = await execFileAsync('git', ['status', '--porcelain'], { cwd: ROOT });
      if (!statusOut.trim()) {
        sendJson(res, 200, { ok: true, message: '当前没有新的改动需要推送。', log: '' });
        return;
      }
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const { stdout: commitOut } = await execFileAsync('git', ['commit', '-m', `update blog: ${stamp}`], { cwd: ROOT });
      const { stdout: pushOut, stderr: pushErr } = await execFileAsync('git', ['push', '-u', 'origin', 'main'], { cwd: ROOT });
      sendJson(res, 200, {
        ok: true,
        message: '已成功推送到 GitHub，GitHub Actions 正在自动更新网站！',
        log: [commitOut, pushOut, pushErr].filter(Boolean).join('\n'),
      });
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Not Found' });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err?.message || String(err) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`白杨写作台已启动：http://127.0.0.1:${PORT}/`);
});
