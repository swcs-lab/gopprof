import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { marked } from 'marked';
import { defineConfig, type Plugin } from 'vite';
import labs from './internal/labs/catalog.json' with { type: 'json' };
import {
  allTags,
  type BlogPost,
  formatDate,
  parsePost,
  publishedPosts,
  tagSlug,
} from './web/src/blog/parse.ts';
import challengesData from './web/src/challenges.json' with { type: 'json' };
import { type Comparison, comparisons } from './web/src/compare-content.ts';
import {
  blogMeta,
  blogTagMeta,
  type Challenge,
  challengeMeta,
  challengeSlug,
  challengeTestCommand,
  labMeta,
  pageMeta,
  pagePaths,
} from './web/src/route-meta.ts';
import { comparison, pageCopy } from './web/src/seo-content.ts';

const challenges: Challenge[] = challengesData;

type Meta = ReturnType<typeof pageMeta>;
type Page = {
  path: string;
  meta: Meta;
  body: string;
  schema: object[];
  lastmod?: string;
  text: string;
  image?: { url: string; alt: string };
};

const shareImage = {
  url: 'https://gofunc.xyz/landing/share.png',
  alt: 'The blue gopher perched on the gofunc.xyz footer wordmark. Stay curious. See what runs underneath.',
};

// Each post ships a 1200x630 og.jpg next to its cover for link previews.
function ogImage(post: BlogPost) {
  const path = `${post.image.slice(0, post.image.lastIndexOf('/'))}/og.jpg`;
  if (!existsSync(`web/public${path}`))
    throw new Error(`Blog post ${post.slug} needs a 1200x630 social image at web/public${path}`);
  return { url: `https://gofunc.xyz${path}`, alt: post.imageAlt };
}

const site = 'https://gofunc.xyz';
// The footer section page and the 404 page stay reachable but out of search results.
const noindexPaths = new Set(['/footer', '/404']);
const indexedPaths = pagePaths.filter((path) => !noindexPaths.has(path));
const escapeHTML = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const list = (items: string[]) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
const link = (path: string, name: string) => `<a href="${path}">${escapeHTML(name)}</a>`;

function lastModified(...files: string[]) {
  try {
    return (
      execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], {
        encoding: 'utf8',
      }).trim() || undefined
    );
  } catch {
    return undefined;
  }
}

function imageSize(file: string) {
  const png = readFileSync(`web/public/screens/${file}`);
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

function nameOf(path: string) {
  if (path.startsWith('/labs/')) {
    const lab = labs.find((item) => `/labs/${item.id}` === path);
    if (lab) return labMeta(lab).name;
  }
  if (path.startsWith('/challenges/')) {
    const challenge = challenges.find((item) => `/challenges/${challengeSlug(item)}` === path);
    if (challenge) return challengeMeta(challenge).name;
  }
  return pageMeta(path).name;
}

function breadcrumbs(path: string, meta: Meta) {
  const trail: [string, string][] = [[`${site}/`, 'gofunc.xyz']];
  if (path.startsWith('/lab/') || path.startsWith('/labs/'))
    trail.push([`${site}/lab`, pageMeta('/lab').name]);
  if (path.startsWith('/labs/')) trail.push([`${site}/lab/learn`, pageMeta('/lab/learn').name]);
  if (path.startsWith('/challenges/'))
    trail.push([`${site}/lab/challenges`, pageMeta('/lab/challenges').name]);
  if (path.startsWith('/blog/')) trail.push([`${site}/blog`, 'Blog']);
  trail.push([meta.url, meta.name]);
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([item, name], index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item,
    })),
  };
}

const about =
  '<p>gofunc.xyz is a free, open source Go runtime lab under the MIT license, built by Atharva Mhaske. Source code: <a href="https://github.com/atharvamhaske/gofunc">github.com/atharvamhaske/gofunc</a>.</p>';
const siteNav = `<nav aria-label="Site">${list(['/', '/lab', '/lab/learn', '/lab/challenges', '/local'].map((path) => link(path, nameOf(path))))}</nav>`;

function toolPage(path: string): Page {
  const meta = pageMeta(path);
  const copy = pageCopy[path] ?? { body: [], faq: [], related: [] };
  const parts = [`<h1>${escapeHTML(meta.name)}</h1>`, `<p>${escapeHTML(meta.description)}</p>`];
  parts.push(...copy.body.map((paragraph) => `<p>${escapeHTML(paragraph)}</p>`));
  if (copy.image) {
    const [file, alt] = copy.image;
    const { width, height } = imageSize(file);
    parts.push(
      `<img src="/screens/${file}" alt="${escapeHTML(alt)}" width="${width}" height="${height}" loading="lazy">`,
    );
  }
  if (copy.faq.length) {
    parts.push('<h2>Questions</h2>');
    for (const [question, answer] of copy.faq)
      parts.push(`<h3>${escapeHTML(question)}</h3><p>${escapeHTML(answer)}</p>`);
  }
  if (path === '/lab/learn' || path === '/lab/interview') {
    parts.push(`<h2>${labs.length} Go concurrency labs</h2>`);
    for (const category of [...new Set(labs.map((lab) => lab.category))]) {
      const items = labs.filter((lab) => lab.category === category);
      parts.push(
        `<h3>${escapeHTML(category)}</h3>`,
        list(
          items.map((lab) => `${link(`/labs/${lab.id}`, lab.title)}: ${escapeHTML(lab.question)}`),
        ),
      );
    }
  }
  if (path === '/lab/challenges') {
    for (const track of [...new Set(challenges.map((challenge) => challenge.track))]) {
      parts.push(`<h2>${track === 'Fly.io' ? 'Fly.io Gossip Glomers' : 'Go Katas'}</h2>`);
      const items = challenges.filter((challenge) => challenge.track === track);
      parts.push(
        list(
          items.map(
            (challenge) =>
              `${link(`/challenges/${challengeSlug(challenge)}`, challengeMeta(challenge).name)} (${escapeHTML(challenge.category)})`,
          ),
        ),
      );
    }
  }
  if (copy.related.length)
    parts.push(
      '<h2>Related</h2>',
      list(copy.related.map((related) => link(related, nameOf(related)))),
    );
  const schema: object[] = path.startsWith('/lab') ? [breadcrumbs(path, meta)] : [];
  const text = [
    meta.description,
    ...copy.body,
    ...copy.faq.map(([q, a]) => `Q: ${q}\nA: ${a}`),
  ].join('\n\n');
  return {
    path,
    meta,
    body: parts.join(''),
    schema,
    lastmod: lastModified('web/src/seo-content.ts', 'web/src/route-meta.ts'),
    text,
  };
}

function labPage(lab: (typeof labs)[number]): Page {
  const meta = labMeta(lab);
  const related = labs.filter((item) => item.category === lab.category && item.id !== lab.id);
  const parts = [
    `<h1>${escapeHTML(meta.name)}</h1>`,
    `<p>${escapeHTML(lab.description)}</p>`,
    `<h2>Predict first</h2><p>${escapeHTML(lab.question)}</p>`,
    `<h2>The program</h2><pre><code>${escapeHTML(lab.variants.minimal)}</code></pre>`,
    `<h2>What happens</h2><p>${escapeHTML(lab.answer)}</p><p>Flow: ${escapeHTML(lab.diagram)}</p>`,
    `<h2>Realistic and broken variants</h2><p>${escapeHTML(lab.productionNote)}</p><p>The broken variant removes a guarantee the minimal one relies on, so you can watch the failure in a trace.</p>`,
    `<h2>Experiments</h2>${list(lab.experiments.map(escapeHTML))}`,
    `<h2>Exercise</h2><p>${escapeHTML(lab.exercise)}</p>`,
    `<h2>Run it</h2><p>Open this page with JavaScript to run the lab in the browser workspace, or run gofunc lab ${escapeHTML(lab.id)} -mode trace with the gofunc CLI and open the report.</p>`,
    `<h2>References</h2>${list(lab.references.map((url) => `<a href="${escapeHTML(url)}">${escapeHTML(url)}</a>`))}`,
  ];
  if (related.length)
    parts.push(
      `<h2>More ${escapeHTML(lab.category)} labs</h2>`,
      list(related.map((item) => link(`/labs/${item.id}`, item.title))),
    );
  parts.push(`<p>${link('/lab/learn', 'All Go concurrency labs')}</p>`);
  const schema = [
    breadcrumbs(`/labs/${lab.id}`, meta),
    {
      '@type': 'LearningResource',
      name: meta.name,
      description: meta.description,
      url: meta.url,
      learningResourceType: 'Interactive lab',
      teaches: lab.title,
      educationalLevel: lab.category,
      inLanguage: 'en',
      isAccessibleForFree: true,
      author: { '@id': `${site}/#author` },
    },
  ];
  const text = `Question: ${lab.question}\nAnswer: ${lab.answer}\n${lab.description}`;
  return {
    path: `/labs/${lab.id}`,
    meta,
    body: parts.join(''),
    schema,
    lastmod: lastModified('internal/labs/catalog.json'),
    text,
  };
}

function challengePage(challenge: Challenge): Page {
  const meta = challengeMeta(challenge);
  const gossip = challenge.track === 'Fly.io';
  const inlineKata = !gossip && !challenge.url;
  const raceCmd = challengeTestCommand(challenge, false).join(' ');
  const traceCmd = challengeTestCommand(challenge, true).join(' ');
  const steps = gossip
    ? [
        'Follow the Fly.io setup guide to install Maelstrom and its dependencies.',
        'Implement this stage in Go. Keep protocol messages on stdout and diagnostics on stderr.',
        "Build your node and run the evaluation command from the challenge's specification, then read Maelstrom's results.",
        'Capture a Go execution trace or pprof profile from each instrumented node, import them into gofunc, and use the Distributed view to follow request IDs.',
      ]
    : inlineKata
      ? [
          'Create or open a local Go module (go mod init example.com/kata) and implement the requirements.',
          `Run the tests with the race detector: ${raceCmd}.`,
          `Capture a trace of the tests with gofunc trace -- ${traceCmd} and inspect goroutines, waits and leaks in the lab.`,
        ]
      : [
          `Clone the exercises: git clone https://github.com/MedUnes/go-kata.git, then open ${challenge.path}.`,
          'Read its README for the requirements and write your solution.',
          `Run the tests with the race detector: go test -race ./${challenge.path}.`,
          `Capture a trace of the tests with gofunc trace -dir go-kata -- go test ./${challenge.path} and inspect goroutines, waits and leaks in the lab.`,
        ];
  const related = challenges.filter(
    (item) => item.category === challenge.category && item.id !== challenge.id,
  );
  const parts = [`<h1>${escapeHTML(meta.name)}</h1>`, `<p>${escapeHTML(meta.description)}</p>`];
  if (challenge.url) {
    parts.push(
      `<p>Read the full challenge statement at <a href="${escapeHTML(challenge.url)}">${escapeHTML(challenge.url)}</a>.</p>`,
    );
  }
  if (challenge.why) {
    parts.push(`<h2>The Why</h2><p>${escapeHTML(challenge.why)}</p>`);
  }
  if (challenge.scenario) {
    parts.push(`<h2>The Scenario</h2><p>${escapeHTML(challenge.scenario)}</p>`);
  }
  if (challenge.challenges?.length) {
    parts.push(`<h2>Challenges</h2>${list(challenge.challenges.map(escapeHTML))}`);
  }
  if (challenge.requirements?.length) {
    parts.push(`<h2>Requirements</h2>${list(challenge.requirements.map(escapeHTML))}`);
  }
  if (challenge.constraints?.length) {
    parts.push(`<h2>Constraints</h2>${list(challenge.constraints.map(escapeHTML))}`);
  }
  if (challenge.selfCorrection?.length) {
    parts.push(`<h2>Self-Correction</h2>${list(challenge.selfCorrection.map(escapeHTML))}`);
  }
  parts.push(
    `<h2>Practise it with gofunc</h2><ol>${steps.map((step) => `<li>${escapeHTML(step)}</li>`).join('')}</ol>`,
  );
  if (related.length)
    parts.push(
      `<h2>More ${escapeHTML(challenge.category)} challenges</h2>`,
      list(
        related.map((item) => link(`/challenges/${challengeSlug(item)}`, challengeMeta(item).name)),
      ),
    );
  parts.push(`<p>${link('/lab/challenges', 'All Go challenges')}</p>`);
  const path = `/challenges/${challengeSlug(challenge)}`;
  return {
    path,
    meta,
    body: parts.join(''),
    schema: [breadcrumbs(path, meta)],
    lastmod: lastModified('web/src/challenges.json'),
    text: challenge.scenario ?? meta.description,
  };
}

function comparePage(comparison: Comparison): Page {
  const path = `/vs/${comparison.id}`;
  const meta = pageMeta(path);
  const cell = (value: boolean | string) =>
    value === true ? 'Yes' : value === false ? 'No' : escapeHTML(value);
  const others = comparisons.filter((item) => item.id !== comparison.id);
  const parts = [
    `<h1>${escapeHTML(meta.name)}</h1>`,
    `<p>${escapeHTML(comparison.lede)}</p>`,
    ...comparison.highlights.map(
      ([title, copy]) => `<h2>${escapeHTML(title)}</h2><p>${escapeHTML(copy)}</p>`,
    ),
    `<table><thead><tr><th>Feature</th><th>gofunc</th><th>${escapeHTML(comparison.rival)}</th></tr></thead>${comparison.groups.map(([group, rows]) => `<tbody><tr><th colspan="3">${escapeHTML(group)}</th></tr>${rows.map(([feature, ours, theirs]) => `<tr><td>${escapeHTML(feature)}</td><td>${cell(ours)}</td><td>${cell(theirs)}</td></tr>`).join('')}</tbody>`).join('')}</table>`,
    `<h2>Choose gofunc when</h2>${list(comparison.chooseGofunc.map(escapeHTML))}`,
    `<h2>Choose ${escapeHTML(comparison.rival)} when</h2>${list(comparison.chooseRival.map(escapeHTML))}`,
    '<h2>Questions</h2>',
    ...comparison.faq.map(([q, a]) => `<h3>${escapeHTML(q)}</h3><p>${escapeHTML(a)}</p>`),
    `<h2>More comparisons</h2>${list(others.map((item) => link(`/vs/${item.id}`, item.name)))}`,
    `<p>${link('/lab', 'Open the Go trace viewer')}</p>`,
  ];
  const text = [
    comparison.lede,
    ...comparison.highlights.map(([title, copy]) => `${title}: ${copy}`),
    ...comparison.groups
      .flatMap(([, rows]) => rows)
      .map(
        ([feature, ours, theirs]) =>
          `- ${feature}: gofunc ${cell(ours)}; ${comparison.rival} ${cell(theirs)}`,
      ),
    `Choose gofunc when: ${comparison.chooseGofunc.join(' ')}`,
    `Choose ${comparison.rival} when: ${comparison.chooseRival.join(' ')}`,
    ...comparison.faq.map(([q, a]) => `Q: ${q}\nA: ${a}`),
  ].join('\n');
  const lastmod = lastModified('web/src/compare-content.ts');
  const schema = [
    breadcrumbs(path, meta),
    {
      '@type': 'TechArticle',
      headline: meta.name,
      description: meta.description,
      url: meta.url,
      inLanguage: 'en',
      dateModified: lastmod,
      author: { '@id': `${site}/#author` },
    },
  ];
  return { path, meta, body: parts.join(''), schema, lastmod, text };
}

const posts = publishedPosts(
  readdirSync('web/src/blog/posts')
    .filter((file) => file.endsWith('.md'))
    .map((file) =>
      parsePost(file.slice(0, -3), readFileSync(`web/src/blog/posts/${file}`, 'utf8')),
    ),
);

function postCard(post: BlogPost) {
  return `<li>${link(`/blog/${post.slug}`, post.title)}: ${escapeHTML(post.description)} (${formatDate(post.date)})</li>`;
}

function blogIndexPage(tag?: string): Page {
  const meta = tag ? blogTagMeta(tag, tagSlug(tag)) : pageMeta('/blog');
  const path = tag ? `/blog/tag/${tagSlug(tag)}` : '/blog';
  const shown = tag ? posts.filter((post) => post.tags.includes(tag)) : posts;
  const body = [
    `<h1>${escapeHTML(meta.name)}</h1>`,
    `<p>${escapeHTML(meta.description)}</p>`,
    `<ul>${shown.map(postCard).join('')}</ul>`,
    `<h2>Topics</h2>${list(allTags(posts).map((item) => link(`/blog/tag/${tagSlug(item)}`, item)))}`,
  ].join('');
  const schema: object[] = [
    breadcrumbs(path, meta),
    {
      '@type': tag ? 'CollectionPage' : 'Blog',
      name: meta.name,
      description: meta.description,
      url: meta.url,
      blogPost: shown.map((post) => ({
        '@type': 'BlogPosting',
        headline: post.title,
        url: `${site}/blog/${post.slug}`,
      })),
    },
  ];
  return {
    path,
    meta,
    body,
    schema,
    lastmod: shown
      .map((post) => post.updated ?? post.date)
      .sort()
      .at(-1),
    text: meta.description,
  };
}

function blogPostPage(post: BlogPost): Page {
  const meta = blogMeta(post);
  const path = `/blog/${post.slug}`;
  const body = [
    `<h1>${escapeHTML(post.title)}</h1>`,
    `<p>${escapeHTML(post.description)}</p>`,
    `<p>${formatDate(post.date)}. Topics: ${post.tags.map((tag) => link(`/blog/tag/${tagSlug(tag)}`, tag)).join(', ')}</p>`,
    marked.parse(post.body) as string,
    `<p>${link('/blog', 'All blog posts')}</p>`,
  ].join('');
  const schema = [
    breadcrumbs(path, meta),
    {
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      url: meta.url,
      mainEntityOfPage: meta.url,
      image: `${site}${post.image}`,
      datePublished: post.date,
      dateModified: post.updated ?? post.date,
      keywords: post.tags.join(', '),
      inLanguage: 'en',
      author: { '@id': `${site}/#author` },
      publisher: { '@id': `${site}/#author` },
    },
  ];
  return {
    path,
    meta,
    body,
    schema,
    lastmod: post.updated ?? post.date,
    text: `${post.description}\n\n${post.body}`,
    image: ogImage(post),
  };
}

function allPages() {
  return [
    blogIndexPage(),
    ...allTags(posts).map((tag) => blogIndexPage(tag)),
    ...posts.map(blogPostPage),
    ...pagePaths
      .filter((path) => path !== '/blog')
      .map((path) => {
        const comparison = comparisons.find((item) => path === `/vs/${item.id}`);
        return comparison ? comparePage(comparison) : toolPage(path);
      }),
    ...labs.map(labPage),
    ...challenges.map(challengePage),
  ];
}

const markdownPath = (path: string) => (path === '/' ? '/index.md' : `${path}.md`);
const hasMarkdown = (page: Page) => Boolean(page.text) && !noindexPaths.has(page.path);
const pageMarkdown = (page: Page) =>
  `# ${page.meta.name}\n\nSource: ${page.meta.url}\n\n${page.text.trim().replaceAll('](/', `](${site}/`)}\n`;

function llmsIndex() {
  const blog = posts.map(
    (post) => `- [${post.title}](${site}/blog/${post.slug}): ${post.description}`,
  );
  return readFileSync('web/llms.txt', 'utf8').replace(
    '\n## Docs',
    `\n## Blog\n\n${blog.join('\n')}\n\nEvery page also has a Markdown version at the same URL plus \`.md\`, for example ${site}/blog/${posts[0]?.slug ?? ''}.md.\n\n## Docs`,
  );
}

function pageHTML(template: string, page: Page) {
  const { title, description, url } = page.meta;
  const schema = page.schema.length
    ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': page.schema }).replaceAll('<', '\\u003c')}</script>`
    : '';
  // Readers without JavaScript see the page copy; with JavaScript it stays hidden until React replaces it.
  const guard =
    "<script>document.documentElement.classList.add('js')</script><style>.js #root>main{display:none}</style>";
  const head = noindexPaths.has(page.path)
    ? template.replace(
        '<link rel="canonical" href="__PAGE_URL__">',
        '<meta name="robots" content="noindex, follow">',
      )
    : template;
  return head
    .replaceAll('__PAGE_TITLE__', escapeHTML(title))
    .replaceAll('__PAGE_DESCRIPTION__', escapeHTML(description))
    .replaceAll('__PAGE_URL__', escapeHTML(url))
    .replaceAll('__PAGE_IMAGE__', escapeHTML((page.image ?? shareImage).url))
    .replaceAll('__PAGE_IMAGE_ALT__', escapeHTML((page.image ?? shareImage).alt))
    .replace(
      '</head>',
      `${hasMarkdown(page) ? `<link rel="alternate" type="text/markdown" href="${markdownPath(page.path)}" title="${escapeHTML(page.meta.name)} as Markdown">` : ''}${schema}${guard}</head>`,
    )
    .replace(
      '<div id="root"></div>',
      `<div id="root"><main>${page.body}${about}${siteNav}</main></div>`,
    );
}

function llmsFull(pages: Page[]) {
  const section = (page: Page) => `### ${page.meta.name}\nURL: ${page.meta.url}\n\n${page.text}`;
  const tools = pages.filter(
    (page) => indexedPaths.includes(page.path) && !page.path.startsWith('/vs/') && page.text,
  );
  const comparePages = pages.filter((page) => page.path.startsWith('/vs/'));
  const labPages = pages.filter((page) => page.path.startsWith('/labs/'));
  const challengePages = pages.filter((page) => page.path.startsWith('/challenges/'));
  const blogPages = pages.filter((page) =>
    posts.some((post) => page.path === `/blog/${post.slug}`),
  );
  return `# gofunc.xyz

> gofunc.xyz is a free, open source (MIT) Go runtime lab: a browser trace viewer, goroutine timeline, G-M-P scheduler view, heap and GC charts, pprof flame graphs, 46 predict-first Go concurrency labs, and a CLI with a terminal UI, an MCP server and attach for running services.

## Pages

${tools.map(section).join('\n\n')}

## Comparison and limits

${comparison.join('\n\n')}

${comparePages.map(section).join('\n\n')}

## Labs

${labPages.map(section).join('\n\n')}

## Blog

${blogPages.map(section).join('\n\n')}

## Challenges

${challengePages.map((page) => `- ${page.meta.name}: ${page.meta.url}`).join('\n')}
`;
}

function routePages(): Plugin {
  return {
    name: 'gofunc-route-pages',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url ?? '/', 'http://localhost').pathname;
        if (path === '/llms.txt') {
          response.setHeader('Content-Type', 'text/plain; charset=utf-8');
          response.end(llmsIndex());
          return;
        }
        if (!path.endsWith('.md')) return next();
        const page = allPages().find((item) => markdownPath(item.path) === path);
        if (!page || !hasMarkdown(page)) return next();
        response.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        response.end(pageMarkdown(page));
      });
    },
    configurePreviewServer(server) {
      const paths = new Set(allPages().map((page) => page.path));
      server.middlewares.use((request, _, next) => {
        const url = new URL(request.url ?? '/', 'http://localhost');
        const path = url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : url.pathname;
        if (path && paths.has(path)) request.url = `${path}/index.html${url.search}`;
        next();
      });
    },
    transformIndexHtml(html, context) {
      if (!context.server) return html;
      const path = (context.originalUrl ?? '/').split('?')[0];
      return pageHTML(html, allPages().find((page) => page.path === path) ?? toolPage(path));
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset' || typeof index.source !== 'string')
          throw new Error('Missing HTML entry');
        const template = index.source;
        const pages = allPages();
        for (const page of pages) {
          const source = pageHTML(template, page);
          if (page.path === '/') index.source = source;
          else
            this.emitFile({ type: 'asset', fileName: `${page.path.slice(1)}/index.html`, source });
        }
        this.emitFile({
          type: 'asset',
          fileName: '404.html',
          source: pageHTML(template, toolPage('/404')),
        });
        const urls = pages
          .filter((page) => !noindexPaths.has(page.path))
          .map(
            (page) =>
              `  <url><loc>${page.meta.url}</loc>${page.lastmod ? `<lastmod>${page.lastmod}</lastmod>` : ''}</url>`,
          );
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
        });
        this.emitFile({ type: 'asset', fileName: 'llms-full.txt', source: llmsFull(pages) });
        this.emitFile({ type: 'asset', fileName: 'llms.txt', source: llmsIndex() });
        for (const page of pages.filter(hasMarkdown))
          this.emitFile({
            type: 'asset',
            fileName: markdownPath(page.path).slice(1),
            source: pageMarkdown(page),
          });
      },
    },
  };
}

export default defineConfig({
  root: 'web',
  plugins: [react(), tailwindcss(), routePages()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: { proxy: { '/api': 'http://127.0.0.1:7070' } },
});
