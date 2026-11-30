<script>
	/**
	 * Zapstore-style icon frame: fixed square slot, glyph keeps its viewBox aspect.
	 *
	 * Optical centering for triangle / chevron glyphs (ChevronDown, L/R carets):
	 * geometric center looks off — nudge **+2px toward the open side**
	 * (ChevronDown → `padding-bottom: 2px`; left → pad-right; right → pad-left).
	 * Prefer the dedicated `ChevronDown` / `ChevronLeft` / `ChevronRight` icons
	 * (or the same pad on the host glass button) over a raw centered SVG.
	 *
	 * @type {{ size?: number, className?: string, children?: import('svelte').Snippet }}
	 */
	let { size = 22, className = '', children } = $props();
</script>

<span class="icon {className}" style:width="{(size / 16)}rem" style:height="{(size / 16)}rem">
	{@render children?.()}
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

	/* Screen-px stroke — equal weight across different viewBoxes */
	.icon :global(path),
	.icon :global(rect),
	.icon :global(circle),
	.icon :global(line),
	.icon :global(polyline) {
		vector-effect: non-scaling-stroke;
		stroke-width: var(--icon-stroke);
	}
</style>
