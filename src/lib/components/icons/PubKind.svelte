<script>
	/**
	 * Placeholder pub-kind glyph for comment chip badges.
	 * Swap for design-system blog/event/post icons when uploaded.
	 * @type {{ kind?: string, size?: number, className?: string }}
	 */
	let { kind = 'post', size = 14, className = '' } = $props();

	const k = $derived.by(() => {
		const raw = String(kind || 'post').toLowerCase();
		if (raw === 'letter' || raw === 'blog') return 'blog';
		if (raw === 'event') return 'event';
		if (raw === 'moment') return 'moment';
		return 'post';
	});
</script>

<span class="ico {className}" style:width="{(size / 16)}rem" style:height="{(size / 16)}rem" data-kind={k}>
	<svg viewBox="0 0 16 16" width={size} height={size} fill="none" aria-hidden="true">
		{#if k === 'blog'}
			<!-- Article lines — temporary stand-in -->
			<path
				d="M3 2.5h10v11H3z"
				stroke="currentColor"
				stroke-width="1.35"
				stroke-linejoin="round"
			/>
			<path d="M5.25 5.5h5.5M5.25 8h5.5M5.25 10.5h3.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
		{:else if k === 'event'}
			<!-- Calendar stand-in -->
			<path
				d="M3 4.25h10v9H3z"
				stroke="currentColor"
				stroke-width="1.35"
				stroke-linejoin="round"
			/>
			<path d="M3 7h10M6 2.75v2.5M10 2.75v2.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
		{:else if k === 'moment'}
			<path
				d="M3.5 3.5h9v9h-9z"
				stroke="currentColor"
				stroke-width="1.35"
				stroke-linejoin="round"
			/>
			<circle cx="6.25" cy="6.25" r="1" fill="currentColor" />
			<path d="M3.75 11.25l2.6-2.6 1.6 1.6 2.3-2.9 2 3.9" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
		{:else}
			<!-- Post / note stand-in -->
			<path
				d="M4 2.75h5.2L12.5 6v7.25H4z"
				stroke="currentColor"
				stroke-width="1.35"
				stroke-linejoin="round"
			/>
			<path d="M9.1 2.85V6H12.3" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" />
		{/if}
	</svg>
</span>

<style>
	.ico {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		line-height: 0;
		color: inherit;
	}

	.ico :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
</style>
