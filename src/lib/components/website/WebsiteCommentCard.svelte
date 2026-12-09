<script>
	/**
	 * Moderation comment — Zapstore CommentCard rail + Team chat bubble chrome.
	 * Chip → (dotted if reply) → solid line → pfp; quote inside bubble; hover action rail.
	 */
	import ProfilePic from '$lib/components/ProfilePic.svelte';
	import Trash from '$lib/components/icons/Trash.svelte';
	import PubKind from '$lib/components/icons/PubKind.svelte';
	import { publicPosts, moderationComments } from '$lib/publications.svelte.js';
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

	const parent = $derived.by(() => {
		const pid = comment?.parent_id;
		if (!pid) return null;
		return moderationComments.find((c) => c.id === pid) || null;
	});
	const isReply = $derived(Boolean(comment?.parent_id));

	const postMeta = $derived.by(() => {
		const slug = String(comment?.post_slug || '').trim();
		if (!slug) return null;
		return publicPosts.find((p) => p.slug === slug || p.id === slug) || null;
	});

	const pubKind = $derived.by(() => {
		const k = String(postMeta?.kind || comment?.post_kind || 'post').toLowerCase();
		if (k === 'letter' || k === 'blog') return 'blog';
		if (k === 'event') return 'event';
		if (k === 'moment') return 'moment';
		return 'post';
	});

	const rootLabel = $derived(
		String(
			postMeta?.title || comment?.post_title || comment?.post_slug || t('web.comments')
		).trim()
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

	const parentName = $derived(
		parent?.author_display || parent?.author_name || parent?.author_email || '—'
	);
	const parentPreview = $derived.by(() => {
		const raw = String(parent?.body || '')
			.replace(/\s+/g, ' ')
			.trim();
		if (raw.length <= 100) return raw;
		return `${raw.slice(0, 100).trim()}…`;
	});

	const pending = $derived(String(comment?.status || '') === 'pending');
</script>

<div class="comment-card desktop-bubble-actions-target">
	<div class="left-col">
		<div class="emoji-badge" aria-hidden="true">
			<PubKind kind={pubKind} size={14} />
		</div>
		{#if isReply}
			<div class="line-dotted" aria-hidden="true"></div>
		{/if}
		<div class="line-solid" aria-hidden="true"></div>
		<div class="avatar-wrap">
			<ProfilePic name={authorName} email={comment?.author_email || ''} size={28} />
		</div>
	</div>

	<div class="right-col">
		<div class="root-label-row">
			<span class="root-label">{rootLabel}</span>
			{#if pending}
				<span class="inbox-unread-dot" aria-hidden="true"></span>
			{/if}
		</div>

		<div class="bubble-with-rail">
			<div class="bubble" class:bubble--quoted={isReply && parent}>
				<div class="bubble-header">
					<span class="author-name">{authorName}</span>
					{#if whenLabel}
						<span class="when">{whenLabel}</span>
					{/if}
				</div>

				{#if isReply}
					<div class="quote-wrap">
						{#if parent}
							<div class="quoted-message">
								<div class="quoted-bar" aria-hidden="true"></div>
								<div class="quoted-body">
									<span class="quoted-name">{parentName}</span>
									<span class="quoted-content">{parentPreview || '…'}</span>
								</div>
							</div>
						{:else}
							<div class="quoted-message muted">
								<div class="quoted-bar" aria-hidden="true"></div>
								<div class="quoted-body">
									<span class="quoted-content">{t('web.parentMissing')}</span>
								</div>
							</div>
						{/if}
					</div>
				{/if}

				{#if comment?.body}
					<p class="bubble-content">{comment.body}</p>
				{/if}
			</div>

			<div class="action-rail" role="group" aria-label={t('web.commentActions')}>
				{#if comment?.status !== 'approved'}
					<button
						type="button"
						class="rail-btn approve"
						disabled={busy}
						aria-label={t('pub.approve')}
						onclick={() => onApprove(comment.id)}
					>
						<span class="rail-label">{t('pub.approve')}</span>
					</button>
				{/if}
				<button
					type="button"
					class="rail-btn"
					disabled={busy}
					aria-label={t('pub.reject')}
					onclick={() => onReject(comment.id)}
				>
					<span class="rail-label">{t('pub.reject')}</span>
				</button>
				<button
					type="button"
					class="rail-btn danger"
					disabled={busy}
					aria-label={t('pub.banEmail')}
					onclick={() => onBan(comment.id)}
				>
					<span class="rail-ico"><Trash size={14} /></span>
				</button>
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

	/* Zero gap: badge → line → pfp (Zapstore CommentCard) */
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
		margin: 0;
		padding: 0;
	}

	.line-dotted {
		width: 2px;
		flex: 1 1 auto;
		min-height: 6px;
		margin: 0;
		background: repeating-linear-gradient(
			to bottom,
			var(--fg-16, var(--fg-8)) 0px,
			var(--fg-16, var(--fg-8)) 6px,
			transparent 6px,
			transparent 10px
		);
	}

	.line-solid {
		width: 2px;
		flex: 1 1 auto;
		min-height: 6px;
		margin: 0;
		background: var(--fg-16, var(--fg-8));
	}

	.avatar-wrap {
		flex-shrink: 0;
		line-height: 0;
		margin: 0;
		padding: 0;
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

	.root-label {
		flex: 1;
		min-width: 0;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--fg-66);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.inbox-unread-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--accent-1, var(--accent));
		flex-shrink: 0;
	}

	.bubble-with-rail {
		display: flex;
		align-items: flex-end;
		align-self: flex-start;
		gap: 8px;
		width: fit-content;
		max-width: 100%;
		min-width: 0;
	}

	/* Team chat bubble surface */
	.bubble {
		position: relative;
		z-index: 0;
		width: fit-content;
		max-width: min(85vw, 100%);
		min-width: 200px;
		padding: 6px 0 7px;
		border: 0;
		border-radius: 16px 16px 16px 4px;
		background: var(--bubble-bg, color-mix(in srgb, var(--fg) 12%, transparent));
		box-sizing: border-box;
	}

	.bubble--quoted {
		min-width: min(260px, 100%);
	}

	.bubble-header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 2px;
		padding: 1px 11px 0;
	}

	.author-name {
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--fg);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.when {
		flex-shrink: 0;
		font-size: 0.6875rem;
		font-weight: 500;
		color: var(--fg-33);
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.quote-wrap {
		padding: 0 8px 6px;
	}

	.quoted-message {
		display: flex;
		gap: 8px;
		min-width: 0;
		padding: 6px 8px;
		border-radius: 10px;
		background: color-mix(in srgb, var(--fg) 6%, transparent);
		box-sizing: border-box;
	}

	.quoted-message.muted {
		opacity: 0.72;
	}

	.quoted-bar {
		width: 3px;
		border-radius: 999px;
		flex-shrink: 0;
		background: var(--accent-1, var(--fg-33));
		align-self: stretch;
		min-height: 1.5rem;
	}

	.quoted-body {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.quoted-name {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--accent-1, var(--fg));
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.quoted-content {
		font-size: 0.75rem;
		font-weight: 500;
		line-height: 1.35;
		color: var(--fg-66);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.bubble-content {
		margin: 0;
		padding: 0 11px;
		font-size: 0.9375rem;
		font-weight: 500;
		line-height: 1.4;
		color: var(--fg-83, var(--fg));
		white-space: pre-wrap;
		word-break: break-word;
		display: -webkit-box;
		-webkit-line-clamp: 6;
		line-clamp: 6;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.action-rail {
		display: none;
		flex-shrink: 0;
		flex-direction: row;
		align-items: center;
		gap: 6px;
		height: 28px;
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.15s ease;
	}

	.rail-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 4px;
		min-width: 28px;
		height: 28px;
		padding: 0 10px;
		margin: 0;
		border: none;
		border-radius: 999px;
		background: var(--fg-8);
		color: var(--fg-33);
		cursor: pointer;
		flex-shrink: 0;
		font: inherit;
		font-size: 0.6875rem;
		font-weight: 600;
	}

	.rail-btn.approve {
		color: var(--fg-66);
	}

	.rail-btn.danger {
		padding: 0;
		width: 28px;
		color: var(--accent-3, var(--destructive, var(--fg-66)));
	}

	.rail-btn:hover:not(:disabled) {
		background: color-mix(in srgb, var(--fg) 14%, transparent);
		color: var(--fg-66);
	}

	.rail-btn.danger:hover:not(:disabled) {
		color: var(--accent-3, var(--destructive));
	}

	.rail-btn:disabled {
		opacity: 0.45;
		cursor: default;
	}

	.rail-ico {
		display: grid;
		place-items: center;
		line-height: 0;
	}

	@media (hover: hover) and (pointer: fine) {
		.action-rail {
			display: flex;
		}

		.desktop-bubble-actions-target:hover .action-rail,
		.desktop-bubble-actions-target:focus-within .action-rail {
			opacity: 1;
			pointer-events: auto;
		}
	}

	@media (hover: none), (pointer: coarse) {
		.action-rail {
			display: flex;
			opacity: 1;
			pointer-events: auto;
		}
	}
</style>
