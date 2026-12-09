<script>
	/**
	 * Moderation comment row — UI mirrors Zapstore CommentCard / inbox activity:
	 * entity chip → vertical rail → profile pic + message bubble.
	 */
	import ProfilePic from '$lib/components/ProfilePic.svelte';
	import Reply from '$lib/components/icons/Reply.svelte';
	import { t } from '$lib/i18n.svelte.js';

	let {
		/** @type {any} */
		comment,
		busy = false,
		/** @type {(id: string) => void} */
		onApprove = () => {},
		/** @type {(id: string) => void} */
		onReject = () => {},
		/** @type {(id: string) => void} */
		onBan = () => {}
	} = $props();

	const authorName = $derived(
		comment?.author_display || comment?.author_name || comment?.author_email || '—'
	);
	const rootLabel = $derived(
		String(comment?.post_title || comment?.post_slug || comment?.path || t('web.comments')).trim()
	);
	const whenLabel = $derived.by(() => {
		const ts = comment?.created_at;
		if (!ts) return '';
		const d = new Date(ts);
		if (Number.isNaN(d.getTime())) return '';
		return d.toLocaleString(undefined, {
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	});
	const pending = $derived(String(comment?.status || '') === 'pending');
	const unread = $derived(pending);
</script>

<div class="comment-card">
	<div class="left-col">
		<div class="emoji-badge" aria-hidden="true">
			<span class="badge-glyph"><Reply size={14} /></span>
		</div>
		<div class="line-solid" aria-hidden="true"></div>
		<div class="avatar-wrap">
			<ProfilePic name={authorName} email={comment?.author_email || ''} size={28} />
		</div>
	</div>

	<div class="right-col">
		<div class="root-label-row">
			<div class="root-label-main">
				<span class="root-label">{rootLabel}</span>
			</div>
			{#if unread}
				<span class="inbox-unread-dot" aria-hidden="true"></span>
			{/if}
		</div>

		<div class="bubble">
			<div class="bubble-header">
				<span class="author-name">{authorName}</span>
				{#if whenLabel}
					<span class="when">{whenLabel}</span>
				{/if}
			</div>
			{#if comment?.body}
				<p class="bubble-content">{comment.body}</p>
			{/if}
			{#if comment?.status}
				<span class="status-chip">{comment.status}</span>
			{/if}
			<div class="acts">
				{#if comment?.status !== 'approved'}
					<button
						type="button"
						class="pill"
						disabled={busy}
						onclick={() => onApprove(comment.id)}>{t('pub.approve')}</button
					>
				{/if}
				<button
					type="button"
					class="pill"
					disabled={busy}
					onclick={() => onReject(comment.id)}>{t('pub.reject')}</button
				>
				<button
					type="button"
					class="pill danger"
					disabled={busy}
					onclick={() => onBan(comment.id)}>{t('pub.banEmail')}</button
				>
			</div>
		</div>
	</div>
</div>

<style>
	.comment-card {
		display: flex;
		gap: 8px;
		align-items: stretch;
		padding: 10px 0;
		box-sizing: border-box;
	}

	.left-col {
		display: flex;
		flex-direction: column;
		align-items: center;
		flex-shrink: 0;
		width: 36px;
	}

	.emoji-badge {
		width: 28px;
		height: 28px;
		border-radius: 6px;
		background: var(--fg-8);
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		color: var(--fg-66);
	}

	.badge-glyph {
		display: grid;
		place-items: center;
		line-height: 0;
	}

	.line-solid {
		width: 2px;
		flex: 1;
		min-height: 8px;
		background: var(--fg-16, var(--fg-8));
		margin: 4px 0;
	}

	.avatar-wrap {
		flex-shrink: 0;
		line-height: 0;
	}

	.right-col {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}

	.root-label-row {
		width: 100%;
		height: 28px;
		display: flex;
		align-items: center;
		min-width: 0;
		gap: 8px;
	}

	.root-label-main {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
	}

	.root-label {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--fg-66);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		min-width: 0;
	}

	.inbox-unread-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--accent-1, var(--accent));
		flex-shrink: 0;
		margin-left: auto;
	}

	.bubble {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px 12px;
		border-radius: 14px;
		background: var(--fg-4);
		box-sizing: border-box;
		min-width: 0;
	}

	.bubble-header {
		display: flex;
		align-items: baseline;
		gap: 8px;
		min-width: 0;
	}

	.author-name {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--fg);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.when {
		margin-left: auto;
		flex-shrink: 0;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
		padding-right: 2px;
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.bubble-content {
		margin: 0;
		font-size: 0.8125rem;
		font-weight: 500;
		line-height: 1.4;
		color: var(--fg-66);
		white-space: pre-wrap;
		display: -webkit-box;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.status-chip {
		align-self: flex-start;
		font-size: 0.6875rem;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--fg-33);
	}

	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 2px;
	}

	.pill {
		height: 28px;
		padding: 0 12px;
		border: 0;
		border-radius: 999px;
		background: var(--fg-8);
		color: var(--fg-66);
		font: inherit;
		font-size: 0.75rem;
		font-weight: 600;
		cursor: pointer;
	}

	.pill:hover:not(:disabled) {
		color: var(--fg);
	}

	.pill.danger {
		color: var(--accent-3, var(--destructive, var(--fg-66)));
	}

	.pill:disabled {
		opacity: 0.45;
		cursor: default;
	}
</style>
