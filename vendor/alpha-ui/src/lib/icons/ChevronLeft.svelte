<script>
	/**
	 * Back chevron — sized to match Close/X in ChromeActionButton chrome
	 * (`.back-icon` shares Close’s modal/mobile overrides).
	 * Mobile round chrome: `--close-icon-size-mobile` (1.75rem / 28) — site
	 * pub-modal edge chevrons should match that glyph size.
	 * Optical: left-pointing triangles read heavy on the right — host buttons
	 * may add `padding-right: 2px` (see BaseIcon / ChevronDown docs).
	 * @type {{ size?: number, className?: string }}
	 */
	let { size = 18, className = '' } = $props();
</script>

<span class="icon back-icon {className}" style:--back-size="{(size / 16)}rem">
	<svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
		<path
			d="M11.25 4.5 6.75 9l4.5 4.5"
			stroke="currentColor"
			stroke-width="1.7"
			stroke-linecap="round"
			stroke-linejoin="round"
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
		width: var(--back-size, 1.125rem);
		height: var(--back-size, 1.125rem);
	}
	.icon :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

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

	:global(.chrome-btn.size-modal) > .icon {
		width: var(--close-icon-size-modal, 1.375rem);
		height: var(--close-icon-size-modal, 1.375rem);
	}

	@media (max-width: 767px) {
		:global(.chrome-btn) > .icon,
		:global(.chrome-btn.round) > .icon {
			width: var(--close-icon-size-mobile, 1.75rem);
			height: var(--close-icon-size-mobile, 1.75rem);
		}
		:global(.chrome-btn.size-modal) > .icon {
			width: var(--close-icon-size-modal, 1.375rem);
			height: var(--close-icon-size-modal, 1.375rem);
		}
		:global(.chrome-btn) > .icon :global(svg),
		:global(.chrome-btn.round) > .icon :global(svg) {
			width: 100% !important;
			height: 100% !important;
		}
	}
</style>
