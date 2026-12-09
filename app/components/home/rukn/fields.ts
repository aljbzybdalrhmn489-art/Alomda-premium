/**
 * Readers for home-block values as the Salla dashboard / dev editor send them.
 * Shared by the `rukn-*` blocks. Nothing here invents data: a missing value
 * reads as `undefined` / empty and the block decides what to hide.
 */
export { text, linkUrl } from '../luxury/LuxurySectionHeading';
import { text } from '../luxury/LuxurySectionHeading';

/** A dropdown value: a string, `{ value }`, or a list of either. */
export const choice = (v: unknown): string => {
  if (Array.isArray(v)) return choice(v[0]);
  if (v && typeof v === 'object') {
    const o = v as { value?: unknown; key?: unknown; id?: unknown };
    return choice(o.value ?? o.key ?? o.id);
  }
  return v === null || v === undefined ? '' : String(v);
};

/**
 * The numeric id of a picked store entity (category, product, brand). A
 * `{ value }` / `{ key }` selection gives it directly. A store record
 * (`{ id, name, url }`, what the editor's store search saves) may carry a short
 * public code as `id` (`"VPnDXm"`) that Salla's product API refuses (422); its
 * numeric id is the last part of its `url` (`…/c600759148`, `…/p123`,
 * `…/brands/42`). Exported for tests.
 */
export const entityId = (v: unknown): string => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return choice(v).trim();
  const o = v as { value?: unknown; key?: unknown; id?: unknown; url?: unknown };
  if (o.value !== undefined || o.key !== undefined) return choice(o).trim();
  const id = o.id === null || o.id === undefined ? '' : String(o.id).trim();
  if (/^\d+$/.test(id)) return id;
  const fromUrl =
    typeof o.url === 'string' ? o.url.match(/\/[a-z]?(\d+)\/?(?:[?#].*)?$/i)?.[1] : undefined;
  return fromUrl ?? id;
};

/** Picker ids (categories / products), however the dashboard wraps them, in the merchant's order. */
export const ids = (v: unknown): string[] => {
  if (v && typeof v === 'object' && !Array.isArray(v) && 'source_value' in v) {
    return ids((v as { source_value?: unknown }).source_value);
  }
  const list = Array.isArray(v) ? v : v === null || v === undefined || v === '' ? [] : [v];
  return list.map(entityId).filter(Boolean);
};

/** A switch value: `true`, `"1"`, `"true"`; `fallback` when unset. */
export const flag = (v: unknown, fallback: boolean): boolean => {
  if (v === undefined || v === null || v === '') return fallback;
  if (typeof v === 'string') return v === '1' || v.toLowerCase() === 'true';
  return Boolean(v);
};

/**
 * The block's (or a row's) "show" switch. On by default, so blocks saved before
 * the switch existed keep showing.
 */
export const enabled = (v: unknown): boolean => flag(v, true);

/**
 * One field of a collection row. Rows arrive keyed `items.title` (dev editor)
 * or `title` (store API); accept both.
 */
export const rowValue = (row: unknown, collection: string, key: string): unknown => {
  if (!row || typeof row !== 'object') return undefined;
  const r = row as Record<string, unknown>;
  return r[key] ?? r[`${collection}.${key}`];
};

export const rowText = (row: unknown, collection: string, key: string) =>
  text(rowValue(row, collection, key));

/** A collection value as a list (the dashboard may send `null`). */
export const rows = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
