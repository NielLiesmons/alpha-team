/**
 * Website Content — schema pages + editable field values (live on save).
 */
import { fetchContent, getAdminToken, patchContent } from '$lib/mail-api.js';
import { activeWebsite } from '$lib/sections.js';

/** @typedef {{
 *   key: string,
 *   type: string,
 *   label: Record<string, string>,
 *   hint?: Record<string, string> | null,
 *   localized?: boolean,
 *   item_fields?: ContentFieldDef[],
 *   max_items?: number | null
 * }} ContentFieldDef */

/** @typedef {{
 *   id: string,
 *   label: Record<string, string>,
 *   path?: string | null,
 *   fields: ContentFieldDef[]
 * }} ContentPageDef */

/** @type {{
 *   loading: boolean,
 *   error: string,
 *   locales: string[],
 *   defaultLocale: string,
 *   pages: ContentPageDef[],
 *   values: Record<string, Record<string, unknown>>,
 *   updatedAt: string | null,
 *   loaded: boolean
 * }} */
export const contentUi = $state({
	loading: false,
	error: '',
	locales: ['en'],
	defaultLocale: 'en',
	pages: [],
	values: {},
	updatedAt: null,
	loaded: false
});

let refreshSeq = 0;

/**
 * Deep-clone plain JSON (detaches Svelte proxies; keeps dotted keys).
 * @param {unknown} value
 */
export function cloneContentJson(value) {
	if (value == null) return value;
	try {
		return JSON.parse(JSON.stringify(value));
	} catch {
		return value;
	}
}

/**
 * @param {Record<string, string> | null | undefined} map
 * @param {string} lang
 */
export function localizedLabel(map, lang) {
	if (!map || typeof map !== 'object') return '';
	const prefer = String(lang || 'en').toLowerCase();
	if (map[prefer]) return map[prefer];
	if (map.en) return map.en;
	if (map.fr) return map.fr;
	const first = Object.values(map)[0];
	return first ? String(first) : '';
}

/**
 * @param {string} pageId
 * @returns {ContentPageDef | null}
 */
export function contentPageById(pageId) {
	return contentUi.pages.find((p) => p.id === pageId) || null;
}

/**
 * Plain (non-proxied) copy of one page’s field map.
 * @param {string} pageId
 * @returns {Record<string, unknown>}
 */
export function contentPageValues(pageId) {
	const raw = contentUi.values?.[pageId];
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
	return /** @type {Record<string, unknown>} */ (cloneContentJson(raw));
}

/**
 * Public URL for a content page path (Open on site).
 * @param {string | null | undefined} path
 */
export function contentPageSiteUrl(path) {
	const base = String(activeWebsite()?.siteUrl || '').replace(/\/$/, '');
	if (!base) return '';
	const p = String(path || '/').trim() || '/';
	const locales = contentUi.locales;
	const def = contentUi.defaultLocale || 'en';
	const multilang = locales.length > 1 && def !== 'en';
	if (multilang && p === '/') return `${base}/${def}`;
	if (multilang && !p.startsWith(`/${def}`)) {
		return `${base}/${def}${p.startsWith('/') ? p : `/${p}`}`;
	}
	return `${base}${p.startsWith('/') ? p : `/${p}`}`;
}

/**
 * Pair title/header + description fields into edit groups.
 * @param {ContentFieldDef[]} fields
 * @returns {Array<
 *   | { kind: 'pair', id: string, title: ContentFieldDef, body: ContentFieldDef }
 *   | { kind: 'single', id: string, field: ContentFieldDef }
 *   | { kind: 'list', id: string, field: ContentFieldDef }
 * >}
 */
export function groupContentFields(fields) {
	/** @type {ReturnType<typeof groupContentFields>} */
	const out = [];
	const list = Array.isArray(fields) ? fields : [];
	for (let i = 0; i < list.length; i++) {
		const field = list[i];
		if (field.type === 'list') {
			out.push({ kind: 'list', id: field.key, field });
			continue;
		}
		const next = list[i + 1];
		const stem = field.key.includes('.') ? field.key.slice(0, field.key.lastIndexOf('.')) : '';
		const leaf = field.key.includes('.') ? field.key.slice(field.key.lastIndexOf('.') + 1) : field.key;
		const nextLeaf = next?.key?.includes('.')
			? next.key.slice(next.key.lastIndexOf('.') + 1)
			: next?.key;
		const nextStem = next?.key?.includes('.') ? next.key.slice(0, next.key.lastIndexOf('.')) : '';
		const headerLeaf = /^(title|name|heading)$/i.test(leaf);
		const bodyLeaf = /^(desc|description|sub|subtitle|body|long|text)$/i.test(String(nextLeaf || ''));
		const pairable =
			next &&
			next.type !== 'list' &&
			headerLeaf &&
			bodyLeaf &&
			stem &&
			stem === nextStem &&
			(field.type === 'text' || field.type === 'textarea') &&
			(next.type === 'text' || next.type === 'textarea');
		if (pairable) {
			out.push({ kind: 'pair', id: `${field.key}+${next.key}`, title: field, body: next });
			i++;
			continue;
		}
		out.push({ kind: 'single', id: field.key, field });
	}
	return out;
}

/**
 * Apply a content API document into contentUi.
 * @param {any} doc
 */
function applyContentDocument(doc) {
	contentUi.locales = Array.isArray(doc?.locales) ? doc.locales.map(String) : ['en'];
	contentUi.defaultLocale = String(doc?.default_locale || contentUi.locales[0] || 'en');
	contentUi.pages = Array.isArray(doc?.pages) ? doc.pages : [];
	const rawValues =
		doc?.values && typeof doc.values === 'object' && !Array.isArray(doc.values) ? doc.values : {};
	/* Always plain JSON — never keep the fetch object / proxies as source of truth. */
	contentUi.values = /** @type {Record<string, Record<string, unknown>>} */ (
		cloneContentJson(rawValues) || {}
	);
	contentUi.updatedAt = doc?.updated_at ? String(doc.updated_at) : null;
	contentUi.loaded = true;
}

export async function refreshContent() {
	const seq = ++refreshSeq;
	contentUi.loading = true;
	contentUi.error = '';
	try {
		void getAdminToken();
		const doc = await fetchContent();
		if (seq !== refreshSeq) return;
		applyContentDocument(doc);
	} catch (e) {
		if (seq !== refreshSeq) return;
		contentUi.error = e instanceof Error ? e.message : String(e);
		contentUi.pages = [];
		contentUi.values = {};
		contentUi.loaded = false;
	} finally {
		if (seq === refreshSeq) contentUi.loading = false;
	}
}

/**
 * Merge a subset of fields for one page (live). Updates local values from response.
 * @param {string} pageId
 * @param {Record<string, unknown>} fields
 */
export async function persistContentFields(pageId, fields) {
	const doc = await patchContent({ pages: { [pageId]: fields } });
	applyContentDocument(doc);
	return doc;
}
