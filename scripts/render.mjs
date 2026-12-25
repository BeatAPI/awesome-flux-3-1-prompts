import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const catalog = JSON.parse(readFileSync(resolve(root, 'data/catalog.json'), 'utf8'));
export const entries = [...catalog.cases, ...catalog.showcases];
export const gallery = '/flux-3-1-prompts';
export const model = '/flux-3-1-image-api';
export const pricing = '/pricing';
export const detail = '/prompts/flux-3-1/';
export const tracking = 'utm_source=github&utm_medium=referral&utm_campaign=awesome-flux-3-1-prompts';
export const docsUrl = `https://beatapi.io/docs/quick-guide?${tracking}`;

export function website(path) {
  return `https://beatapi.io${path}?${tracking}`;
}

const label = (entry, cn) => (cn ? entry.translations.zh : entry);
const link = (name, url) => `[${name}](${url})`;
const picture = (media, width) =>
  `<img src="${media.url}" alt="${media.alt.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}" width="${width}" />`;

function prompt(entry, cn) {
  if (!entry.originalPrompt)
    return cn ? '原帖未提供可核验的完整提示词。' : 'The source does not provide a verifiable full prompt.';
  return [
    '<details>',
    `<summary>${cn ? '展开原始提示词' : 'Original prompt'}</summary>`,
    '',
    '```text',
    entry.originalPrompt,
    '```',
    '',
    '</details>',
  ].join('\n');
}

function source(entry) {
  return link(entry.source.author, entry.source.url);
}

function casePage(entry) {
  const lines = [
    `# ${entry.title}`,
    '',
    entry.translations.zh.title,
    '',
    `${entry.category} · ${entry.translations.zh.category} · \`${entry.fidelity}\``,
    '',
    `Source / 来源 · ${source(entry)}`,
    '',
    link('BeatAPI case / 官网案例', website(detail + entry.slug)),
    '',
    picture(entry.output, 800),
    ...(entry.additionalOutputs ?? []).flatMap((m) => ['', picture(m, 800)]),
    '',
    prompt(entry, false),
  ];
  if (entry.settingsNote) lines.push('', entry.settingsNote);
  if (entry.comparison) lines.push('', entry.models.join(' / '));
  if (entry.references?.length)
    lines.push('', '## Reference images / 参考图', '', ...entry.references.map((m) => picture(m, 320)));
  lines.push(
    '',
    link('English index', '../README.md') +
      ' · ' +
      link('中文索引', '../README.zh-CN.md') +
      ' · ' +
      link('Rights', '../RIGHTS.md'),
    '',
  );
  return lines.join('\n');
}

const relatedGalleries = [
  ['awesome-kling-image-4-0-prompts', 'Kling Image 4.0'],
  ['awesome-seedream-5-5-prompts', 'Seedream 5.5'],
  ['awesome-nano-banana-3-prompts', 'Nano Banana 3'],
  ['awesome-gpt-image-2-6-prompts', 'GPT Image 2.6'],
  ['awesome-minimax-h3-prompts', 'MiniMax H3'],
  ['awesome-seedance-2-5-prompts', 'Seedance 2.5'],
  ['awesome-3d-prompts', '3D Prompts'],
  ['awesome-ai-games', 'AI Games'],
];

const html = (value) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function caseCell(entry, cn, locale) {
  const path = 'cases/' + entry.slug + '.md';
  const official = entry.fidelity === 'official';
  const author = official ? 'Black Forest Labs' : entry.source.author;
  const platform = official ? (cn ? '官方' : 'official') : 'X';
  const kind = entry.originalPrompt ? (cn ? '原始提示词' : 'original prompt') : cn ? '作品展示' : 'showcase';
  const tags =
    entry.category === 'Masked editing' ? (cn ? '输入 + 蒙版 → 结果' : 'input + mask → output') : platform + ' · ' + kind;
  return [
    '<td width="33%" valign="top">',
    `<a href="${path}">${picture(entry.output, '100%')}</a><br>`,
    `<a href="${path}"><strong>${html(label(entry, cn).title)}</strong></a><br>`,
    `<a href="${html(entry.source.url)}">${html(author)}</a> · <a href="${path}">${cn ? '提示词与输入' : 'Prompt &amp; Inputs'}</a><br>`,
    `<sub>${tags} · <a href="${website(locale + detail + entry.slug)}">${cn ? '官网画廊' : 'Web Gallery'}</a></sub>`,
    '</td>',
  ].join('\n');
}

function readme(cn) {
  const locale = cn ? '/zh' : '';
  const heading = cn ? 'Awesome FLUX 3.1 Image 提示词与编辑案例' : 'Awesome FLUX 3.1 Image Prompts';
  const intro = cn
    ? `收录 ${entries.length} 个可溯源的 **FLUX 3.1 Image**（BFL 4K 生成与编辑）案例，其中 ${catalog.cases.length} 个附完整原始提示词；点击成图即可对照原图、蒙版与编辑结果，由 [BeatAPI](${website('/zh' + gallery)}) 整理托管。`
    : `Browse ${entries.length} source-attributed **FLUX 3.1 Image** (BFL 4K generation & editing) examples, including ${catalog.cases.length} with complete original prompts — click any image to inspect paired inputs, masks, and outputs, curated by [BeatAPI](${website(gallery)}).`;

  const topCtaBar = [
    `**${link(cn ? '在线提示词画廊' : 'Live Prompt Gallery', website(locale + gallery))}**`,
    `**${link(cn ? '使用 FLUX 3.1 API' : 'Use FLUX 3.1 API', website(locale + model))}**`,
    `**${link(cn ? '价格方案' : 'Pricing', website(pricing))}**`,
    `**${link(cn ? 'API 文档' : 'API Docs', docsUrl)}**`,
    `**${link(cn ? 'English' : '简体中文', cn ? 'README.md' : 'README.zh-CN.md')}**`,
    `**${link(cn ? 'BFL 发布公告' : 'BFL Release', 'https://bfl.ai/blog/flux-3-1')}**`,
  ].join(' · ');

  const groups = Map.groupBy(entries, (e) => e.category);
  const categoryNav = Array.from(
    groups.values(),
    (group) =>
      `${link(`${label(group[0], cn).category} (${group.length})`, '#' + group[0].category.toLowerCase().replaceAll(' ', '-'))}`,
  ).join(' · ');

  const l = [
    `<p align="center"><a href="${website(locale + gallery)}"><img src="./assets/readme-hero.webp" alt="FLUX 3.1 Image Prompt Gallery by BeatAPI" width="100%" /></a></p>`,
    '',
    '# ' + heading,
    '',
    intro,
    '',
    topCtaBar,
    '',
    categoryNav,
  ];

  for (const group of groups.values()) {
    l.push(
      '',
      `<a id="${group[0].category.toLowerCase().replaceAll(' ', '-')}"></a>`,
      '',
      `## ${label(group[0], cn).category} (${group.length})`,
    );
    l.push('', '<table>');
    for (let i = 0; i < group.length; i += 3) {
      const row = group.slice(i, i + 3);
      l.push('<tr>', ...row.map((entry) => caseCell(entry, cn, locale)));
      for (let n = row.length; n < 3; n++) l.push('<td width="33%" valign="top"></td>');
      l.push('</tr>');
    }
    l.push('</table>');
  }

  l.push(
    '',
    '## ' + (cn ? '关于 FLUX 3.1 Image 与投稿' : 'About FLUX 3.1 Image & Contributing'),
    '',
    cn
      ? `Black Forest Labs 于 2026 年 12 月 3 日发布了支持最高 4K 生成与编辑的 FLUX 3.1 Image。查看 [${'FLUX 3.1 Image API'}](${website(locale + model)})、[${'价格方案'}](${website(pricing)}) 与 [${'API 文档'}](${docsUrl})。`
      : `Black Forest Labs released FLUX 3.1 Image on December 3, 2026 with generation and editing up to 4K. Explore the [FLUX 3.1 Image API](${website(locale + model)}), [Pricing](${website(pricing)}), and [API Docs](${docsUrl}).`,
    '',
    link(cn ? '提交案例' : 'Contribute', 'CONTRIBUTING.md') +
      ' · ' +
      link(cn ? '署名与使用权' : 'Rights and attribution', 'RIGHTS.md'),
    '',
    '## ' + (cn ? '更多 BeatAPI 提示词与项目画廊' : 'More BeatAPI Prompt & Coding Galleries'),
    '',
    ...relatedGalleries.map(([repo, title]) => '- ' + link(title, 'https://github.com/BeatAPI/' + repo)),
    '',
  );
  return l.join('\n');
}

export function renderedFiles() {
  return new Map([
    ['README.md', readme(false)],
    ['README.zh-CN.md', readme(true)],
    ...entries.map((e) => ['cases/' + e.slug + '.md', casePage(e)]),
  ]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.env.BEATAPI_WORKTREE;
  if (target && process.argv.includes('--sync-site')) {
    const destination = resolve(target, 'src/lib/flux-3-1-prompt-catalog.json');
    // Require an existing companion collection before updating a supplied checkout.
    readFileSync(destination);
    writeFileSync(destination, readFileSync(resolve(root, 'data/catalog.json')));
  }
  for (const [path, contents] of renderedFiles()) {
    const dest = resolve(root, path);
    if (process.argv.includes('--check')) {
      if (readFileSync(dest, 'utf8') !== contents) throw new Error('Stale file: ' + path);
    } else {
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, contents);
    }
  }
}
