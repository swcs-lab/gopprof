import { ArrowLeft, ArrowRight, CalendarDays, ChevronRight, Clock, UserRound } from 'lucide-react';
import { marked, type Token } from 'marked';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import {
  allTags,
  type BlogPost,
  formatDate,
  readingMinutes,
  relatedPosts,
  tagSlug,
} from './blog/parse';
import { posts } from './blog/posts';
import { LandingHeader, LandingPrompt } from './landing';
import { cn } from './lib/utils';
import { applyMeta, blogMeta, blogTagMeta, pageMeta } from './route-meta';
import { CodeBlock } from './ui/code-block';
import { HookSidebar } from './ui/hook-sidebar';
import { LandingFooter } from './ui/landing-footer';

const author = 'Atharva Mhaske';
const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
const tagPill =
  'inline-flex items-center rounded-full bg-blue-50 px-2.5 py-1 text-[12px] leading-none font-medium text-blue-700 no-underline ring-1 ring-blue-600/10 ring-inset transition-colors hover:bg-blue-100 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20 dark:hover:bg-blue-500/20';
const filterPill =
  'inline-flex items-center rounded-full px-3.5 py-1.5 text-[13px] font-medium text-neutral-600 no-underline ring-1 ring-neutral-200 ring-inset transition-colors hover:text-neutral-900 hover:ring-neutral-300 dark:text-neutral-400 dark:ring-neutral-800 dark:hover:text-neutral-100 dark:hover:ring-neutral-700';
const activeFilterPill =
  'bg-neutral-900 text-white ring-neutral-900 hover:text-white dark:bg-neutral-100 dark:text-neutral-900 dark:ring-neutral-100 dark:hover:text-neutral-900';

function Shell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="landing-page">
      <div className="landing-frame">
        <LandingHeader />
        <main className={cn('mx-auto w-full max-w-[880px] px-5 py-10 sm:px-8 sm:py-16', className)}>
          {children}
        </main>
        <LandingFooter />
        <LandingPrompt />
      </div>
    </div>
  );
}

// Card layout adapted from BlogCard in ramxcodes/sleek-portfolio (MIT).
function BlogCard({ post }: { post: BlogPost }) {
  return (
    <Link
      to={`/blog/${post.slug}`}
      className="group flex h-full flex-col border border-neutral-200 bg-white no-underline dark:border-neutral-800 dark:bg-neutral-950"
    >
      <div className="aspect-[16/10] overflow-hidden border-b border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
        <img
          src={post.image}
          alt={post.imageAlt}
          loading="lazy"
          className="size-full object-cover object-left-top"
        />
      </div>
      <div className="flex flex-1 flex-col p-6">
        {post.tags[0] && (
          <span className="mb-3 font-mono text-[11px] tracking-[0.12em] text-blue-600 uppercase dark:text-blue-400">
            {post.tags[0]}
          </span>
        )}
        <h3 className="m-0 text-[19px] leading-[1.25] font-normal tracking-tight text-neutral-900 transition-colors duration-150 group-hover:text-blue-600 dark:text-neutral-100 dark:group-hover:text-blue-400">
          {post.title}
        </h3>
        <div className="mt-auto flex items-center justify-between pt-8 text-[14px] text-neutral-500 dark:text-neutral-400">
          <span className="flex flex-col gap-1">
            <span>By {author}</span>
            <time
              dateTime={post.date}
              className="font-mono text-[11px] tracking-[0.08em] text-neutral-400 uppercase dark:text-neutral-500"
            >
              {shortDate(post.date)}
            </time>
          </span>
          <ChevronRight
            size={16}
            aria-hidden="true"
            className="transition-colors duration-150 group-hover:text-blue-600 dark:group-hover:text-blue-400"
          />
        </div>
      </div>
    </Link>
  );
}

function FeaturedPost({ post }: { post: BlogPost }) {
  return (
    <Link
      to={`/blog/${post.slug}`}
      className="group mb-14 grid border border-neutral-900 bg-neutral-950 no-underline md:grid-cols-[1fr_1.05fr] dark:border-neutral-800"
    >
      <div className="order-2 flex flex-col p-7 sm:p-10 md:order-1 md:min-h-[380px]">
        <time
          dateTime={post.date}
          className="font-mono text-[13px] tracking-[0.08em] text-neutral-400"
        >
          {shortDate(post.date)}
        </time>
        <h2 className="mt-5 mb-0 max-w-[18ch] text-[clamp(28px,3.2vw,40px)] leading-[1.12] font-light tracking-tight text-white transition-colors duration-150 group-hover:text-blue-400">
          {post.title}
        </h2>
        <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-12 text-[14px] text-neutral-300">
          <span>By {author}</span>
          {post.tags[0] && (
            <span className="bg-blue-500 px-2 py-1 font-mono text-[11px] leading-none tracking-[0.12em] text-white uppercase">
              {post.tags[0]}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            Read article
            <ChevronRight
              size={15}
              aria-hidden="true"
              className="transition-colors duration-150 group-hover:text-blue-400"
            />
          </span>
        </div>
      </div>
      <div className="order-1 flex items-center border-neutral-800 md:order-2 md:border-l">
        <img
          src={post.image}
          alt={post.imageAlt}
          className="aspect-video w-full bg-white object-cover object-left-top"
        />
      </div>
    </Link>
  );
}

export function BlogIndex() {
  const { tag: tagParam } = useParams();
  const tags = allTags(posts);
  const tag = tagParam ? tags.find((item) => tagSlug(item) === tagParam) : undefined;
  const shown = tag ? posts.filter((post) => post.tags.includes(tag)) : posts;
  const featured = tag ? undefined : shown[0];
  const rest = shown.filter((post) => post !== featured);
  useEffect(() => {
    applyMeta(tag ? blogTagMeta(tag, tagSlug(tag)) : pageMeta('/blog'));
  }, [tag]);
  if (tagParam && !tag) return <Navigate to="/blog" replace />;
  return (
    <Shell className="max-w-[1120px]">
      <h1 className="m-0 text-[clamp(36px,5.5vw,60px)] leading-[1.05] font-normal tracking-tight text-neutral-900 dark:text-neutral-100">
        {tag ?? 'Notes from the runtime'}
      </h1>
      <p className="mt-4 mb-8 max-w-[60ch] text-[16px] leading-[1.7] text-neutral-600 dark:text-neutral-400">
        {tag
          ? `Articles tagged ${tag}.`
          : 'What your goroutines do when nobody is watching. Traced, explained and fixed.'}
      </p>
      <nav aria-label="Blog tags" className="mb-10 flex flex-wrap gap-2">
        <Link to="/blog" className={cn(filterPill, !tag && activeFilterPill)}>
          All
        </Link>
        {tags.map((item) => (
          <Link
            key={item}
            to={`/blog/tag/${tagSlug(item)}`}
            aria-current={item === tag ? 'page' : undefined}
            className={cn(filterPill, item === tag && activeFilterPill)}
          >
            {item}
          </Link>
        ))}
      </nav>
      {featured && <FeaturedPost post={featured} />}
      {rest.length > 0 && (
        <section aria-label="More articles" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {rest.map((post) => (
            <BlogCard key={post.slug} post={post} />
          ))}
        </section>
      )}
    </Shell>
  );
}

type Reading = { headings: string[]; index: number; progress: number; inView: boolean };

function useReading(content: RefObject<HTMLDivElement | null>): Reading {
  const [reading, setReading] = useState<Reading>({
    headings: [],
    index: -1,
    progress: 0,
    inView: false,
  });

  useEffect(() => {
    const update = () => {
      const node = content.current;
      if (!node) return;
      const box = node.getBoundingClientRect();
      const nodes = [...node.querySelectorAll('h2')];
      let index = -1;
      nodes.forEach((h, i) => {
        if (h.getBoundingClientRect().top < 120) index = i;
      });
      setReading({
        headings: nodes.map((h) => h.textContent ?? ''),
        index,
        progress: Math.min(1, Math.max(0, -box.top / (box.height - window.innerHeight))),
        inView: box.top <= window.innerHeight / 2 && box.bottom >= window.innerHeight / 2,
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [content]);

  return reading;
}

function ReadingProgress({ headings, index, progress, inView }: Reading) {
  const reduceMotion = useReducedMotion();
  const heading = headings[index] ?? 'Introduction';
  const circumference = 2 * Math.PI * 9;
  return (
    <AnimatePresence>
      {inView && (
        <motion.div
          aria-hidden="true"
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed bottom-5 left-1/2 z-40 flex xl:hidden w-[min(360px,calc(100vw-40px))] -translate-x-1/2 items-center gap-3 rounded-full border border-neutral-200 bg-white/90 py-2.5 pr-2.5 pl-5 text-[14px] font-medium text-neutral-900 shadow-[0_8px_30px_rgba(0,0,0,0.08)] backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/90 dark:text-neutral-100 dark:shadow-none"
        >
          <span className="size-2 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400" />
          <motion.span
            key={heading}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="min-w-0 flex-1 truncate"
          >
            {heading}
          </motion.span>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7 shrink-0 -rotate-90">
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              strokeWidth="2.5"
              className="stroke-neutral-200 dark:stroke-neutral-700"
            />
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              className="stroke-blue-600 dark:stroke-blue-400"
            />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

type Chunk = { html: string } | { code: string; lang: string };

// Fenced code renders with CodeBlock; everything between stays Markdown HTML.
function chunks(body: string): Chunk[] {
  const tokens = marked.lexer(body);
  const out: Chunk[] = [];
  let run: Token[] = [];
  const flush = () => {
    if (run.length) out.push({ html: marked.parser(Object.assign(run, { links: tokens.links })) });
    run = [];
  };
  for (const token of tokens) {
    if (token.type !== 'code') {
      run.push(token);
      continue;
    }
    flush();
    out.push({ code: token.text, lang: token.lang || 'text' });
  }
  flush();
  return out;
}

const codeNames: Record<string, string> = { bash: 'Terminal', text: 'Output' };

export function BlogArticle() {
  const { slug } = useParams();
  const post = posts.find((item) => item.slug === slug);
  const body = useMemo(() => (post ? chunks(post.body) : []), [post]);
  const content = useRef<HTMLDivElement>(null);
  const reading = useReading(content);
  const reduceMotion = useReducedMotion();
  const jump = (index: number) =>
    content.current
      ?.querySelectorAll('h2')
      [index]?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  useEffect(() => {
    if (post) applyMeta(blogMeta(post));
  }, [post]);
  if (!post) return <Navigate to="/blog" replace />;
  const related = relatedPosts(posts, post);
  return (
    <Shell className="xl:grid xl:max-w-[1180px] xl:grid-cols-[minmax(0,1fr)_240px] xl:gap-14">
      <div className="min-w-0">
        <Link
          to="/blog"
          className="mb-8 inline-flex items-center gap-1.5 text-[13px] text-neutral-500 no-underline hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Back to blog
        </Link>
        <article>
          <header className="mb-8">
            <div className="mb-4 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <Link key={tag} to={`/blog/tag/${tagSlug(tag)}`} className={tagPill}>
                  {tag}
                </Link>
              ))}
            </div>
            <h1 className="m-0 text-[clamp(30px,4.6vw,46px)] leading-[1.15] font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
              {post.title}
            </h1>
            <p className="mt-4 mb-5 text-[17px] leading-[1.6] text-neutral-600 dark:text-neutral-400">
              {post.description}
            </p>
            <div className="flex flex-wrap gap-4 text-[13px] text-neutral-500 dark:text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <UserRound size={14} aria-hidden="true" />
                By {author}
              </span>
              <time dateTime={post.date} className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} aria-hidden="true" />
                {formatDate(post.date)}
              </time>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} aria-hidden="true" />
                {readingMinutes(post.body)} min read
              </span>
            </div>
          </header>
          <img
            src={post.image}
            alt={post.imageAlt}
            className="mb-10 w-full rounded-xl border border-neutral-200 dark:border-neutral-800"
          />
          {reading.headings.length > 0 && (
            <details className="group mb-10 rounded-xl border border-neutral-200 px-4 py-3 xl:hidden dark:border-neutral-800">
              <summary className="cursor-pointer list-none font-mono text-[12px] tracking-[0.2em] text-neutral-500 uppercase marker:hidden dark:text-neutral-400 [&::-webkit-details-marker]:hidden">
                On this page{' '}
                <span className="float-right transition-transform group-open:rotate-45">+</span>
              </summary>
              <HookSidebar
                items={reading.headings}
                value={reading.index}
                onChange={jump}
                className="mt-3"
              />
            </details>
          )}
          <div
            ref={content}
            className="text-[16px] leading-[1.8] text-neutral-700 dark:text-neutral-300 [&_a]:text-blue-600 [&_a]:underline-offset-4 hover:[&_a]:underline dark:[&_a]:text-blue-400 [&_code]:rounded [&_code]:bg-neutral-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.88em] dark:[&_code]:bg-neutral-800 [&_h2]:mt-12 [&_h2]:scroll-mt-6 [&_h2]:mb-4 [&_h2]:text-[24px] [&_h2]:font-medium [&_h2]:tracking-tight [&_h2]:text-neutral-900 dark:[&_h2]:text-neutral-100 [&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:text-[18px] [&_h3]:font-medium [&_h3]:text-neutral-900 dark:[&_h3]:text-neutral-100 [&_img]:my-6 [&_img]:w-full [&_img]:rounded-xl [&_img]:border [&_img]:border-neutral-200 dark:[&_img]:border-neutral-800 [&_li]:mb-2 [&_ol]:mb-5 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-5 [&_ul]:mb-5 [&_ul]:list-disc [&_ul]:pl-6"
          >
            {body.map((chunk, index) =>
              'html' in chunk ? (
                <div
                  key={index}
                  // biome-ignore lint/security/noDangerouslySetInnerHtml: posts are Markdown files committed to this repo.
                  dangerouslySetInnerHTML={{ __html: chunk.html }}
                />
              ) : (
                <CodeBlock
                  key={index}
                  className="mb-6"
                  code={chunk.code}
                  language={chunk.lang}
                  filename={codeNames[chunk.lang]}
                  accent="#2563eb"
                  showLineNumbers={chunk.lang === 'go'}
                />
              ),
            )}
          </div>
        </article>
        <ReadingProgress {...reading} />
        {related.length > 0 && (
          <section className="mt-16 border-t border-neutral-200 pt-10 dark:border-neutral-800">
            <h2 className="mb-6 text-[20px] font-medium text-neutral-900 dark:text-neutral-100">
              Related posts
            </h2>
            <div className="grid gap-6 sm:grid-cols-2">
              {related.map((item) => (
                <BlogCard key={item.slug} post={item} />
              ))}
            </div>
          </section>
        )}
        <p className="mt-12">
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-[14px] text-blue-600 dark:text-blue-400"
          >
            View all posts <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </p>
      </div>
      {reading.headings.length > 0 && (
        <aside className="hidden xl:block">
          <HookSidebar
            label="On this page"
            items={reading.headings}
            value={reading.index}
            onChange={jump}
            className="sticky top-10 max-h-[calc(100vh-5rem)] overflow-y-auto pt-24"
          />
        </aside>
      )}
    </Shell>
  );
}
