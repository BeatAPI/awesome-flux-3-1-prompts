import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const catalog = JSON.parse(readFileSync(resolve(root, 'data/catalog.json'), 'utf8'));
export const entries = [...catalog.cases, ...catalog.showcases];
export const gallery = '/flux-3-1-prompts';
export const model = '/flux-3-1-image-api';
export const detail = '/prompts/flux-3-1/';
export const tracking = 'utm_source=github&utm_medium=readme&utm_campaign=awesome-flux-3-1-prompts';
export function website(path) {
  return `https://beatapi.io${path}?${tracking}`;
}
const label = (entry, cn) => (cn ? entry.translations.zh : entry);
const link = (name, url) => `[${name}](${url})`;
const picture = (media, width) =>
  `<img src="${media.url}" alt="${media.alt.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}" width="${width}">`;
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
function readme(cn) {
  const locale = cn ? '/zh' : '';
  const heading = cn ? 'FLUX 3.1 Image 提示词与编辑案例' : 'Awesome FLUX 3.1 Image Prompts';
  const intro = cn
    ? `看一次局部编辑需要什么输入，改完之后保留了哪些细节。这里收录 ${entries.length} 个有出处的案例，其中 ${catalog.cases.length} 个附完整原始提示词。展开提示词，进入案例可对照参考图、蒙版与结果。`
    : `See what goes into an edit and what survives it. Browse ${entries.length} attributed examples, including ${catalog.cases.length} with complete source prompts. Expand a prompt here or open its case to compare the inputs, masks and results.`;
  const l = [
    `![FLUX 3.1 Image Prompt Atlas](assets/readme-hero.webp)`,
    '',
    '# ' + heading,
    '',
    intro,
    '',
    [
      link('English', 'README.md'),
      link('简体中文', 'README.zh-CN.md'),
      link(cn ? '官网画廊' : 'Web gallery', website(locale + gallery)),
      link(cn ? 'BeatAPI 模型预览' : 'BeatAPI model preview', website(model)),
      link(cn ? 'BFL 发布公告' : 'BFL release', 'https://bfl.ai/blog/flux-3-1'),
    ].join(' · '),
    '',
    cn
      ? 'BFL 于 2026 年 12 月 3 日发布了支持最高 4K 的 FLUX 3.1 Image。BeatAPI 模型页目前为接入预告。'
      : 'BFL released FLUX 3.1 Image on December 3, 2026 with generation and editing up to 4K. The BeatAPI model page currently shows a preview.',
    '',
  ];
  const groups = Map.groupBy(entries, (e) => e.category);
  l.push(
    '## ' + (cn ? '按任务浏览' : 'Browse by task'),
    '',
    ...Array.from(
      groups.values(),
      (group) =>
        `- ${link(label(group[0], cn).category, '#' + group[0].category.toLowerCase().replaceAll(' ', '-'))} · ${group.length}`,
    ),
  );
  for (const group of groups.values()) {
    l.push(
      '',
      `<a id="${group[0].category.toLowerCase().replaceAll(' ', '-')}"></a>`,
      '',
      '## ' + label(group[0], cn).category,
    );
    for (const e of group)
      l.push(
        '',
        '### ' + label(e, cn).title,
        '',
        picture(e.output, 480),
        '',
        [
          source(e),
          '`' + e.fidelity + '`',
          link(cn ? '输入与输出' : 'Inputs and outputs', 'cases/' + e.slug + '.md'),
          link(cn ? '官网案例' : 'Web case', website(locale + detail + e.slug)),
        ].join(' · '),
        '',
        prompt(e, cn),
      );
  }
  l.push(
    '',
    link(cn ? '提交案例' : 'Contribute', 'CONTRIBUTING.md') +
      ' · ' +
      link(cn ? '署名与使用权' : 'Rights and attribution', 'RIGHTS.md'),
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
