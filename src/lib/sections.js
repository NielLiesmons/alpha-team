/**
 * Primary nav IA. Icons live in alpha-ui/icons (shared design system).
 */

import { parentDomain } from './space-host.js';

/**
 * @typedef {{
 *   href: string,
 *   label: string,
 *   icon?: string,
 *   faviconUrl?: string,
 *   spaceBrand?: boolean,
 *   countKey?: 'chat' | 'tasks' | 'projects' | 'notes' | 'enterprises' | 'ledger',
 *   createKind?: 'task' | 'project' | 'note' | 'newsletter' | 'audience' | 'ledger' | 'cost' | 'sales' | 'enterprise' | 'mail' | 'file' | 'photo',
 *   children?: NavItem[],
 *   active?: boolean
 * }} NavItem
 */

/**
 * @typedef {{
 *   type: 'group',
 *   id: string,
 *   label: string,
 *   creatable?: boolean,
 *   createKind?: string,
 *   items: NavItem[]
 * }} NavGroup
 */

/**
 * Per-site surfaces (Mail-style nav children under Websites).
 * Each child is a real sub-route; selectionId stays the internal pubs id.
 * @type {{ href: string, selectionId: string, labelKey: string, icon: string, createKind?: string }[]}
 */
export const websiteChildren = [
	{ href: '/website', selectionId: 'dashboard', labelKey: 'nav.dashboard', icon: 'chat' },
	{
		href: '/website/publications',
		selectionId: 'hub',
		labelKey: 'nav.publications',
		icon: 'publications',
		createKind: 'newsletter'
	},
	{
		href: '/website/audiences',
		selectionId: 'audiences',
		labelKey: 'nav.audiences',
		icon: 'mail',
		createKind: 'audience'
	},
	{ href: '/website/content', selectionId: 'content', labelKey: 'nav.content', icon: 'website' },
	{ href: '/website/shop', selectionId: 'shop', labelKey: 'nav.shop', icon: 'shop' }
];

/**
 * Sites shown under the WEBSITES nav eyebrow.
 * @type {{
 *   id: string,
 *   name: string,
 *   host: string,
 *   siteUrl: string,
 *   faviconUrl: string,
 *   isDefault: boolean
 * }[]}
 */
export const websites = [];

/** Display labels for the signed-in Space - brand icon from meta/brand.json. */
export const space = {
	name: 'Space',
	description: '',
	siteUrl: '',
	/** Object URL or https/path for welcome / favicon / PWA / nav. */
	iconUrl: '/icons/icon-192.png',
	/** Active website id in Admin (default www). */
	activeSiteId: 'www'
};

/** @returns {{ id: string, name: string, host: string, siteUrl: string, faviconUrl: string, isDefault: boolean } | null} */
export function activeWebsite() {
	return websites.find((w) => w.id === space.activeSiteId) || websites[0] || null;
}

/**
 * Derive Space name + default www.{apex} site from `team.{apex}`.
 * Later: users can add more sites on the same apex; www stays the default one.
 */
export function syncSpaceFromHost() {
	const apex = parentDomain();
	if (!apex) {
		websites.length = 0;
		space.siteUrl = '';
		return;
	}
	const label = apex.split('.')[0] || apex;
	space.name = label.charAt(0).toUpperCase() + label.slice(1);
	/*
	 * Public site origin: prefer apex for English-only spaces (niel.design).
	 * Bley-style multilang sites often use www → still fine (redirects).
	 */
	const multilang = /(^|\.)bley\./i.test(apex);
	const host = multilang ? `www.${apex}` : apex;
	const siteUrl = `https://${host}`;
	space.siteUrl = siteUrl;
	space.activeSiteId = 'www';
	const existing = websites.find((w) => w.id === 'www');
	if (existing) {
		existing.name = space.name;
		existing.host = host;
		existing.siteUrl = siteUrl;
		existing.faviconUrl = `${siteUrl}/favicon.ico`;
		existing.isDefault = true;
		return;
	}
	websites.length = 0;
	websites.push({
		id: 'www',
		name: space.name,
		host,
		siteUrl,
		faviconUrl: `${siteUrl}/favicon.ico`,
		isDefault: true
	});
	/* Prefill from public site favicon until Drive brand loads. */
	if (!space.iconUrl || space.iconUrl === '/icons/icon-192.png') {
		space.iconUrl = `${siteUrl}/favicon.ico`;
	}
}

/**
 * Nav entries - flat sections plus WEBSITES group (eyebrow + site row with Mail-style children).
 * @returns {(NavItem | NavGroup)[]}
 */
export function navForRole() {
	/** @type {(NavItem | NavGroup)[]} */
	const items = [
		{ href: '/chat', label: 'Chat', icon: 'chat', countKey: 'chat' },
		{ href: '/mail', label: 'Mail', icon: 'mail', createKind: 'mail' },
		{ href: '/drive', label: 'Files', icon: 'folder', createKind: 'file' },
		{ href: '/photos', label: 'Photos', icon: 'photos', createKind: 'photo' },
		{ href: '/projects', label: 'Projects', icon: 'projects', countKey: 'projects', createKind: 'project' },
		{ href: '/tasks', label: 'Tasks', icon: 'tasks', countKey: 'tasks', createKind: 'task' },
		{ href: '/notes', label: 'Notes', icon: 'notes', countKey: 'notes', createKind: 'note' },
		{
			href: '/entreprises',
			label: 'Entreprises',
			icon: 'enterprise',
			countKey: 'enterprises',
			createKind: 'enterprise'
		},
		{ href: '/planning', label: 'Planning', icon: 'planning' }
	];

	const brandIcon =
		String(space.iconUrl || '').trim() ||
		String(websites[0]?.faviconUrl || '').trim() ||
		'/icons/icon-192.png';
	const site = websites[0];
	items.push({
		type: 'group',
		id: 'websites',
		label: 'Websites',
		creatable: true,
		createKind: 'website',
		items: [
			{
				href: '/website',
				/* Brand name in the sidebar — never the www host. */
				label: site?.name || space.name || 'Website',
				icon: 'website',
				faviconUrl: brandIcon,
				spaceBrand: true
				/* List chrome (+) comes from the active website child (publications / audiences). */
			}
		]
	});

	return items;
}

/**
 * Horizontal mobile pill - Chat centered; Websites hub owns Content/Shop/Publications.
 * Profile / invite management lives under Settings (Add Profile), not a separate Accounts tab.
 */
export const mobileNav = [
	{ href: '/website', label: 'Websites', icon: 'website' },
	{ href: '/planning', label: 'Planning', icon: 'planning' },
	{ href: '/entreprises', label: 'Entreprises', icon: 'enterprise' },
	{ href: '/notes', label: 'Notes', icon: 'notes' },
	{ href: '/projects', label: 'Projects', icon: 'projects' },
	{ href: '/tasks', label: 'Tasks', icon: 'tasks' },
	{ href: '/chat', label: 'Chat', icon: 'chat' },
	{ href: '/mail', label: 'Mail', icon: 'mail', createKind: 'mail' },
	{ href: '/drive', label: 'Files', icon: 'folder', createKind: 'file' },
	{ href: '/photos', label: 'Photos', icon: 'photos', createKind: 'photo' },
	{ href: '/settings', label: 'Settings', icon: 'settings' }
];

/** @returns {(NavItem | NavGroup)[]} */
export function mobileNavForRole() {
	return navForRole();
}
