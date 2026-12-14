<script>
	/**
	 * Website Audiences list — one-row cards (title + member count). Detail in column 3.
	 */
	import { onMount } from 'svelte';
	import FeedEmpty from '$lib/components/FeedEmpty.svelte';
	import FeedSkeleton from '$lib/components/FeedSkeleton.svelte';
	import PrimaryButton from '$lib/components/PrimaryButton.svelte';
	import {
		audiences,
		persistCreateAudience,
		pubsUi,
		refreshAudiences
	} from '$lib/publications.svelte.js';
	import { getAdminToken } from '$lib/mail-api.js';
	import { selectEntity, ui } from '$lib/workspace.svelte.js';
	import { t } from '$lib/i18n.svelte.js';

	let newTitle = $state('');
	let busy = $state(false);
	let createErr = $state('');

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

	async function createList() {
		const title = newTitle.trim();
		if (!title || busy) return;
		busy = true;
		createErr = '';
		try {
			const a = await persistCreateAudience({ title });
			newTitle = '';
			selectEntity('audience', a.id);
		} catch (e) {
			createErr = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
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
	{:else}
		<form
			class="new-list"
			onsubmit={(e) => {
				e.preventDefault();
				void createList();
			}}
		>
			<div class="field-shell">
				<input
					type="text"
					placeholder={t('aud.newListPlaceholder')}
					bind:value={newTitle}
					disabled={busy}
					aria-label={t('aud.createList')}
				/>
				<PrimaryButton type="submit" size="sm" disabled={busy || !newTitle.trim()}>
					{t('aud.createList')}
				</PrimaryButton>
			</div>
		</form>
		{#if createErr}
			<p class="banner" role="alert">{createErr}</p>
		{/if}

		{#if audiences.length === 0}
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
							<span class="pub-title">
								{a.title || t('common.untitled')}
								{#if a.is_default}
									<span class="badge">{t('aud.default')}</span>
								{/if}
							</span>
							<span class="pub-meta">
								{t('aud.memberCount', { n: String(a.member_count ?? 0) })}
							</span>
						</div>
					</article>
				{/each}
			</div>
		{/if}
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

	.new-list {
		padding: 8px 12px 4px;
		box-sizing: border-box;
	}

	/* Canonical: CTA lives inside the field shell (Subscribe / invite / Bley contact) */
	.field-shell {
		display: flex;
		align-items: center;
		gap: 4px;
		min-height: 2.75rem;
		padding: 4px;
		box-sizing: border-box;
		border-radius: 999px;
		border: 1px solid var(--fg-8);
		background: color-mix(in srgb, var(--fg) 4%, transparent);
	}

	.field-shell:focus-within {
		border-color: var(--fg-16);
	}

	.field-shell input {
		flex: 1;
		min-width: 0;
		height: 2.5rem;
		margin: 0;
		padding: 0 0.75rem;
		border: 0;
		border-radius: 0;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 500;
		outline: none;
		box-sizing: border-box;
	}

	.field-shell input::placeholder {
		color: var(--fg-33);
		font-weight: 500;
	}

	.field-shell :global(.alpha-btn),
	.field-shell :global(.btn) {
		flex-shrink: 0;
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
		gap: 12px;
		min-height: 24px;
	}

	.pub-title {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--fg);
		line-height: 1.35;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.badge {
		flex-shrink: 0;
		font-size: 0.625rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--fg-33);
		background: var(--fg-8);
		border-radius: 999px;
		padding: 2px 8px;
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
