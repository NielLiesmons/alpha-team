<script>
	/**
	 * Websites list column.
	 * Dashboard = full-width insights (wideList). Publications / Content / Audiences
	 * use a 2nd-column feed; Shop still detail-only for now.
	 *
	 * Scroll chrome matches Photos / Tasks: one `.feed` scrollport (top pad under
	 * list-top fade) + sibling `alpha-content-bottom-fade` (ADR §3f).
	 *
	 * Sub-routes (`/website/publications`, …) keep this layout mounted; path picks the surface.
	 */
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import WebsiteActivity from '$lib/components/WebsiteActivity.svelte';
	import PublicationsFeed from '$lib/components/PublicationsFeed.svelte';
	import ContentFeed from '$lib/components/ContentFeed.svelte';
	import AudiencesFeed from '$lib/components/AudiencesFeed.svelte';
	import { refreshContent } from '$lib/content.svelte.js';
	import { refreshAudiences, refreshPublications } from '$lib/publications.svelte.js';
	import { activeWebsite } from '$lib/sections.js';
	import { websiteSurfaceFromPath } from '$lib/section-routes.js';
	import { selectEntity, ui } from '$lib/workspace.svelte.js';
	import { t } from '$lib/i18n.svelte.js';

	/** @type {{ children?: import('svelte').Snippet }} */
	let { children } = $props();

	const site = $derived(activeWebsite());
	const childId = $derived(
		ui.selection?.kind === 'pubs'
			? String(ui.selection.id || 'dashboard')
			: ui.selection?.kind === 'newsletter' || ui.selection?.kind === 'welcome'
				? 'hub'
				: ui.selection?.kind === 'content-page'
					? 'content'
					: ui.selection?.kind === 'audience'
						? 'audiences'
						: 'dashboard'
	);
	const isDashboard = $derived(childId === 'dashboard');
	const isPubs = $derived(childId === 'hub');
	const isContent = $derived(childId === 'content');
	const isAudiences = $derived(childId === 'audiences');

	/* Path is the source of truth for the Website surface. */
	$effect(() => {
		const surface = websiteSurfaceFromPath($page.url.pathname);
		if (!surface) return;
		const sel = ui.selection;
		if (surface === 'hub' && (sel?.kind === 'newsletter' || sel?.kind === 'welcome')) return;
		if (surface === 'content' && sel?.kind === 'content-page') return;
		if (surface === 'audiences' && sel?.kind === 'audience') return;
		if (sel?.kind === 'pubs' && String(sel.id || '') === surface) return;
		selectEntity('pubs', surface);
	});

	onMount(() => {
		void refreshPublications();
		void refreshContent();
		void refreshAudiences().catch(() => {});
	});
</script>

<svelte:head><title>{site?.host || t('nav.website')}</title></svelte:head>

{#if isDashboard}
	<div class="dash-host" aria-label={t('nav.dashboard')}>
		<div class="feed dash">
			<WebsiteActivity />
		</div>
		<div class="alpha-content-bottom-fade" aria-hidden="true"></div>
	</div>
{:else if isPubs}
	<nav class="feed" aria-label={t('nav.publications')}>
		<PublicationsFeed />
	</nav>
{:else if isContent}
	<nav class="feed" aria-label={t('nav.content')}>
		<ContentFeed />
	</nav>
{:else if isAudiences}
	<nav class="feed" aria-label={t('nav.audiences')}>
		<AudiencesFeed />
	</nav>
{:else}
	<div class="quiet feed" aria-hidden="true"></div>
{/if}

{@render children?.()}

<style>
	.dash-host {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		/* Match list-top chrome fade fill (ADR §3f) */
		--content-edge-fade: var(--chrome-fade, var(--bg));
		--comments-fab-clearance: 0px;
		box-sizing: border-box;
	}

	.dash {
		/* Vertical pad from app.css `.feed` + --feed-pad-*; no nested scrollport */
		padding-left: 0;
		padding-right: 0;
		min-height: 0;
	}

	.feed {
		flex: 1;
		min-height: 0;
		overflow: auto;
	}

	.quiet {
		/* Detail column owns Audiences / Content / Shop panels. */
		min-height: 0;
	}
</style>
