<script>
	/**
	 * Selection check for filter / radio-style popover rows (trailing slot).
	 * Weight matches contact email copy-confirm mark (~15 / stroke ~2.7–3.1).
	 * Accent whisper via parent `.alpha-popover-check { color: var(--accent-1) }`.
	 * @type {{ size?: number, className?: string, strokeWidth?: number | string }}
	 */
	let { size = 15, className = '', strokeWidth = 2.7 } = $props();
</script>

<span class="icon {className}" style:width="{(size / 16)}rem" style:height="{(size / 16)}rem">
	<svg viewBox="-1.5 -1.5 21 15" width={size} height={size} fill="none" aria-hidden="true">
		<path
			d="M6.2002 11.1992L0.700195 5.69922L6.2002 10.9492L16.7002 0.699219L6.2002 11.1992Z"
			stroke="currentColor"
			stroke-width={strokeWidth}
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
</style>
