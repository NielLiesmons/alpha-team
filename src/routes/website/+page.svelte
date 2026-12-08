<script>
	/**
	 * Websites list column.
	 * Dashboard = full-width insights (wideList). Publications list stays in the
	 * middle column; Audiences / Content / Shop live in the detail column.
	 */
	import { onMount } from 'svelte';
	import WebsiteActivity from '$lib/components/WebsiteActivity.svelte';
	import PublicationsFeed from '$lib/components/PublicationsFeed.svelte';
	import { refreshPublications } from '$lib/publications.svelte.js';
	import { activeWebsite } from '$lib/sections.js';
	import { selectEntity, ui } from '$lib/workspace.svelte.js';
	import { t } from '$lib/i18n.svelte.js';

	const site = $derived(activeWebsite());
	const childId = $derived(
		ui.selection?.kind === 'pubs'
			? String(ui.selection.id || 'dashboard')
			: ui.selection?.kind === 'newsletter' || ui.selection?.kind === 'welcome'
				? 'hub'
				: 'dashboard'
	);
	const isDashboard = $derived(childId === 'dashboard');
	const isPubs = $derived(childId === 'hub');

	onMount(() => {
		void refreshPublications();
		if (!ui.selection || ui.selection.kind !== 'pubs') {
			selectEntity('pubs', 'dashboard');
		}
	});
</script>

<svelte:head><title>{site?.host || t('nav.website')}</title></svelte:head>

{#if isDashboard}
	<div class="dash" aria-label={t('nav.dashboard')}>
		<WebsiteActivity />
	</div>
{:else if isPubs}
	<nav class="feed" aria-label={t('nav.publications')}>
		<PublicationsFeed />
	</nav>
{:else}
	<div class="quiet feed" aria-hidden="true"></div>
{/if}

<style>
	.dash {
		flex: 1;
		min-height: 0;
		overflow: auto;
		padding: 12px 16px 28px;
		box-sizing: border-box;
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
