<script>
	/**
	 * Website Publications list — Tasks-style eyebrow groups + one-row cards.
	 * Groups: PLANNED / DRAFTS / PUBLISHED. Top-bar filter = content type only.
	 */
	import { onMount } from 'svelte';
	import FeedEmpty from '$lib/components/FeedEmpty.svelte';
	import FeedSkeleton from '$lib/components/FeedSkeleton.svelte';
	import DropdownMenu from '$lib/components/DropdownMenu.svelte';
	import MoreDots from '$lib/components/icons/MoreDots.svelte';
	import Pin from '$lib/components/icons/Pin.svelte';
	import PubKind from '$lib/components/icons/PubKind.svelte';
	import {
		buildPubsFeed,
		campaigns,
		persistDeleteCampaign,
		persistDeletePost,
		persistPinnedPost,
		pinnedSlug,
		pubsUi,
		refreshPublications
	} from '$lib/publications.svelte.js';
	import { getAdminToken } from '$lib/mail-api.js';
	import { clearSelection, openComposer, selectEntity, ui } from '$lib/workspace.svelte.js';
	import { locale, t } from '$lib/i18n.svelte.js';

	let actionBusy = $state(false);
	let menuOpen = $state(false);
	/** @type {HTMLElement | null} */
	let menuAnchor = $state(null);
	/** @type {ReturnType<typeof buildPubsFeed>[number] | null} */
	let menuItem = $state(null);

	onMount(() => {
		void refreshPublications();
	});

	/** Content-type filter from list top bar (all | blog | post | event). */
	const kindFilter = $derived(ui.listFilter || 'all');
	const feed = $derived(buildPubsFeed());

	/**
	 * @param {ReturnType<typeof buildPubsFeed>[number]} item
	 * @returns {'planned' | 'drafts' | 'published'}
	 */
	function statusGroup(item) {
		const st = String(item.status || '').toLowerCase();
		if (st === 'scheduled') return 'planned';
		/* Site posts with a future publish date sit under PLANNED. */
		if (st === 'published' && item.when) {
			const t = Date.parse(String(item.when));
			if (Number.isFinite(t) && t > Date.now()) return 'planned';
		}
		if (st === 'sent' || st === 'published') return 'published';
		/* draft | failed | sending | anything else unpublished */
		return 'drafts';
	}

	const GROUP_ORDER = /** @type {const} */ (['planned', 'drafts', 'published']);
	/** @type {Record<string, string>} */
	const GROUP_LABEL_KEYS = {
		planned: 'pub.groupPlanned',
		drafts: 'pub.groupDrafts',
		published: 'pub.groupPublished'
	};

	const groups = $derived.by(() => {
		locale.value;
		const f = kindFilter;
		const sorted = feed.filter((x) => {
			if (f === 'blog') return x.bucket === 'blog' || x.bucket === 'letter';
			if (f === 'post') return x.bucket === 'post';
			if (f === 'event') return x.bucket === 'event';
			return true;
		});
		/** @type {Map<string, typeof sorted>} */
		const map = new Map();
		for (const item of sorted) {
			const key = statusGroup(item);
			if (!map.has(key)) map.set(key, []);
			map.get(key)?.push(item);
		}
		return GROUP_ORDER.filter((key) => (map.get(key)?.length ?? 0) > 0).map((key) => ({
			key,
			label: t(GROUP_LABEL_KEYS[key]),
			items: map.get(key) || []
		}));
	});

	/** @param {ReturnType<typeof buildPubsFeed>[number]} item */
	function selectionId(item) {
		if (item.source === 'campaign') return item.id;
		if (item.slug) return `post:${item.slug}`;
		return '';
	}

	/** @param {ReturnType<typeof buildPubsFeed>[number]} item */
	function isOn(item) {
		if (ui.selection?.kind !== 'newsletter') return false;
		return ui.selection.id === selectionId(item);
	}

	/** @param {ReturnType<typeof buildPubsFeed>[number]} item */
	function openItem(item) {
		const id = selectionId(item);
		if (id) selectEntity('newsletter', id);
		else if (item.siteUrl) window.open(item.siteUrl, '_blank', 'noopener,noreferrer');
	}

	/** @param {ReturnType<typeof buildPubsFeed>[number]} item */
	function editItem(item) {
		const id = selectionId(item);
		if (id) openComposer('newsletter', id);
	}

	/** @param {MouseEvent} e @param {ReturnType<typeof buildPubsFeed>[number]} item */
	function openRowMenu(e, item) {
		e.preventDefault();
		e.stopPropagation();
		menuAnchor = /** @type {HTMLElement} */ (e.currentTarget);
		menuItem = item;
		menuOpen = true;
	}

	function closeRowMenu() {
		menuOpen = false;
		menuItem = null;
	}

	/** @param {ReturnType<typeof buildPubsFeed>[number]} item */
	async function deleteItem(item) {
		const label = item.title || t('common.untitled');
		if (!confirm(t('pub.deleteConfirm', { label }))) return;
		actionBusy = true;
		try {
			if (item.source === 'campaign') {
				await persistDeleteCampaign(item.id);
				if (ui.selection?.kind === 'newsletter' && ui.selection.id === item.id) clearSelection();
			} else if (item.slug) {
				await persistDeletePost(item.slug);
				if (
					ui.selection?.kind === 'newsletter' &&
					String(ui.selection.id) === `post:${item.slug}`
				) {
					clearSelection();
				}
			}
		} catch (e) {
			alert(e instanceof Error ? e.message : String(e));
		} finally {
			actionBusy = false;
		}
	}

	/** @param {ReturnType<typeof buildPubsFeed>[number]} item */
	async function togglePinItem(item) {
		const slug = item.slug ? String(item.slug) : '';
		if (!slug) return;
		actionBusy = true;
		try {
			const next = pinnedSlug.value === slug ? null : slug;
			await persistPinnedPost(next);
		} catch (e) {
			alert(e instanceof Error ? e.message : String(e));
		} finally {
			actionBusy = false;
		}
	}

	const menuItems = $derived.by(() => {
		locale.value;
		const item = menuItem;
		if (!item) return [];
		/** @type {{ id?: string, label: string, danger?: boolean, disabled?: boolean, icon?: import('svelte').Component<any>, onclick?: () => void }[]} */
		const items = [
			{
				id: 'edit',
				label: t('common.edit'),
				onclick: () => {
					closeRowMenu();
					editItem(item);
				}
			}
		];
		if (item.slug) {
			const isPinned = pinnedSlug.value === item.slug;
			items.push({
				id: 'pin',
				label: isPinned ? t('pub.unpinFromSite') : t('pub.pinToSite'),
				icon: Pin,
				disabled: actionBusy,
				onclick: () => {
					closeRowMenu();
					void togglePinItem(item);
				}
			});
		}
		items.push({
			id: 'delete',
			label: t('common.delete'),
			danger: true,
			disabled: actionBusy,
			onclick: () => {
				closeRowMenu();
				void deleteItem(item);
			}
		});
		return items;
	});
</script>

<div class="pubs-feed">
	{#if !getAdminToken()}
		<p class="banner">{t('pub.addToken')}</p>
	{:else if pubsUi.error}
		<p class="banner" role="alert">
			{pubsUi.error}
			<button type="button" class="linkish" onclick={() => refreshPublications()}
				>{t('common.retry')}</button
			>
		</p>
	{:else if pubsUi.loading && campaigns.length === 0 && feed.length === 0}
		<FeedSkeleton rows={8} />
	{:else if feed.length === 0}
		<FeedEmpty title={t('pub.emptyTitle')} body={t('pub.emptyBody')} />
	{:else if groups.length === 0}
		<FeedEmpty title={t('pub.emptyFilter')} body={t('pub.emptyFilterBody')} />
	{:else}
		{#each groups as group (group.key)}
			<div class="task-group-header">
				<span class="eyebrow-label-xs">{group.label}</span>
				<span class="task-group-count">{group.items.length}</span>
				<button
					type="button"
					class="task-group-add-btn"
					aria-label="{t('create.newsletter')}: {group.label}"
					onclick={() => openComposer('newsletter')}
				>
					<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
						<path
							d="M6 1v10M1 6h10"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
						/>
					</svg>
				</button>
			</div>
			<div class="card-stack">
				{#each group.items as item (item.key)}
					<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role a11y_click_events_have_key_events -->
					<article
						class="pub-card"
						class:selected={isOn(item)}
						role="button"
						tabindex="0"
						aria-current={isOn(item) ? 'true' : undefined}
						onclick={() => openItem(item)}
						onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), openItem(item))}
					>
						<div class="row-main">
							<span class="kind-col" aria-hidden="true">
								<PubKind kind={item.bucket} size={18} />
							</span>
							<span class="pub-title">{item.title || t('common.untitled')}</span>
							{#if item.pinned}
								<span class="pin-mark" title={t('pub.pinnedOnSite')} aria-label={t('pub.pinnedOnSite')}>
									<Pin size={13} />
								</span>
							{/if}
							<button
								type="button"
								class="more"
								aria-label={t('common.more')}
								aria-expanded={menuOpen && menuItem?.key === item.key}
								onclick={(e) => openRowMenu(e, item)}
							>
								<MoreDots size={14} />
							</button>
						</div>
					</article>
				{/each}
			</div>
		{/each}
	{/if}
</div>

<DropdownMenu
	open={menuOpen}
	anchor={menuAnchor}
	placement="below"
	align="end"
	width={180}
	items={menuItems}
	onclose={closeRowMenu}
/>

<style>
	.pubs-feed {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		box-sizing: border-box;
	}

	.banner {
		margin: 0;
		padding: 10px 16px;
		font-size: 0.8125rem;
		color: var(--fg-66);
		line-height: 1.4;
	}

	.linkish {
		margin-left: 8px;
		border: 0;
		background: none;
		cursor: pointer;
		font: inherit;
		font-weight: 600;
		color: var(--fg);
		text-decoration: underline;
	}

	.task-group-header {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0 10px;
		padding: 6px 10px;
		border: 0;
		border-radius: 10px;
		background: var(--fg-4);
		width: auto;
		box-sizing: border-box;
	}

	@media (max-width: 767px) {
		.task-group-header {
			margin: 0 14px;
		}
	}

	.eyebrow-label-xs {
		font-size: var(--eyebrow-size, 0.6875rem);
		font-weight: var(--eyebrow-weight, 600);
		letter-spacing: var(--eyebrow-tracking, 0.24em);
		text-transform: uppercase;
		color: var(--eyebrow-color, var(--fg-33));
	}

	.task-group-count {
		font-family: 'Inter', var(--font), system-ui, sans-serif;
		font-size: 0.6875rem;
		font-weight: 500;
		font-variant-numeric: lining-nums;
		font-feature-settings: 'lnum' 1, 'tnum' 0, 'onum' 0;
		color: var(--fg-33);
	}

	.task-group-add-btn {
		margin-left: auto;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
		border-radius: 6px;
		background: transparent;
		border: none;
		color: var(--fg-33);
		cursor: pointer;
		flex-shrink: 0;
		padding: 0;
	}

	.task-group-add-btn:hover,
	.task-group-add-btn:active {
		background: transparent;
		color: var(--fg-66);
	}

	.card-stack {
		display: flex;
		flex-direction: column;
		gap: 0;
		padding: 4px 6px 10px;
		box-sizing: border-box;
	}

	.pub-card {
		display: flex;
		flex-direction: column;
		gap: 0;
		padding: 10px;
		border: 0;
		background: transparent;
		border-radius: 12px;
		cursor: pointer;
		outline: none;
		position: relative;
		z-index: 1;
	}

	.pub-card:hover,
	.pub-card:focus-visible,
	.pub-card.selected {
		background: var(--fg-4);
	}

	.row-main {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 24px;
	}

	.kind-col {
		width: 24px;
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--fg-66);
	}

	.pub-title {
		flex: 1;
		min-width: 0;
		font-size: 0.9375rem;
		font-weight: 500;
		color: var(--white, var(--fg));
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.pin-mark {
		flex-shrink: 0;
		display: grid;
		place-items: center;
		color: var(--fg-66);
	}

	.more {
		flex-shrink: 0;
		width: 28px;
		height: 28px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--fg-66);
		cursor: pointer;
		padding: 0;
	}

	.more:hover {
		color: var(--fg);
		background: var(--fg-8);
	}
</style>
