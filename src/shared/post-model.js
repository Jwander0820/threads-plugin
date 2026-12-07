import { validateMediaUrl } from './media-policy.js';
import { getMediaUrlIdentityAliases, areMediaUrlsEquivalent } from './route-media-state.js';

export function sanitizeFilenamePart(value) {
    const cleaned = String(value || 'unknown')
        .replace(/^@/, '')
        .replace(/[\\/:*?"<>|]+/g, '_')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
    return cleaned || 'unknown';
}

export function normalizePostIdentity(value) {
    const identity = String(value || '');
    return /^[A-Za-z0-9_-]{1,80}$/.test(identity) ? identity : null;
}

export function parsePostInfoFromUrl(url, baseUrl = globalThis.location?.href || 'https://www.threads.com/') {
    if (typeof url !== 'string' || !url.trim()) return null;
    try {
        const parsed = new URL(url, baseUrl);
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password || (parsed.port && parsed.port !== '443')) {
            return null;
        }
        const match = parsed.pathname.match(/^\/@([^/]+)\/post\/([^/?#]+)\/?$/);
        if (!match) return null;
        if (!['threads.com', 'www.threads.com', 'threads.net', 'www.threads.net'].includes(parsed.hostname.toLowerCase())) {
            return null;
        }
        const author = decodeURIComponent(match[1]);
        const postId = decodeURIComponent(match[2]);
        if (!/^[A-Za-z0-9._]{1,30}$/.test(author) || !normalizePostIdentity(postId) || postId.length < 5) {
            return null;
        }
        return {
            author,
            postId,
            postUrl: parsed.href
        };
    } catch {
        return null;
    }
}

// The fullscreen media viewer lives at /@author/post/CODE/media. It is not a
// post detail page, but it names the post whose media it shows.
export function parseMediaViewerPostInfo(url, baseUrl = globalThis.location?.href || 'https://www.threads.com/') {
    try {
        const parsed = new URL(String(url || ''), baseUrl);
        const match = parsed.pathname.match(/^(\/@[^/]+\/post\/[^/]+)\/media\/?$/);
        if (!match) return null;
        return parsePostInfoFromUrl(`${parsed.origin}${match[1]}`, baseUrl);
    } catch {
        return null;
    }
}

// Canonical same-origin permalink for an on-demand refetch. Query and hash are
// dropped so no tracking or page state is replayed.
export function buildPostRefetchUrl(postInfo, pageUrl = globalThis.location?.href || 'https://www.threads.com/') {
    const author = String(postInfo?.author || '');
    const postId = normalizePostIdentity(postInfo?.postId);
    if (!postId || postId.length < 5 || !/^[A-Za-z0-9._]{1,30}$/.test(author)) return null;
    let origin;
    try { origin = new URL(pageUrl).origin; } catch { return null; }
    const url = `${origin}/@${author}/post/${postId}`;
    return parsePostInfoFromUrl(url, pageUrl)?.postId === postId ? url : null;
}

// Threads ships post data as inert <script type="application/json"> blocks.
// Only their text is returned; nothing from the fetched page is ever executed
// or inserted into the document.
export function extractInlineJsonScriptTexts(html, { maxScripts = 400, maxScriptLength = Infinity } = {}) {
    if (typeof html !== 'string' || !html) return [];
    const texts = [];
    const pattern = /<script\b[^>]*\btype\s*=\s*["']application\/json["'][^>]*>([\s\S]*?)<\/script\s*>/gi;
    let match;
    while ((match = pattern.exec(html)) && texts.length < maxScripts) {
        const text = match[1];
        if (text && text.length <= maxScriptLength) texts.push(text);
    }
    return texts;
}

function isLikelyPostCode(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{5,32}$/.test(value) && !/^\d+$/.test(value);
}

function getPostCodeFromObject(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    for (const key of ['permalink', 'url', 'share_url', 'post_url']) {
        const parsed = parsePostInfoFromUrl(value[key]);
        if (parsed?.postId) return parsed.postId;
    }

    const typeName = String(value.__typename || value.typename || value.type || '');
    const hasMediaShape = [
        'carousel_media', 'image_versions', 'image_versions2', 'media',
        'playable_url', 'video_url', 'video_versions'
    ].some((key) => key in value);
    if (!hasMediaShape && !/(?:post|thread|media)/i.test(typeName)) return null;

    for (const key of ['code', 'shortcode', 'media_code', 'post_code', 'thread_code', 'permalink_code']) {
        if (isLikelyPostCode(value[key])) return value[key];
    }
    return null;
}

function pickBestStructuredMediaUrl(candidates, expectedType) {
    return Array.from(candidates || [])
        .map((candidate) => {
            const rawUrl = typeof candidate === 'string'
                ? candidate
                : (candidate?.url || candidate?.src || candidate?.playable_url || '');
            return {
                validated: validateMediaUrl(rawUrl, expectedType),
                score: (Number(candidate?.width) || 0) * (Number(candidate?.height) || 0) * 1000 +
                    (Number(candidate?.bandwidth || candidate?.bitrate) || 0)
            };
        })
        .filter((candidate) => candidate.validated.ok)
        .sort((a, b) => b.score - a.score)[0]?.validated.url || null;
}

export function collectStructuredMediaUrls(value, inheritedPostCode = null) {
    const entries = [];
    // Each media identity belongs to the first slot group (one carousel_media
    // array or one attached media) that names it. A carousel may really
    // repeat a photo, so its own group may list it again; the same post
    // repeated elsewhere in the payload is a second group and is not.
    const recordOwners = new Map();
    const visited = new WeakSet();
    let nextSlotGroup = 0;

    const addRecord = (type, rawUrl, postId, slotGroup = null, previewUrl = null) => {
        if (!postId) return;
        const validated = validateMediaUrl(rawUrl, type);
        if (!validated.ok) return;
        const aliases = getMediaUrlIdentityAliases(validated.url);
        const keys = (aliases.length ? aliases : [validated.url]).map((alias) => `${postId}:${type}:${alias}`);
        const owners = keys.filter((key) => recordOwners.has(key)).map((key) => recordOwners.get(key));
        if (owners.length && (slotGroup === null || owners.some((owner) => owner !== null && owner !== slotGroup))) {
            return;
        }
        keys.forEach((key) => {
            if (recordOwners.get(key) == null) recordOwners.set(key, slotGroup);
        });
        entries.push({
            record: { type, url: validated.url, postId, ...(previewUrl ? { previewUrl } : {}) },
            slotGroup
        });
    };

    const visit = (node, postCode, depth, slotGroup = null) => {
        if (!node || depth > 40) return;
        if (Array.isArray(node)) {
            node.forEach((child) => visit(child, postCode, depth + 1, slotGroup));
            return;
        }
        if (typeof node !== 'object' || visited.has(node)) return;
        visited.add(node);

        const nextPostCode = (slotGroup !== null && postCode) || getPostCodeFromObject(node) || postCode;
        const hasCarouselMedia = Array.isArray(node.carousel_media) && node.carousel_media.length > 0;
        // Threads also exposes the first carousel item as a post-level cover.
        // carousel_media is authoritative, so recording the wrapper would
        // prepend that first item a second time.
        if (!hasCarouselMedia) {
            const renditionVideoUrl = pickBestStructuredMediaUrl(node.video_versions, 'video');
            const directVideoUrl = ['playable_url', 'video_url']
                .map((key) => validateMediaUrl(node[key], 'video'))
                .find((result) => result.ok)?.url || null;
            const videoUrl = renditionVideoUrl || directVideoUrl;
            const imageCandidates = node.image_versions2?.candidates || node.image_versions?.candidates;
            const imageUrl = pickBestStructuredMediaUrl(imageCandidates, 'image') ||
                pickBestStructuredMediaUrl(['display_url', 'image_url', 'thumbnail_src', 'thumbnail_url'].map(key => node[key]), 'image');
            if (videoUrl) addRecord('video', videoUrl, nextPostCode, slotGroup, imageUrl);
            if (!videoUrl && imageUrl) addRecord('image', imageUrl, nextPostCode, slotGroup);
            if (!videoUrl && !imageUrl) {
                ['display_url', 'image_url', 'thumbnail_src', 'thumbnail_url'].forEach((key) => {
                    if (typeof node[key] === 'string') addRecord('image', node[key], nextPostCode, slotGroup);
                });
            }
        }

        Object.entries(node).forEach(([key, child]) => {
            if ([
                'display_url', 'image_url', 'image_versions', 'image_versions2', 'playable_url',
                'thumbnail_src', 'thumbnail_url', 'video_url', 'video_versions'
            ].includes(key)) return;
            if (['author', 'owner', 'profile', 'user'].includes(key)) return;
            // An Instagram reel or post embedded in a Threads post arrives as
            // linked_inline_media carrying its own Instagram shortcode, and
            // media reused from another Threads post (shown with a source
            // credit, not as a quote card) as quoted_attachment_post. Both are
            // this post's media, so they keep the Threads post identity just
            // like carousel children do.
            const ownsAttachedMedia = key === 'linked_inline_media' || key === 'quoted_attachment_post';
            const crossesPostBoundary = !ownsAttachedMedia && /(?:parent_post|quoted|reply_to|repost)/i.test(key);
            const childPostCode = crossesPostBoundary ? null : nextPostCode;
            let childSlotGroup = null;
            if (!crossesPostBoundary) {
                childSlotGroup = key === 'carousel_media' || ownsAttachedMedia ? nextSlotGroup++ : slotGroup;
            }
            visit(child, childPostCode, depth + 1, childSlotGroup);
        });
    };

    visit(value, inheritedPostCode, 0);

    // A post shared from Instagram also carries a link preview card whose
    // image is the cover of linked_inline_media. Slots are authoritative, so a
    // loose record that only repeats one of them is dropped, and so is any
    // image that is the poster of a video slot from another group.
    const slotAliases = new Map();
    const posterGroups = new Map();
    const rememberAliases = (map, key, url, value) => {
        getMediaUrlIdentityAliases(url).forEach((alias) => {
            const mapKey = `${key}:${alias}`;
            if (!map.has(mapKey)) map.set(mapKey, new Set());
            map.get(mapKey).add(value);
        });
    };
    entries.forEach(({ record, slotGroup }) => {
        if (slotGroup === null) return;
        rememberAliases(slotAliases, `${record.postId}:${record.type}`, record.url, slotGroup);
        if (record.type === 'video' && record.previewUrl) {
            rememberAliases(posterGroups, record.postId, record.previewUrl, slotGroup);
        }
    });
    return entries
        .filter(({ record, slotGroup }) => {
            const aliases = getMediaUrlIdentityAliases(record.url);
            if (slotGroup === null &&
                aliases.some((alias) => slotAliases.has(`${record.postId}:${record.type}:${alias}`))) {
                return false;
            }
            return record.type !== 'image' || !aliases.some((alias) =>
                Array.from(posterGroups.get(`${record.postId}:${alias}`) || []).some((group) => group !== slotGroup));
        })
        .map(({ record }) => record);
}

// Captions from page data, keyed by post code. They hold the text exactly as
// the author wrote it: blank lines, full links, spacing. Quoted and reposted
// posts carry their own code and caption, so each keeps its own text.
export function collectPostCaptions(value, limit = 400) {
    const captions = new Map();
    const visited = new WeakSet();
    const visit = (node, depth) => {
        if (!node || typeof node !== 'object' || depth > 40 || visited.has(node) || captions.size >= limit) return;
        visited.add(node);
        if (Array.isArray(node)) {
            node.forEach((child) => visit(child, depth + 1));
            return;
        }
        const text = node.caption?.text;
        if (typeof text === 'string' && text.trim() && isLikelyPostCode(node.code) && !captions.has(node.code)) {
            captions.set(node.code, text);
        }
        Object.values(node).forEach((child) => visit(child, depth + 1));
    };
    visit(value, 0);
    return captions;
}

// Partial carousel responses can replace an offscreen video with its poster.
// Match by media identity, never by the currently mounted DOM's video index.
export function mergeStructuredMediaRecords(current, incoming) {
    const base = incoming.length >= current.length ? incoming : current;
    const videos = [...incoming, ...current].filter(item => item.type === 'video');
    return base.map(item => {
        if (item.type === 'video') {
            const known = videos.find(candidate => candidate.previewUrl && areMediaUrlsEquivalent(candidate.url, item.url));
            return item.previewUrl || !known ? item : { ...item, previewUrl: known.previewUrl };
        }
        const video = videos.find(candidate => candidate.previewUrl &&
            areMediaUrlsEquivalent(candidate.previewUrl, item.url));
        return video || item;
    });
}
