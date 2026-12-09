/**
 * Public-site publication URLs.
 *
 * Multi-language marketing sites (Bley) keep a locale prefix (`/fr/publications/…`).
 * English-only Alpha spaces (Niel, …) use unprefixed `/publications/…` on the apex site.
 */

import { parentDomain } from './space-host.js';
import { space } from './sections.js';

/** Spaces that ship a bilingual public site (locale-prefixed pub URLs). */
export function isMultilangPublicSite() {
	const apex = parentDomain();
	return /(^|\.)bley\./i.test(apex);
}

/** Default public locale for this Space’s marketing site. */
export function siteDefaultLocale() {
	return isMultilangPublicSite() ? 'fr' : 'en';
}

/**
 * Path on the public site (no origin), e.g. `/publications/slug` or `/fr/publications/slug`.
 * @param {string} [slug]
 */
export function sitePublicationPath(slug = '') {
	const path = slug ? `/publications/${encodeURIComponent(slug)}` : '/publications';
	if (!isMultilangPublicSite()) return path;
	return `/${siteDefaultLocale()}${path}`;
}

/**
 * Absolute public URL for a publication (or the pubs index).
 * @param {string} [slug]
 */
export function sitePublicationUrl(slug = '') {
	const base = String(space.siteUrl || '')
		.replace(/\/$/, '')
		/* Apex sites like niel.design serve the app; www.* usually redirects. */
		.replace(/^(https?:\/\/)www\./i, '$1');
	if (!base) return sitePublicationPath(slug);
	return `${base}${sitePublicationPath(slug)}`;
}
