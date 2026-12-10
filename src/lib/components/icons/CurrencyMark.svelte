<script>
	/**
	 * Admin currency glyph for shop revenue metrics (€ $ £ …).
	 * Pass `size={null}` to inherit font-size from the parent count.
	 * @type {{ currency?: string, size?: number | null, className?: string }}
	 */
	let { currency = 'EUR', size = 22, className = '' } = $props();

	const mark = $derived.by(() => {
		const c = String(currency || 'EUR').toUpperCase();
		if (c === 'EUR') return '€';
		if (c === 'USD' || c === 'AUD' || c === 'CAD' || c === 'NZD' || c === 'MXN') return '$';
		if (c === 'GBP') return '£';
		if (c === 'JPY' || c === 'CNY') return '¥';
		if (c === 'CHF') return 'Fr';
		if (c === 'BTC' || c === 'XBT') return '₿';
		if (c === 'INR') return '₹';
		return c.slice(0, 1);
	});
</script>

<span
	class="mark {className}"
	style:font-size={size != null ? `${size}px` : undefined}
	aria-hidden="true">{mark}</span
>

<style>
	.mark {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		line-height: 1;
		font-weight: 650;
		letter-spacing: -0.04em;
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
		color: inherit;
		min-width: 1em;
	}
</style>
