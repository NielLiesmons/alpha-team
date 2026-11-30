<script>
	/**
	 * ChevronRight — popover row fallback (`back={false}`) or forward chrome caret
	 * matching ChevronLeft / Close (`back={true}`).
	 * Optical: right-pointing triangles read heavy on the left — host buttons
	 * may add `padding-left: 2px` (see BaseIcon / ChevronDown).
	 * @type {{ size?: number, className?: string, strokeWidth?: number | string, back?: boolean }}
	 */
	let { size = 14, className = '', strokeWidth = 1.5, back = false } = $props();
</script>

{#if back}
	<span class="icon back-icon {className}" style:--back-size="{(size / 16)}rem">
		<svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
			<path
				d="M6.75 4.5 11.25 9l-4.5 4.5"
				stroke="currentColor"
				stroke-width="1.7"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</span>
{:else}
	<span class="icon {className}" style:width="{(size / 16)}rem" style:height="{(size / 16)}rem">
		<svg viewBox="0 0 8 14" width={size} height={size} fill="none" aria-hidden="true">
			<path
				d="M0.7 0.7 L6.7 6.7 L0.7 12.7"
				stroke="currentColor"
				stroke-width={strokeWidth}
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</span>
{/if}

<style>
	.icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		line-height: 0;
		color: inherit;
	}

	.icon :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.icon :global(path) {
		vector-effect: non-scaling-stroke;
	}

	.back-icon {
		width: var(--back-size, 1.125rem);
		height: var(--back-size, 1.125rem);
	}

	.icon:not(.back-icon) :global(path) {
		stroke-width: var(--icon-stroke, 1.5);
	}

	:global(.chrome-btn.round) > .back-icon,
	:global(.chrome-btn.round) > .back-icon :global(svg) {
		width: var(--close-icon-size-mobile, 1.75rem);
		height: var(--close-icon-size-mobile, 1.75rem);
	}
	:global(.chrome-btn.round.size-modal) > .back-icon,
	:global(.chrome-btn.round.size-modal) > .back-icon :global(svg) {
		width: var(--close-icon-size-modal, 1.375rem);
		height: var(--close-icon-size-modal, 1.375rem);
	}
	:global(.chrome-btn.round) > .back-icon :global(svg) {
		width: 100% !important;
		height: 100% !important;
	}

	:global(.chrome-btn.size-modal) > .back-icon {
		width: var(--close-icon-size-modal, 1.375rem);
		height: var(--close-icon-size-modal, 1.375rem);
	}

	@media (max-width: 767px) {
		:global(.chrome-btn) > .back-icon,
		:global(.chrome-btn.round) > .back-icon {
			width: var(--close-icon-size-mobile, 1.75rem);
			height: var(--close-icon-size-mobile, 1.75rem);
		}
		:global(.chrome-btn.size-modal) > .back-icon {
			width: var(--close-icon-size-modal, 1.375rem);
			height: var(--close-icon-size-modal, 1.375rem);
		}
		:global(.chrome-btn) > .back-icon :global(svg),
		:global(.chrome-btn.round) > .back-icon :global(svg) {
			width: 100% !important;
			height: 100% !important;
		}
	}
</style>