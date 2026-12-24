/**
 * Unclear things painted again, made by assets-src/stillgrund/unclear-things/build.py: a decor picture per room, and
 * pictures of single items that replace those of the mission pack, under the paths they have there.
 */
const pictures = import.meta.glob('./**/*.webp', { eager: true, import: 'default', query: '?url' });
const entries = Object.entries(pictures).map(([path, url]) => [path.slice(2), url]);

/** Room ID -> picture of the whole scene, drawn below every patch. */
export const repaintedDecor = Object.fromEntries(entries.filter(([path]) => path.endsWith('/decor.webp')).map(([path, url]) => [path.split('/')[0], url]));
export const repaintedItems = Object.fromEntries(entries.filter(([path]) => /^[^/]+\/items\//.test(path)).map(([path, url]) => [`rooms/${path}`, url]));
