// Rules for the page list, without network or storage, so they run in tests.
import { isDraft } from './frontmatter.js';

export const TYPE_LABELS = { blog: 'Blog', page: 'Page', gallery: 'Gallery', links: 'Links page' };

// The type and slug of a Markdown file, from its path (as build.js does). null when the file is not a page.
// src/blog/<slug>/index.md → blog, src/gallery/<slug>/index.md → gallery, every other src/**/*.md → page.
// The "skeleton" field does not change this type; pageType adds the links type.
export function classifyPath(path) {
    const match = String(path).match(/^src\/(.+)\.md$/);
    if (!match) return null;
    const parts = match[1].split('/');
    if (parts[0] === 'templates' || parts[0] === 'skeletons' || parts[0] === 'includes') return null;
    const isIndex = parts.at(-1) === 'index';
    const slugParts = isIndex ? parts.slice(0, -1) : parts;
    if (slugParts.length === 0) return { type: 'page', slug: 'index' };
    if (isIndex && parts.length === 3 && parts[0] === 'blog' && parts[1] !== 'author') return { type: 'blog', slug: parts[1] };
    if (isIndex && parts.length === 3 && parts[0] === 'gallery') return { type: 'gallery', slug: parts[1] };
    return { type: 'page', slug: slugParts.join('/') };
}

// The type of a page from its path and front matter. A page with "skeleton: links" is a links page at
// any path (build.js isLinksPage, template version 3, decision 28).
export function pageType(path, data) {
    return data?.skeleton === 'links' ? 'links' : classifyPath(path).type;
}

// The list entry for one page, from its path, blob SHA and parsed front matter.
export function pageSummary(path, sha, { data, error }) {
    const { slug } = classifyPath(path);
    const type = pageType(path, data);
    const title = typeof data.title === 'string' || typeof data.title === 'number' ? String(data.title).trim() : '';
    const date = typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date) ? data.date : null;
    return {
        path,
        sha,
        type,
        slug,
        title: title || slug,
        date,
        draft: isDraft(data),
        imageCount: Array.isArray(data.images) ? data.images.length : 0,
        linkCount: Array.isArray(data.links) ? data.links.length : 0,
        error
    };
}

// Newest first; pages without a date last, by title (as build.js sortedPosts).
export function sortPages(pages) {
    return [...pages].sort((a, b) => {
        if (!a.date && !b.date) return a.title.localeCompare(b.title);
        if (!a.date) return 1;
        if (!b.date) return -1;
        return b.date.localeCompare(a.date);
    });
}

// type: 'all', 'blog', 'page', 'gallery', 'links' or 'draft' (the drafts of all types). query: text to find
// in the title or the slug.
export function filterPages(pages, { type = 'all', query = '' } = {}) {
    const text = query.trim().toLowerCase();
    return pages.filter(page =>
        (type === 'all' || page.type === type || (type === 'draft' && page.draft)) &&
        (!text || page.title.toLowerCase().includes(text) || page.slug.toLowerCase().includes(text)));
}

// "Oct 17, 2026". Dates are UTC midnight, so format in UTC (else US time zones show the day before).
export function formatDate(date) {
    if (!date) return '';
    return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

// When a list was loaded: "10:42 AM" today, else "Oct 15, 10:42 AM" (local time of the device).
export function listTimeText(timestamp, now = Date.now()) {
    const when = new Date(timestamp);
    const time = when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    if (when.toDateString() === new Date(now).toDateString()) return time;
    return `${when.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
}
