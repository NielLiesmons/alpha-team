<script>
	/**
	 * Manage email-to-publish allow-list (publish@domain) — explain + add/remove.
	 */
	import Modal from './Modal.svelte';
	import SheetTopbar from '@alpha/ui/SheetTopbar.svelte';
	import FieldShell from '@alpha/ui/FieldShell.svelte';
	import PrimaryButton from './PrimaryButton.svelte';
	import Trash from './icons/Trash.svelte';
	import { mailSettings, persistMailSettings } from '$lib/publications.svelte.js';
	import { mailDomain } from '$lib/space-host.js';
	import { t } from '$lib/i18n.svelte.js';

	/** @type {{ open?: boolean }} */
	let { open = $bindable(false) } = $props();

	let draft = $state('');
	let busy = $state(false);
	let err = $state('');

	const publishAddr = $derived(`publish@${mailDomain()}`);

	$effect(() => {
		if (!open) {
			draft = '';
			err = '';
			busy = false;
		}
	});

	function close() {
		open = false;
	}

	async function addPublisher() {
		const email = draft.trim().toLowerCase();
		if (!email || !email.includes('@') || busy) return;
		busy = true;
		err = '';
		try {
			const next = [...mailSettings.publishers];
			if (!next.some((p) => p.email === email)) {
				next.push({ email, name: '' });
			}
			await persistMailSettings({ publishers: next });
			draft = '';
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	/** @param {string} email */
	async function removePublisher(email) {
		if (busy) return;
		busy = true;
		err = '';
		try {
			const next = mailSettings.publishers.filter((p) => p.email !== email);
			await persistMailSettings({ publishers: next });
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}
</script>

<Modal bind:open label={t('aud.publishersModalTitle')}>
	<div class="sheet">
		<SheetTopbar
			title={t('aud.publishersModalTitle')}
			trailing="none"
			closeLabel={t('common.close')}
			onclose={close}
		/>
		<div class="body">
			<p class="hint">{t('aud.publishersHint', { addr: publishAddr })}</p>
			<p class="addr" aria-label={t('aud.publishAddrLabel')}>{publishAddr}</p>

			<form
				class="add"
				onsubmit={(e) => {
					e.preventDefault();
					void addPublisher();
				}}
			>
				<FieldShell>
					<input
						type="email"
						placeholder={t('aud.publisherPlaceholder')}
						bind:value={draft}
						disabled={busy}
						aria-label={t('aud.publisherPlaceholder')}
					/>
					<PrimaryButton type="submit" size="sm" disabled={busy || !draft.trim()}>
						{t('aud.addPublisher')}
					</PrimaryButton>
				</FieldShell>
			</form>

			{#if err}
				<p class="err" role="alert">{err}</p>
			{/if}

			{#if mailSettings.publishers.length === 0}
				<p class="empty">{t('aud.noPublishers')}</p>
			{:else}
				<ul class="list">
					{#each mailSettings.publishers as p (p.email)}
						<li class="row">
							<span class="email">{p.email}</span>
							<button
								type="button"
								class="icon-hit"
								aria-label={t('common.remove')}
								disabled={busy}
								onclick={() => void removePublisher(p.email)}
							>
								<Trash size={15} />
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</div>
</Modal>

<style>
	.sheet {
		display: flex;
		flex-direction: column;
		max-height: min(78vh, 640px);
		overflow: auto;
		box-sizing: border-box;
	}

	.body {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 4px 12px 16px;
		box-sizing: border-box;
	}

	.hint {
		margin: 0;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--fg-66);
	}

	.addr {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--fg);
		word-break: break-all;
	}

	.add {
		margin: 0;
	}

	.err {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--accent-3, var(--destructive, #c44));
	}

	.empty {
		margin: 4px 0 0;
		font-size: 0.8125rem;
		color: var(--fg-33);
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 40px;
		padding: 4px 0;
		box-sizing: border-box;
	}

	.email {
		flex: 1;
		min-width: 0;
		font-size: 0.875rem;
		font-weight: 400;
		color: var(--fg);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.icon-hit {
		flex-shrink: 0;
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--accent-3, var(--destructive, #c44));
		cursor: pointer;
	}

	.icon-hit:disabled {
		opacity: 0.4;
		cursor: default;
	}
</style>
