import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { catalog, entries, root, renderedFiles, tracking, model, gallery, detail } from './render.mjs';

const get = (name) => readFileSync(resolve(root, name));
const media = new Map();
const sources = new Set();
const sitePaths = new Set();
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
  const u = new URL(e.source.url);
  if (u.hostname === 'x.com') {
    assert.equal(e.source.author, '@' + u.pathname.split('/')[1]);
    assert.match(u.pathname, /^\/[\w]+\/status\/\d+$/);
  } else if (u.hostname === 'www.reddit.com') {
    assert.match(u.pathname, /^\/r\/[\w]+\/comments\/[a-z0-9]+\//);
    assert.match(e.source.author, /^u\/[\w-]+$/);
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
for (const [file, content] of generated) {
  assert.equal(get(file).toString(), content, 'Regenerate ' + file);
  for (const match of content.matchAll(/\]\(([^)]+)\)/g)) {
    const href = match[1];
    if (href.startsWith('#')) {
      assert(content.includes('id="' + href.slice(1) + '"'));
      continue;
    }
    if (!href.startsWith('https://')) {
      assert(existsSync(resolve(root, dirname(file), href)), file + ' ' + href);
      continue;
    }
    const url = new URL(href);
    if (url.hostname === 'beatapi.io') {
      assert.equal(url.search.slice(1), tracking);
      const path = url.pathname.replace(/^\/zh\//, '/');
      assert(
        path === model ||
          path === gallery ||
          (path.startsWith(detail) && seenSlugs.has(path.slice(detail.length))),
        path,
      );
      sitePaths.add(url.pathname);
    }
  }
}
const hero = get('assets/readme-hero.webp');
assert.equal(hero.subarray(8, 12).toString(), 'WEBP');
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
async function batch(items, work, count = 6) {
  const queue = Array.from(items);
  await Promise.all(
    Array.from({ length: count }, async () => {
      while (queue.length) await work(queue.shift());
    }),
  );
}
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
  let r = await request(source);
  if (url.hostname === 'www.reddit.com' && [403, 429].includes(r.status)) {
    // The public post API may be available when the HTML endpoint rate-limits readers.
    r = await request('https://api.reddit.com' + url.pathname);
  }
  assert.equal(r.status, 200, source);
  const body = await r.text();
  assert(
    url.hostname === 'bfl.ai'
      ? body.includes('Introducing FLUX 3.1 Image')
      : body.includes(url.pathname.split('/')[4]),
    source,
  );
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
      } else assert(html.includes('https://github.com/BeatAPI/awesome-flux-3-1-prompts'), path);
    },
    3,
  );
}
console.log(
  `PASS · ${entries.length} cases · ${catalog.cases.length} original prompts · ${media.size} verified WebP files · ${sources.size} sources · ${generated.size} synchronized files · ${sitePaths.size} website paths ${process.env.BEATAPI_PREVIEW ? 'HTTP verified on preview' : 'checked against catalog'}`,
);
