// Blog posts are Markdown files with a small front matter block. The model follows the
// blog in ramxcodes/sleek-portfolio (MIT): title, description, cover image, tags, date, published.
export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  tags: string[];
  date: string;
  updated?: string;
  published: boolean;
  featured: boolean;
  body: string;
};

export function parsePost(slug: string, source: string): BlogPost {
  const [, head = '', ...rest] = source.split(/^---$/m);
  const fields: Record<string, string> = {};
  for (const line of head.split('\n')) {
    const colon = line.indexOf(':');
    if (colon > 0) fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  for (const key of ['title', 'description', 'image', 'date'])
    if (!fields[key]) throw new Error(`Blog post ${slug} is missing "${key}"`);
  return {
    slug,
    title: fields.title,
    description: fields.description,
    image: fields.image,
    imageAlt: fields.imageAlt ?? fields.title,
    tags: (fields.tags ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    date: fields.date,
    updated: fields.updated,
    published: fields.published !== 'false',
    featured: fields.featured === 'true',
    body: rest.join('---').trim(),
  };
}

export const tagSlug = (tag: string) =>
  tag
    .toLowerCase()
    .split('')
    .map((char) => ((char >= 'a' && char <= 'z') || (char >= '0' && char <= '9') ? char : '-'))
    .join('')
    .split('-')
    .filter(Boolean)
    .join('-');

export function publishedPosts(posts: BlogPost[]) {
  return posts.filter((post) => post.published).sort((a, b) => b.date.localeCompare(a.date));
}

export function allTags(posts: BlogPost[]) {
  const tags = [...new Set(posts.flatMap((post) => post.tags))].sort((a, b) => a.localeCompare(b));
  // Two spellings of one tag would share a /blog/tag/ URL, so fail the build instead.
  const seen = new Map<string, string>();
  for (const tag of tags) {
    const other = seen.get(tagSlug(tag));
    if (other)
      throw new Error(`Blog tags "${other}" and "${tag}" share the URL /blog/tag/${tagSlug(tag)}`);
    seen.set(tagSlug(tag), tag);
  }
  return tags;
}

// Posts that share the most tags come first, newest breaking ties.
export function relatedPosts(posts: BlogPost[], current: BlogPost, max = 3) {
  return posts
    .filter((post) => post.slug !== current.slug)
    .map((post) => ({ post, shared: post.tags.filter((tag) => current.tags.includes(tag)).length }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared || b.post.date.localeCompare(a.post.date))
    .slice(0, max)
    .map(({ post }) => post);
}

export const formatDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

export const readingMinutes = (body: string) =>
  Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 220));
