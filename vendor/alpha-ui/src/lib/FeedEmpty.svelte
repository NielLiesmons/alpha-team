<script>
	/**
	 * Canonical feed / list / detail vacant empty.
	 * Title ~1.65rem / 650 / --fg-33 + quiet body 14px / --fg-16.
	 * Never include a CTA — create lives in list chrome (+) / sheets.
	 *
	 * @type {{ title: string, body?: string, class?: string }}
	 */
	let { title, body = '', class: className = '' } = $props();
</script>

<div class="alpha-feed-empty {className}" role="status">
	<p class="alpha-feed-empty-title">{title}</p>
	{#if body}
		<p class="alpha-feed-empty-body">{body}</p>
	{/if}
</div>

<style>
	.alpha-feed-empty {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		margin: auto;
		padding: 2rem 1.5rem;
		text-align: center;
		box-sizing: border-box;
		min-height: 12rem;
	}

	.alpha-feed-empty-title {
		margin: 0;
		font-family: var(--font, var(--font-sans, Inter, system-ui, sans-serif));
		font-size: 1.65rem;
		font-weight: 650;
		letter-spacing: -0.02em;
		color: var(--fg-33, var(--ink33, color-mix(in srgb, var(--fg, #000) 33%, transparent)));
	}

	.alpha-feed-empty-body {
		margin: 0.55rem 0 0;
		max-width: 16rem;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--fg-16, var(--ink16, color-mix(in srgb, var(--fg, #000) 16%, transparent)));
	}
</style>
