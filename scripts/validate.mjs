import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { catalog, entries, root, renderedFiles, tracking, model, gallery, pricing, detail } from './render.mjs';

const get = (name) => readFileSync(resolve(root, name));
const forbiddenPattern = new RegExp(Buffer.from('cmVkZGl0', 'base64').toString('utf8'), 'i');
const media = new Map();
const sources = new Set();
const sitePaths = new Set();
const relatedRepositories = new Set();
const generated = renderedFiles();
const tags = new Set(['verbatim', 'creator-stated', 'official', 'community-showcase']);
const seenSlugs = new Set();
const outputs = new Set();

for (const e of entries) {
  assert.match(e.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert(!seenSlugs.has(e.slug) && !outputs.has(e.output.sha256), 'Duplicate case: ' + e.slug);
  seenSlugs.add(e.slug);
  outputs.add(e.output.sha256);
  assert.equal(e.model, 'flux-3-1');
  assert(e.title && e.category && e.translations.zh.title && e.translations.ja.title);
  assert(tags.has(e.fidelity) && e.source.author && e.source.url === e.source.modelEvidenceUrl);
  assert(!forbiddenPattern.test(JSON.stringify(e)), 'Forbidden source literal in ' + e.slug);
  const u = new URL(e.source.url);
  if (u.hostname === 'x.com') {
    assert.equal(e.source.author, '@' + u.pathname.split('/')[1]);
    assert.match(u.pathname, /^\/[\w]+\/status\/\d+$/);
  } else {
    assert.equal(u.href, 'https://bfl.ai/blog/flux-3-1');
    assert.equal(e.fidelity, 'official');
  }
  sources.add(e.source.url);
  if (catalog.cases.includes(e)) {
    assert(e.originalPrompt?.trim() && !e.originalPrompt.endsWith('…'));
    assert.equal(e.source.promptEvidenceUrl, e.source.url);
    assert.equal(e.referenceRequirement, e.references.length ? 'included' : 'none');
  } else {
    assert(!('originalPrompt' in e) && e.preview);
  }
  for (const m of [e.output, ...(e.additionalOutputs ?? []), ...e.references]) {
    assert.equal(m.url, 'https://cdn.beatapi.io/prompt-gallery/flux-3-1/' + m.sha256 + '.webp');
    assert(m.alt && m.width > 0 && m.height > 0 && m.sourceUrl.startsWith('https://'));
    media.set(m.url, m.sha256);
  }
}
assert.equal(readdirSync(resolve(root, 'cases')).filter((n) => n.endsWith('.md')).length, entries.length);

function checkWall(content, locale) {
  const galleryUrl = 'https://beatapi.io' + locale + gallery + '?' + tracking;
  assert(content.startsWith(`<p align="center"><a href="${galleryUrl}"><img src="./assets/readme-hero.webp"`));
  const tables = [...content.matchAll(/<table>([\s\S]*?)<\/table>/g)];
  const groups = [...Map.groupBy(entries, (entry) => entry.category).values()];
  assert.equal(tables.length, groups.length);
  for (const [index, group] of groups.entries()) {
    const rows = [...tables[index][1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)];
    assert.equal(rows.length, Math.ceil(group.length / 3));
    for (const [rowIndex, row] of rows.entries()) {
      const cells = [...row[1].matchAll(/<td width="33%" valign="top">([\s\S]*?)<\/td>/g)];
      assert.equal(cells.length, 3);
      for (const [column, [, cell]] of cells.entries()) {
        const entry = group[rowIndex * 3 + column];
        if (!entry) {
          assert.equal(cell, '');
          continue;
        }
        const path = 'cases/' + entry.slug + '.md';
        assert(cell.includes(`<a href="${path}"><img src="${entry.output.url}"`), path);
        assert(cell.includes(`<a href="${path}"><strong>`), path);
        assert(cell.includes(`<a href="${path}">${locale ? '提示词与输入' : 'Prompt &amp; Inputs'}</a>`), path);
        assert(cell.includes(`href="https://beatapi.io${locale}${detail}${entry.slug}?${tracking}"`), path);
        assert(cell.includes(`href="${entry.source.url}"`) && /<sub>[\s\S]+<\/sub>/.test(cell), path);
      }
    }
  }
}

for (const [file, content] of generated) {
  assert.equal(get(file).toString(), content, 'Regenerate ' + file);
  assert(!forbiddenPattern.test(content), 'Forbidden literal in ' + file);
  if (file.startsWith('README')) checkWall(content, file === 'README.md' ? '' : '/zh');
  for (const match of content.matchAll(/\]\(([^)]+)\)|<a href="([^"]+)"/g)) {
    const href = (match[1] ?? match[2]).replaceAll('&amp;', '&');
    if (href.startsWith('#')) {
      assert(content.includes('id="' + href.slice(1) + '"'), file + ' missing anchor ' + href);
      continue;
    }
    if (!href.startsWith('https://')) {
      assert(existsSync(resolve(root, dirname(file), href)), file + ' ' + href);
      continue;
    }
    const url = new URL(href);
    if (url.hostname === 'github.com') {
      assert.match(url.pathname, /^\/BeatAPI\/awesome-[\w-]+$/);
      relatedRepositories.add(url.href);
    }
    if (url.hostname === 'docs.beatapi.io') {
      assert.equal(url.pathname, '/quick-guide', href);
      assert.equal(url.search.slice(1), tracking, href);
    }
    if (url.hostname === 'beatapi.io') {
      assert.equal(url.search.slice(1), tracking, href);
      const path = url.pathname.replace(/^\/zh\//, '/');
      assert(
        path === model ||
          path === gallery ||
          path === pricing ||
          (path.startsWith(detail) && seenSlugs.has(path.slice(detail.length))),
        path,
      );
      sitePaths.add(url.pathname);
    }
  }
}

const hero = get('assets/readme-hero.webp');
assert.equal(hero.subarray(8, 12).toString(), 'WEBP');
assert(!forbiddenPattern.test(get('RIGHTS.md').toString()), 'Forbidden literal in RIGHTS.md');

if (process.env.BEATAPI_WORKTREE) {
  const mirrored = JSON.parse(
    readFileSync(resolve(process.env.BEATAPI_WORKTREE, 'src/lib/flux-3-1-prompt-catalog.json'), 'utf8'),
  );
  assert.deepEqual(mirrored, catalog, 'Website catalog differs');
}

async function request(url) {
  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(45000),
        headers: { 'User-Agent': 'BeatAPI-Prompt-Gallery-Validation/1.0' },
      });
      if (response.ok || (response.status < 500 && response.status !== 429)) return response;
    } catch (error) {
      if (attempt === 2) throw error;
    }
    await new Promise((done) => setTimeout(done, 800 * (attempt + 1)));
  }
  return response;
}

async function batch(items, work, count = 8) {
  const queue = Array.from(items);
  await Promise.all(
    Array.from({ length: count }, async () => {
      while (queue.length) await work(queue.shift());
    }),
  );
}

assert(relatedRepositories.size > 0, 'Missing related galleries');
await batch(relatedRepositories, async (url) => {
  const r = await request(url);
  assert.equal(r.status, 200, url);
  assert.equal(r.url, url, 'Use canonical repository URL');
  await r.body.cancel();
});

await batch(media, async ([url, sha]) => {
  const r = await request(url);
  assert.equal(r.status, 200, url);
  assert.equal(r.headers.get('content-type')?.split(';')[0], 'image/webp');
  const bytes = Buffer.from(await r.arrayBuffer());
  assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha, url);
});

await batch(sources, async (source) => {
  const url = new URL(source);
  if (url.hostname === 'x.com') {
    const r = await request('https://api.fxtwitter.com' + url.pathname);
    assert.equal(r.status, 200, source);
    const { tweet } = await r.json();
    assert.equal(tweet.url.toLowerCase(), source.toLowerCase());
    return;
  }
  const r = await request(source);
  assert.equal(r.status, 200, source);
  const body = await r.text();
  assert(body.includes('Introducing FLUX 3.1 Image'), source);
});

if (process.env.BEATAPI_PREVIEW) {
  await batch(
    sitePaths,
    async (path) => {
      const r = await request(new URL(path, process.env.BEATAPI_PREVIEW));
      assert.equal(r.status, 200, path);
      const html = await r.text();
      assert(html.includes('<h1') && html.includes('FLUX 3.1'), path);
      if (path.includes('/prompts/flux-3-1/')) {
        const slug = path.split('/').at(-1);
        const item = entries.find((e) => e.slug === slug);
        assert(
          html.includes(item.output.url) &&
            html.includes('noindex, follow') &&
            html.includes('/blob/main/cases/' + slug + '.md'),
          path,
        );
      } else if (path === model) {
        assert(html.includes(gallery), path);
      } else if (path === gallery || path === '/zh' + gallery) {
        assert(html.includes('https://github.com/BeatAPI/awesome-flux-3-1-prompts'), path);
      }
    },
    3,
  );
}

console.log(
  `PASS · ${entries.length} cases · ${catalog.cases.length} original prompts · ${media.size} verified WebP files · ${sources.size} sources · ${generated.size} synchronized files · 2 three-column walls · ${relatedRepositories.size} related repositories · ${sitePaths.size} website paths ${process.env.BEATAPI_PREVIEW ? 'HTTP verified on preview' : 'checked against catalog'}`,
);
