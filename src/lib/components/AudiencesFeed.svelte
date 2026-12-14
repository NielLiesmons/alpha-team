<script>
	/**
	 * Website Audiences list — check (default) + title + bare count.
	 * Create via list chrome (+) → AudienceCreate sheet.
	 */
	import { onMount } from 'svelte';
	import Check from '@alpha/ui/icons/Check.svelte';
	import FeedEmpty from '$lib/components/FeedEmpty.svelte';
	import FeedSkeleton from '$lib/components/FeedSkeleton.svelte';
	import { audiences, pubsUi, refreshAudiences } from '$lib/publications.svelte.js';
	import { getAdminToken } from '$lib/mail-api.js';
	import { selectEntity, ui } from '$lib/workspace.svelte.js';
	import { t } from '$lib/i18n.svelte.js';

	onMount(() => {
		if (!audiences.length) void refreshAudiences().catch(() => {});
	});

	/** @param {string} id */
	function isOn(id) {
		return ui.selection?.kind === 'audience' && ui.selection.id === id;
	}

	/** @param {string} id */
	function openAudience(id) {
		selectEntity('audience', id);
	}
</script>

<div class="aud-feed">
	{#if !getAdminToken()}
		<p class="banner">{t('aud.needToken')}</p>
	{:else if pubsUi.error && audiences.length === 0}
		<p class="banner" role="alert">
			{pubsUi.error}
			<button type="button" class="linkish" onclick={() => refreshAudiences()}>{t('common.retry')}</button>
		</p>
	{:else if pubsUi.loading && audiences.length === 0}
		<FeedSkeleton rows={6} />
	{:else if audiences.length === 0}
		<FeedEmpty title={t('aud.emptyTitle')} body={t('aud.emptyBody')} />
	{:else}
		<div class="card-stack">
			{#each audiences as a (a.id)}
				<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role a11y_click_events_have_key_events -->
				<article
					class="pub-card"
					class:selected={isOn(a.id)}
					role="button"
					tabindex="0"
					aria-current={isOn(a.id) ? 'true' : undefined}
					onclick={() => openAudience(a.id)}
					onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), openAudience(a.id))}
				>
					<div class="row-main">
						{#if a.is_default}
							<span class="check" aria-hidden="true">
								<Check size={16} strokeWidth={4} />
							</span>
						{/if}
						<span class="pub-title">{a.title || t('common.untitled')}</span>
						<span class="pub-meta">{a.member_count ?? 0}</span>
					</div>
				</article>
			{/each}
		</div>
	{/if}
</div>

<style>
	.aud-feed {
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
		color: var(--fg);
		text-decoration: underline;
		cursor: pointer;
		font: inherit;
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
		box-sizing: border-box;
	}

	.pub-card:hover,
	.pub-card:focus-visible,
	.pub-card.selected {
		background: var(--fg-4);
	}

	.row-main {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 24px;
	}

	.check {
		flex-shrink: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		line-height: 0;
		color: var(--accent-1, #5a58fe);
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
		line-height: 1.3;
		padding-right: 2px;
	}
</style>
