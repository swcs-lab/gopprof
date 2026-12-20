import { comparisons } from './compare-content';

const pages: Record<string, [string, string]> = {
  '/': [
    'Goroutine Visualizer and Go Execution Trace Viewer',
    'Visualize goroutines, Go execution traces, pprof flame graphs and the G-M-P scheduler in a free, open source Golang lab. A go tool trace alternative that runs in your browser.',
  ],
  '/inside': [
    'Inside the Go Runtime Lab',
    'Tour the interactive Go lab: goroutine timelines, scheduler views, memory and GC charts, CPU profiles, and compiler output.',
  ],
  '/local': [
    'Install the gofunc CLI for Go Traces and pprof',
    'Install gofunc with Homebrew or go install, capture a Go execution trace or pprof profile, attach to a running service, and open it in the terminal or the browser lab.',
  ],
  '/mcp': [
    'Go MCP Server for Execution Traces and pprof',
    'Give your AI assistant Go runtime tools: run a lab or project, attach to a running service, inspect traces and pprof profiles, and diff two runs with gofunc mcp.',
  ],
  '/footer': [
    'Explore gofunc',
    'Find the Go runtime lab, the setup guide, and gofunc project resources.',
  ],
  '/blog': [
    'gofunc Blog: Go Concurrency, Traces and pprof Guides',
    'Guides for learning Go concurrency and debugging real programs with execution traces, pprof flame graphs and the gofunc lab.',
  ],
  '/terms': ['Terms of use', 'Read the terms for using gofunc.'],
  '/data-policy': ['Data policy', 'Learn how gofunc handles code, captures, and local execution.'],
  '/lab': [
    'Go Execution Trace Viewer and go tool trace Alternative',
    'Open a Go execution trace or pprof profile in the browser without uploading it, visualize every goroutine and wait reason, or run a Go concurrency experiment.',
  ],
  '/lab/timeline': [
    'Visualize Goroutines: Go Execution Trace Timeline',
    'Follow goroutine state changes, blocking, and wait reasons in a Go execution trace from runtime/trace.',
  ],
  '/lab/scheduler': [
    'Go Scheduler G-M-P, Visualized',
    'See how the Go scheduler places goroutines on processors and OS threads with the G-M-P model.',
  ],
  '/lab/memory': [
    'Go Heap and GC Visualizer',
    'Inspect Go heap growth, allocations, and garbage collector cycles from a captured workload.',
  ],
  '/lab/profiles': [
    'pprof Flame Graph Viewer for Go',
    'Explore Go CPU and memory pprof profiles with flat and cumulative weights, stack samples, and flamegraphs.',
  ],
  '/lab/compiler': [
    'Go Escape Analysis and Inlining Explorer',
    'Inspect Go escape analysis, inlining decisions, and compiler output for your code.',
  ],
  '/lab/learn': [
    'Learn Go Concurrency with Interactive Labs',
    'Learn Golang concurrency, goroutines, channels, the scheduler, and garbage collection through interactive Go runtime lessons.',
  ],
  '/lab/compare': [
    'Compare Two Go Execution Traces',
    'Compare two Go execution traces side by side and see how elapsed time and wait reasons changed.',
  ],
  '/lab/interview': [
    'Golang Interview Prep: Go Concurrency Interview Questions',
    'Golang interview preparation with practice questions on goroutines, channels, mutexes, the scheduler, and garbage collection, each backed by a runnable lab.',
  ],
  '/lab/repository': [
    'Trace and Profile a Go Repository',
    'Trace, benchmark, and profile a local Go project with the Go toolchain.',
  ],
  '/lab/distributed': [
    'Distributed Go Traces on One Timeline',
    'Inspect Go runtime captures from multiple processes on a shared timeline.',
  ],
  '/lab/challenges': [
    'Go Concurrency Challenges and Gossip Glomers',
    'Practice Golang with concurrency exercises on goroutines, channels, context cancellation, worker pools, and rate limiting.',
  ],
  '/lab/tools': [
    'Go Observability and Runtime Tools in One Lab',
    'Go observability tools in one lab: execution traces, pprof profiles, benchmarks, coverage, escape analysis, and attaching to a running service.',
  ],
  ...Object.fromEntries(
    comparisons.map((c): [string, [string, string]] => [`/vs/${c.id}`, [c.name, c.description]]),
  ),
};

export const pagePaths = Object.keys(pages);

const meta = (name: string, description: string, path: string) => ({
  name,
  title: `${name} | gofunc.xyz`,
  description,
  url: `https://gofunc.xyz${path}`,
});

export function pageMeta(pathname: string) {
  const path = (pathname.endsWith('/') ? pathname.slice(0, -1) : pathname) || '/';
  const [name, description] = pages[path] ?? [
    'Page not found',
    'Explore the Go runtime laboratory.',
  ];
  return meta(name, description, path);
}

export function labMeta(lab: { id: string; title: string; description: string }) {
  return meta(
    `${lab.title} in Go`,
    `${lab.description} Predict the result, run real Go, and inspect the execution trace.`,
    `/labs/${lab.id}`,
  );
}

export function blogMeta(post: { slug: string; title: string; description: string }) {
  return meta(post.title, post.description, `/blog/${post.slug}`);
}

export function blogTagMeta(tag: string, tagPath: string) {
  return meta(
    `${tag} Articles`,
    `Guides and articles about ${tag.toLowerCase()} from the gofunc blog: Go concurrency, execution traces and pprof.`,
    `/blog/tag/${tagPath}`,
  );
}

export function slug(text: string) {
  let out = '';
  for (const char of text.toLowerCase())
    out += (char >= 'a' && char <= 'z') || (char >= '0' && char <= '9') ? char : '-';
  return out.split('-').filter(Boolean).join('-');
}

export interface Challenge {
  id: string;
  title: string;
  path: string;
  url: string;
  track: string;
  category: string;
  why?: string;
  scenario?: string;
  challenges?: string[];
  requirements?: string[];
  constraints?: string[];
  selfCorrection?: string[];
  testCommand?: string;
}

export const challengeSlug = (challenge: { track: string; title: string }) =>
  `${challenge.track === 'Fly.io' ? 'gossip-glomers' : 'go-kata'}-${slug(challenge.title)}`;

export function challengeTestCommand(
  challenge: Pick<Challenge, 'path' | 'testCommand'>,
  trace: boolean,
): string[] {
  if (challenge.testCommand?.trim()) {
    const parts = challenge.testCommand.trim().split(/\s+/);
    return trace ? parts.filter((arg) => arg !== '-race') : parts;
  }
  const target = challenge.path ? `./${challenge.path}` : './...';
  return ['go', 'test', ...(trace ? [] : ['-race']), target];
}

export function challengeMeta(challenge: { track: string; title: string; category: string }) {
  const gossip = challenge.track === 'Fly.io';
  return meta(
    gossip ? `Gossip Glomers ${challenge.title} in Go` : `Go Kata: ${challenge.title}`,
    `${gossip ? 'Fly.io Gossip Glomers' : 'Go Katas'} challenge on ${challenge.category.toLowerCase()}. Solve it locally in Go, then trace and profile your solution with gofunc.`,
    `/challenges/${challengeSlug(challenge)}`,
  );
}

export function applyMeta({ title, description, url }: ReturnType<typeof meta>) {
  document.title = title;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
  for (const [selector, value] of [
    ['meta[name="description"]', description],
    ['meta[property="og:title"]', title],
    ['meta[property="og:description"]', description],
    ['meta[property="og:url"]', url],
    ['meta[name="twitter:title"]', title],
    ['meta[name="twitter:description"]', description],
  ])
    document.querySelector(selector)?.setAttribute('content', value);
}
