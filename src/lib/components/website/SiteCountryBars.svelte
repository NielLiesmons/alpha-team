<script>
	/**
	 * Zapstore StudioCountryChart — multi metric relative bars per country.
	 * Visits (gray) / subscribers (accent-1) / revenue (accent-2, optional).
	 */
	let {
		/** @type {{ code: string, label?: string, visits?: number, subscribers?: number, revenue?: number }[]} */
		rows = [],
		loading = false,
		showRevenue = false,
		emptyLabel = 'No country data yet.',
		/** Format revenue number for the trailing label */
		/** @type {(n: number) => string} */
		formatRevenue = (n) => n.toLocaleString()
	} = $props();

	const maxVisits = $derived(Math.max(1, ...rows.map((r) => Number(r.visits) || 0)));
	const maxSubs = $derived(Math.max(1, ...rows.map((r) => Number(r.subscribers) || 0)));
	const maxRev = $derived(Math.max(1, ...rows.map((r) => Number(r.revenue) || 0)));

	const REGIONAL_A = 0x1f1e6;

	/** @param {string} code */
	function flagEmoji(code) {
		const raw = String(code ?? '')
			.trim()
			.toUpperCase();
		if (!raw || raw === 'XX' || raw === '__UNKNOWN__' || !/^[A-Z]{2}$/.test(raw)) return '';
		return String.fromCodePoint(
			REGIONAL_A + raw.charCodeAt(0) - 65,
			REGIONAL_A + raw.charCodeAt(1) - 65
		);
	}

	/** @param {number} value @param {number} max */
	function pct(value, max) {
		return `${Math.min(100, Math.round((value / max) * 100))}%`;
	}
</script>

<div class="country-chart">
	{#if loading}
		<p class="empty">…</p>
	{:else if rows.length === 0}
		<p class="empty">{emptyLabel}</p>
	{:else}
		<ul class="list">
			{#each rows as row (row.code)}
				{@const flag = flagEmoji(row.code)}
				{@const label = row.label || (row.code === 'XX' ? 'Unknown' : row.code)}
				{@const visits = Number(row.visits) || 0}
				{@const subscribers = Number(row.subscribers) || 0}
				{@const revenue = Number(row.revenue) || 0}
				<li class="row">
					<div class="name" title={label}>
						{#if flag}
							<span class="flag" aria-hidden="true">{flag}</span>
						{/if}
						<span class="code">{label}</span>
					</div>
					<div class="metrics">
						<div class="metric-line">
							<div
								class="track"
								role="img"
								aria-label="Visits: {visits.toLocaleString()}"
							>
								<div class="fill visits" style:width={pct(visits, maxVisits)}></div>
							</div>
							<span class="num" class:zero={visits === 0}>{visits.toLocaleString()}</span>
						</div>
						<div class="metric-line">
							<div
								class="track"
								role="img"
								aria-label="Subscribers: {subscribers.toLocaleString()}"
							>
								<div class="fill subs" style:width={pct(subscribers, maxSubs)}></div>
							</div>
							<span class="num" class:zero={subscribers === 0}
								>{subscribers.toLocaleString()}</span
							>
						</div>
						{#if showRevenue}
							<div class="metric-line">
								<div
									class="track"
									role="img"
									aria-label="Revenue: {formatRevenue(revenue)}"
								>
									<div class="fill revenue" style:width={pct(revenue, maxRev)}></div>
								</div>
								<span class="num" class:zero={revenue === 0}>{formatRevenue(revenue)}</span>
							</div>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.country-chart {
		width: 100%;
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.row {
		display: grid;
		grid-template-columns: clamp(56px, 26%, 96px) minmax(0, 1fr);
		gap: 8px 10px;
		align-items: center;
	}

	.name {
		display: flex;
		align-items: baseline;
		gap: 8px;
		min-width: 0;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--fg-66);
		line-height: 1.3;
		padding-top: 2px;
	}

	.flag {
		flex-shrink: 0;
		font-size: 1.05rem;
		line-height: 1;
	}

	.code {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.metrics {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}

	.metric-line {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 10px;
		align-items: center;
		min-width: 0;
	}

	.track {
		height: 8px;
		border-radius: 4px;
		background: var(--fg-8);
		overflow: hidden;
		min-width: 0;
	}

	.fill {
		height: 100%;
		border-radius: 4px;
		min-width: 0;
		transition: width 0.2s ease-out;
	}

	.fill.visits {
		background: linear-gradient(90deg, var(--fg-33), var(--fg-66));
	}

	.fill.subs {
		background: linear-gradient(90deg, #5445ff, #636aff);
	}

	.fill.revenue {
		background: linear-gradient(90deg, #cc7a00, #ffb237);
	}

	.num {
		font-size: 0.75rem;
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
		color: var(--fg-66);
		min-width: 2.75rem;
		text-align: right;
		flex-shrink: 0;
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
