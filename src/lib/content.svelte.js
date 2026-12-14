/**
 * Website Content — schema pages + editable field values (live on save).
 */
import { fetchContent, getAdminToken, putContentPage } from '$lib/mail-api.js';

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
 *   updatedAt: string | null
 * }} */
export const contentUi = $state({
	loading: false,
	error: '',
	locales: ['en'],
	defaultLocale: 'en',
	pages: [],
	values: {},
	updatedAt: null
});

let refreshSeq = 0;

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
 * @param {string} pageId
 * @returns {Record<string, unknown>}
 */
export function contentPageValues(pageId) {
	const raw = contentUi.values[pageId];
	return raw && typeof raw === 'object' ? { ...raw } : {};
}

export async function refreshContent() {
	const seq = ++refreshSeq;
	contentUi.loading = true;
	contentUi.error = '';
	try {
		if (!getAdminToken()) {
			/* Still allow public GET; token only needed to save. */
		}
		const doc = await fetchContent();
		if (seq !== refreshSeq) return;
		contentUi.locales = Array.isArray(doc?.locales) ? doc.locales.map(String) : ['en'];
		contentUi.defaultLocale = String(doc?.default_locale || contentUi.locales[0] || 'en');
		contentUi.pages = Array.isArray(doc?.pages) ? doc.pages : [];
		contentUi.values =
			doc?.values && typeof doc.values === 'object' && !Array.isArray(doc.values)
				? /** @type {Record<string, Record<string, unknown>>} */ (doc.values)
				: {};
		contentUi.updatedAt = doc?.updated_at ? String(doc.updated_at) : null;
	} catch (e) {
		if (seq !== refreshSeq) return;
		contentUi.error = e instanceof Error ? e.message : String(e);
		contentUi.pages = [];
		contentUi.values = {};
	} finally {
		if (seq === refreshSeq) contentUi.loading = false;
	}
}

/**
 * Replace one page’s fields and refresh local state from the response.
 * @param {string} pageId
 * @param {Record<string, unknown>} fields
 */
export async function persistContentPage(pageId, fields) {
	const doc = await putContentPage(pageId, fields);
	contentUi.locales = Array.isArray(doc?.locales) ? doc.locales.map(String) : contentUi.locales;
	contentUi.defaultLocale = String(doc?.default_locale || contentUi.defaultLocale);
	contentUi.pages = Array.isArray(doc?.pages) ? doc.pages : contentUi.pages;
	contentUi.values =
		doc?.values && typeof doc.values === 'object' && !Array.isArray(doc.values)
			? /** @type {Record<string, Record<string, unknown>>} */ (doc.values)
			: contentUi.values;
	contentUi.updatedAt = doc?.updated_at ? String(doc.updated_at) : contentUi.updatedAt;
	return doc;
}
