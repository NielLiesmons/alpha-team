<script>
	/**
	 * Clean top-countries list: large flag + name + three metric counts.
	 * No bar chart chrome.
	 */
	let {
		/** @type {{ code: string, label?: string, visits?: number, subscribers?: number, revenue?: number }[]} */
		rows = [],
		loading = false,
		showRevenue = false,
		emptyLabel = 'No country data yet.',
		/** @type {(n: number) => string} */
		formatRevenue = (n) => n.toLocaleString(),
		/** Cap how many countries to show. */
		limit = 8
	} = $props();

	const REGIONAL_A = 0x1f1e6;

	/** @param {string} code */
	function flagEmoji(code) {
		const raw = String(code ?? '')
			.trim()
			.toUpperCase();
		if (!raw || raw === 'XX' || raw === '__UNKNOWN__' || !/^[A-Z]{2}$/.test(raw)) return '🌐';
		return String.fromCodePoint(
			REGIONAL_A + raw.charCodeAt(0) - 65,
			REGIONAL_A + raw.charCodeAt(1) - 65
		);
	}

	const visible = $derived(
		[...rows]
			.sort((a, b) => (Number(b.visits) || 0) - (Number(a.visits) || 0))
			.slice(0, Math.max(1, limit))
	);
</script>

<div class="country-list">
	{#if loading}
		<p class="empty">…</p>
	{:else if visible.length === 0}
		<p class="empty">{emptyLabel}</p>
	{:else}
		<ul class="list">
			{#each visible as row (row.code)}
				{@const flag = flagEmoji(row.code)}
				{@const label = row.label || (row.code === 'XX' ? 'Unknown' : row.code)}
				{@const visits = Number(row.visits) || 0}
				{@const subscribers = Number(row.subscribers) || 0}
				{@const revenue = Number(row.revenue) || 0}
				<li class="row">
					<span class="flag" aria-hidden="true">{flag}</span>
					<span class="name" title={label}>{label}</span>
					<span class="metrics">
						<span class="num" class:zero={visits === 0}>{visits.toLocaleString()}</span>
						<span class="num" class:zero={subscribers === 0}
							>{subscribers.toLocaleString()}</span
						>
						{#if showRevenue}
							<span class="num" class:zero={revenue === 0}>{formatRevenue(revenue)}</span>
						{/if}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.country-list {
		width: 100%;
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		gap: 10px;
		align-items: center;
		min-width: 0;
		padding: 10px 0;
		box-sizing: border-box;
	}

	.row + .row {
		border-top: 1px solid var(--fg-8);
	}

	.flag {
		flex-shrink: 0;
		font-size: 1.75rem;
		line-height: 1;
		width: 1.75rem;
		text-align: center;
	}

	.name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--fg);
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.metrics {
		display: flex;
		align-items: baseline;
		gap: 10px;
		flex-shrink: 0;
	}

	.num {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--fg-66);
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
		min-width: 1.75rem;
		text-align: right;
	}

	.num.zero {
		color: var(--fg-33);
	}

	.empty {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--fg-33);
		line-height: 1.45;
	}
</style>
