<script>
	/**
	 * Upward send arrow — site comment/contact composers (not Alpha logo).
	 * @type {{ size?: number, className?: string }}
	 */
	let { size = 14, className = '' } = $props();
	const h = $derived(Math.round((size * 16) / 14));
</script>

<span class="icon {className}" style:width="{(size / 16)}rem" style:height="{(h / 16)}rem">
	<svg viewBox="0 0 14 16" width={size} height={h} fill="none" aria-hidden="true">
		<path d="M7 1.25 1.75 6.75h3.1v7.5h4.3v-7.5h3.1L7 1.25Z" fill="currentColor" />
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
	}
</style>
