<script>
	/**
	 * Website Content list — pages / surfaces from the project content schema.
	 */
	import { onMount } from 'svelte';
	import FeedEmpty from '$lib/components/FeedEmpty.svelte';
	import FeedSkeleton from '$lib/components/FeedSkeleton.svelte';
	import { contentUi, localizedLabel, refreshContent } from '$lib/content.svelte.js';
	import { getAdminToken } from '$lib/mail-api.js';
	import { selectEntity, ui } from '$lib/workspace.svelte.js';
	import { locale, t } from '$lib/i18n.svelte.js';

	onMount(() => {
		void refreshContent();
	});

	const pages = $derived(contentUi.pages);

	/** @param {string} pageId */
	function isOn(pageId) {
		return ui.selection?.kind === 'content-page' && ui.selection.id === pageId;
	}

	/** @param {string} pageId */
	function openPage(pageId) {
		selectEntity('content-page', pageId);
	}

	/**
	 * @param {import('$lib/content.svelte.js').ContentPageDef} page
	 */
	function fieldCount(page) {
		return Array.isArray(page.fields) ? page.fields.length : 0;
	}
</script>

<div class="content-feed">
	{#if contentUi.error}
		<p class="banner" role="alert">
			{contentUi.error}
			<button type="button" class="linkish" onclick={() => refreshContent()}>{t('common.retry')}</button>
		</p>
	{:else if contentUi.loading && pages.length === 0}
		<FeedSkeleton rows={6} />
	{:else if pages.length === 0}
		<FeedEmpty title={t('content.emptyTitle')} body={t('content.emptyBody')} />
	{:else}
		<div class="task-group-header">
			<span class="eyebrow-label-xs">{t('content.pages')}</span>
			<span class="task-group-count">{pages.length}</span>
		</div>
		<div class="card-stack">
			{#each pages as page (page.id)}
				<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role a11y_click_events_have_key_events -->
				<article
					class="pub-card"
					class:selected={isOn(page.id)}
					role="button"
					tabindex="0"
					aria-current={isOn(page.id) ? 'true' : undefined}
					onclick={() => openPage(page.id)}
					onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), openPage(page.id))}
				>
					<div class="row-main">
						<span class="pub-title">{localizedLabel(page.label, locale.value) || page.id}</span>
						<span class="pub-meta">
							{t('content.fieldCount', { n: fieldCount(page) })}
						</span>
					</div>
					{#if page.path}
						<span class="pub-path">{page.path}</span>
					{/if}
				</article>
			{/each}
		</div>
	{/if}
	{#if !getAdminToken() && pages.length > 0}
		<p class="banner muted">{t('content.needToken')}</p>
	{/if}
</div>

<style>
	.content-feed {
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

	.banner.muted {
		color: var(--fg-33);
	}

	.linkish {
		margin-left: 8px;
		border: 0;
		background: none;
		color: var(--fg);
		text-decoration: underline;
		cursor: pointer;
		font: inherit;
	}

	.task-group-header {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 16px 6px;
		box-sizing: border-box;
	}

	.task-group-count {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
		padding-right: 2px;
	}

	.card-stack {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 0 8px 16px;
		box-sizing: border-box;
	}

	.pub-card {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 10px 12px;
		border-radius: 12px;
		cursor: pointer;
		box-sizing: border-box;
	}

	.pub-card.selected {
		background: var(--fg-4);
	}

	.row-main {
		display: flex;
		align-items: baseline;
		gap: 10px;
		min-width: 0;
	}

	.pub-title {
		flex: 1;
		min-width: 0;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--fg);
		line-height: 1.35;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.pub-meta {
		flex-shrink: 0;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
		padding-right: 2px;
	}

	.pub-path {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
		line-height: 1.3;
		padding-left: 0;
	}
</style>
