<script>
	/**
	 * Dismiss / close X.
	 * Desktop square chrome: `size` (default 18).
	 * Round chrome (mobile / ChromeActionButton `round`): `--close-icon-size-mobile` (~28).
	 * Modal/sheet round (`ChromeActionButton size="modal"`): `--close-icon-size-modal` (~22).
	 * @type {{ size?: number, className?: string }}
	 */
	let { size = 18, className = '' } = $props();
</script>

<span class="icon close-icon {className}" style:--close-size="{(size / 16)}rem">
	<svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
		<path
			d="M4.5 4.5 13.5 13.5M13.5 4.5 4.5 13.5"
			stroke="currentColor"
			stroke-width="1.7"
			stroke-linecap="round"
		/>
	</svg>
</span>

<style>
	.icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		line-height: 0;
		color: inherit;
		width: var(--close-size, 1.125rem);
		height: var(--close-size, 1.125rem);
	}
	.icon :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* Round chrome (forced via ChromeActionButton.round) — same large X on desktop pubs. */
	:global(.chrome-btn.round) > .icon,
	:global(.chrome-btn.round) > .icon :global(svg) {
		width: var(--close-icon-size-mobile, 1.75rem);
		height: var(--close-icon-size-mobile, 1.75rem);
	}
	:global(.chrome-btn.round.size-modal) > .icon,
	:global(.chrome-btn.round.size-modal) > .icon :global(svg) {
		width: var(--close-icon-size-modal, 1.375rem);
		height: var(--close-icon-size-modal, 1.375rem);
	}
	:global(.chrome-btn.round) > .icon :global(svg) {
		width: 100% !important;
		height: 100% !important;
	}

	/* One shared mobile rule — SheetTopbar, comments, lightbox, voice player, etc. */
	@media (max-width: 767px) {
		.icon {
			width: var(--close-icon-size-mobile, 1.75rem);
			height: var(--close-icon-size-mobile, 1.75rem);
		}
		:global(.chrome-btn.size-modal) > .icon {
			width: var(--close-icon-size-modal, 1.375rem);
			height: var(--close-icon-size-modal, 1.375rem);
		}
		/* Beat ChromeActionButton / local .chrome-btn svg size clamps */
		.icon :global(svg) {
			width: 100% !important;
			height: 100% !important;
		}
	}
</style>
