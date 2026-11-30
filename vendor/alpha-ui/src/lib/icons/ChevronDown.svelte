<script>
	/**
	 * ChevronDown — triangle / caret pointing down.
	 * Optical: down-pointing triangle reads high in a square slot — nudge +2px
	 * on top (toward the open side). Prefer this over a raw centered SVG.
	 * @type {{ size?: number, className?: string, strokeWidth?: number | string }}
	 */
	let { size = 14, className = '', strokeWidth = 1.5 } = $props();
</script>

<span
	class="icon chevron-down {className}"
	style:width="{(size / 16)}rem"
	style:height="{(size / 16)}rem"
>
	<svg
		viewBox="0 0 14 8"
		width={size}
		height={size}
		fill="none"
		aria-hidden="true"
	>
		<path
			d="M0.7 0.7 L6.7 6.7 L12.7 0.7"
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
		/* Optical nudge — down-pointing triangle reads high; push toward open side */
		padding-top: 2px;
		box-sizing: content-box;
	}

	.icon :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.icon :global(path) {
		vector-effect: non-scaling-stroke;
		stroke-width: var(--icon-stroke, 1.5);
	}
</style>
