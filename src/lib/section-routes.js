/**
 * Path ↔ Mail folder / Website surface (nav subitems as real routes).
 */
import { MAIL_FOLDERS } from './mail-view.svelte.js';

/** @typedef {'dashboard' | 'hub' | 'audiences' | 'content' | 'shop'} WebsiteSurface */

/** @type {Record<WebsiteSurface, string>} */
export const WEBSITE_SURFACE_PATH = {
	dashboard: '/website',
	hub: '/website/publications',
	audiences: '/website/audiences',
	content: '/website/content',
	shop: '/website/shop'
};

/**
 * @param {string | undefined} pathname
 * @returns {import('./mail-view.svelte.js').MailFolder | null}
 */
export function mailFolderFromPath(pathname) {
	const parts = String(pathname || '/')
		.split('/')
		.filter(Boolean);
	if (parts[0] !== 'mail') return null;
	const raw = parts[1] || 'mailbox';
	const folder = raw === 'inbox' || raw === 'sent' ? 'mailbox' : raw;
	if (!MAIL_FOLDERS.includes(/** @type {(typeof MAIL_FOLDERS)[number]} */ (folder))) {
		return 'mailbox';
	}
	return /** @type {import('./mail-view.svelte.js').MailFolder} */ (folder);
}

/**
 * @param {string} folder
 * @returns {string}
 */
export function mailPathForFolder(folder) {
	const next =
		folder === 'inbox' || folder === 'sent' ? 'mailbox' : String(folder || 'mailbox');
	return next === 'mailbox' ? '/mail' : `/mail/${next}`;
}

/**
 * @param {string | undefined} pathname
 * @returns {WebsiteSurface | null}
 */
export function websiteSurfaceFromPath(pathname) {
	const p = String(pathname || '/');
	if (p === '/publications' || p.startsWith('/publications/')) return 'hub';
	if (!p.startsWith('/website')) return null;
	const rest = p.slice('/website'.length).replace(/^\//, '').split('/')[0] || '';
	if (!rest || rest === 'dashboard' || rest === 'activity') return 'dashboard';
	if (rest === 'publications') return 'hub';
	if (rest === 'audiences' || rest === 'content' || rest === 'shop') return rest;
	return 'dashboard';
}

/**
 * @param {string} surfaceId
 * @returns {string}
 */
export function websitePathForSurface(surfaceId) {
	const id = /** @type {WebsiteSurface} */ (String(surfaceId || 'dashboard'));
	return WEBSITE_SURFACE_PATH[id] || '/website';
}
