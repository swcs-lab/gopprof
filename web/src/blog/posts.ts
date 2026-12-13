import { parsePost, publishedPosts } from './parse';

const files = import.meta.glob('./posts/*.md', { query: '?raw', import: 'default', eager: true });

export const posts = publishedPosts(
  Object.entries(files).map(([path, source]) =>
    parsePost(path.slice('./posts/'.length, -'.md'.length), source as string),
  ),
);
