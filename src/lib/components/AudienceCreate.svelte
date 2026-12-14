<script>
	/**
	 * New audience list — opened from Websites → Audiences list chrome (+).
	 */
	import CreateSheet from './CreateSheet.svelte';
	import PrimaryButton from './PrimaryButton.svelte';
	import FieldShell from '@alpha/ui/FieldShell.svelte';
	import { persistCreateAudience } from '$lib/publications.svelte.js';
	import { closeComposer, selectEntity, ui } from '$lib/workspace.svelte.js';
	import { t } from '$lib/i18n.svelte.js';

	let title = $state('');
	let busy = $state(false);
	let err = $state('');

	const open = $derived(ui.composer?.kind === 'audience');

	$effect(() => {
		if (!open) return;
		title = '';
		busy = false;
		err = '';
	});

	async function save() {
		const next = title.trim();
		if (!next || busy) return;
		busy = true;
		err = '';
		try {
			const a = await persistCreateAudience({ title: next });
			closeComposer();
			selectEntity('audience', a.id);
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}
</script>

<CreateSheet
	{open}
	label={t('create.audience')}
	onclose={() => {
		if (busy) return;
		closeComposer();
	}}
>
	<div class="body">
		<FieldShell>
			<input
				type="text"
				placeholder={t('aud.newListPlaceholder')}
				bind:value={title}
				disabled={busy}
				aria-label={t('aud.createList')}
				onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), void save())}
			/>
			<PrimaryButton size="sm" disabled={busy || !title.trim()} onclick={() => void save()}>
				{busy ? '…' : t('aud.createList')}
			</PrimaryButton>
		</FieldShell>
		{#if err}
			<p class="err" role="alert">{err}</p>
		{/if}
	</div>
</CreateSheet>

<style>
	.body {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 4px 12px 16px;
		box-sizing: border-box;
	}

	.err {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--accent-3, var(--destructive, #c44));
	}
</style>
