<script>
	/**
	 * Website Dashboard — Zapstore Studio app-detail pattern:
	 * count boxes row + period + one combined chart | multi-bar countries
	 * planned pubs under chart | comments under countries
	 */
	import { onMount } from 'svelte';
	import ChevronDown from '@alpha/ui/icons/ChevronDown.svelte';
	import DropdownMenu from '$lib/components/DropdownMenu.svelte';
	import Impression from '$lib/components/icons/Impression.svelte';
	import CurrencyMark from '$lib/components/icons/CurrencyMark.svelte';
	import SiteCountryBars from '$lib/components/website/SiteCountryBars.svelte';
	import SiteMetricChart, { labelForIso } from '$lib/components/website/SiteMetricChart.svelte';
	import WebsiteCommentCard from '$lib/components/website/WebsiteCommentCard.svelte';
	import {
		audiences,
		buildPubsFeed,
		campaigns,
		moderationComments,
		persistApproveComment,
		persistBanComment,
		persistRejectComment,
		pubsUi,
		refreshPublications
	} from '$lib/publications.svelte.js';
	import { fetchAnalyticsSummary, fetchAudienceMembers, getAdminToken } from '$lib/mail-api.js';
	import { ledgerEntries, salesLines } from '$lib/workspace.svelte.js';
	import { t } from '$lib/i18n.svelte.js';

	let busy = $state('');
	let days = $state(30);
	let rangeOpen = $state(false);
	/** @type {HTMLElement | null} */
	let rangeAnchor = $state(null);
	let loading = $state(true);
	/** @type {any} */
	let summary = $state(null);
	let analyticsError = $state('');
	/** @type {{ date: string, count: number }[]} */
	let subscriberSeries = $state([]);
	let subscriberNewTotal = $state(0);
	/** @type {number | null} */
	let sharedHover = $state(null);

	const TIMEFRAMES = [
		{ days: 7, labelKey: 'web.days7' },
		{ days: 30, labelKey: 'web.days30' },
		{ days: 90, labelKey: 'web.days90' }
	];

	const hasShop = $derived(
		salesLines.length > 0 ||
			ledgerEntries.some((e) => {
				const kind = `${e.channel || ''} ${e.kind || ''}`.toLowerCase();
				return (
					String(e.direction || '') === 'in' &&
					(kind.includes('shop') || kind.includes('sale') || kind.includes('store'))
				);
			})
	);

	const shopCurrency = $derived.by(() => {
		const fromSales = salesLines.find((s) => s.currency)?.currency;
		if (fromSales) return String(fromSales);
		const fromLedger = ledgerEntries.find((e) => e.currency)?.currency;
		return String(fromLedger || 'EUR');
	});

	async function loadAnalytics() {
		if (!getAdminToken()) {
			summary = null;
			loading = false;
			return;
		}
		loading = true;
		analyticsError = '';
		try {
			summary = await fetchAnalyticsSummary(days);
		} catch (e) {
			analyticsError = e instanceof Error ? e.message : String(e);
			summary = null;
		} finally {
			loading = false;
		}
	}

	async function loadSubscribers() {
		if (!getAdminToken()) {
			subscriberSeries = [];
			subscriberNewTotal = 0;
			return;
		}
		try {
			const aud =
				audiences.find((a) => a.id === 'subscribers') ||
				audiences.find((a) => a.is_default) ||
				audiences[0];
			const id = aud?.id || 'subscribers';
			const res = await fetchAudienceMembers(id, { all: true });
			const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
			const byDay = new Map();
			for (const m of items) {
				const raw = m.created_at || m.updated_at;
				if (!raw) continue;
				const d = new Date(raw);
				if (Number.isNaN(d.getTime())) continue;
				const key = d.toISOString().slice(0, 10);
				byDay.set(key, (byDay.get(key) || 0) + 1);
			}
			const seriesDates = Array.isArray(summary?.series)
				? summary.series.map((p) => String(p.date))
				: [];
			subscriberSeries = seriesDates.map((date) => ({
				date,
				count: byDay.get(date) || 0
			}));
			subscriberNewTotal = subscriberSeries.reduce((s, p) => s + (p.count || 0), 0);
		} catch {
			subscriberSeries = [];
			subscriberNewTotal = 0;
		}
	}

	onMount(() => {
		void refreshPublications();
	});

	$effect(() => {
		days;
		void loadAnalytics();
	});

	$effect(() => {
		days;
		summary;
		audiences.length;
		void loadSubscribers();
	});

	const seriesDates = $derived(
		Array.isArray(summary?.series) ? summary.series.map((p) => String(p.date)) : []
	);
	const chartLabels = $derived(seriesDates.map((d) => labelForIso(d)));

	const visitCounts = $derived(
		Array.isArray(summary?.series) ? summary.series.map((p) => Number(p.pageviews) || 0) : []
	);
	const pageviewsTotal = $derived(visitCounts.reduce((s, n) => s + n, 0));

	const subCounts = $derived.by(() => {
		const map = new Map(subscriberSeries.map((s) => [s.date, s.count]));
		return seriesDates.map((d) => map.get(d) || 0);
	});

	const revenueCounts = $derived.by(() => {
		if (!hasShop || !seriesDates.length) return [];
		const byDay = new Map();
		for (const e of ledgerEntries) {
			if (String(e.direction || '') !== 'in') continue;
			const kind = `${e.channel || ''} ${e.kind || ''}`.toLowerCase();
			if (!kind.includes('shop') && !kind.includes('sale') && !kind.includes('store')) continue;
			const raw = e.created_at || e.updated_at || e.date;
			if (!raw) continue;
			const d = new Date(raw);
			if (Number.isNaN(d.getTime())) continue;
			const key = d.toISOString().slice(0, 10);
			const cents = Math.max(0, Math.round(Number(e.amount_cents) || 0));
			byDay.set(key, (byDay.get(key) || 0) + cents);
		}
		return seriesDates.map((date) => (byDay.get(date) || 0) / 100);
	});
	const revenueTotal = $derived(revenueCounts.reduce((s, n) => s + n, 0));

	/** Country rows — visits from analytics; sub/revenue placeholders until geo splits ship. */
	const countryRows = $derived.by(() => {
		const raw = Array.isArray(summary?.countries) ? summary.countries : [];
		return raw.map((c) => ({
			code: String(c.code || c.country || 'XX'),
			label: String(c.label || c.code || c.country || 'XX'),
			visits: Number(c.count || c.pageviews || c.visits || 0),
			/* Geo splits for subs/revenue come later — keep slots so the multi-bar UI is ready. */
			subscribers: Number(c.subscribers || 0),
			revenue: Number(c.revenue_cents != null ? c.revenue_cents / 100 : c.revenue || 0)
		}));
	});

	function formatMoney(amount, currency = 'EUR') {
		try {
			return new Intl.NumberFormat(undefined, {
				style: 'currency',
				currency,
				maximumFractionDigits: 0
			}).format(amount);
		} catch {
			return `${Math.round(amount)} ${currency}`;
		}
	}

	const formatRevShort = (/** @type {number} */ n) => formatMoney(n, shopCurrency);

	const combinedSeries = $derived.by(() => {
		/** @type {any[]} */
		const out = [
			{
				id: 'visits',
				counts: visitCounts,
				color0: 'var(--fg-33)',
				color1: 'var(--fg-66)',
				glowColor: 'var(--fg-33)',
				glowOpacity: 0.16,
				dotColor: 'var(--fg-66)',
				dotBackdrop: 'var(--bg)',
				badgeBg: 'var(--fg-8)',
				badgeFg: 'var(--fg)'
			},
			{
				id: 'subs',
				counts: subCounts,
				color0: '#5445FF',
				color1: '#636AFF',
				glowColor: '#5445FF',
				glowOpacity: 0.28,
				dotColor: '#5C5FFF',
				badgeBg: 'color-mix(in srgb, #5445FF 28%, var(--bg))',
				badgeFg: 'var(--fg)'
			}
		];
		if (hasShop) {
			out.push({
				id: 'revenue',
				counts: revenueCounts,
				color0: '#CC7A00',
				color1: '#FFB237',
				glowColor: '#FFB237',
				glowOpacity: 0.14,
				dotColor: '#FFB237',
				badgeBg: 'color-mix(in srgb, #FFB237 22%, var(--bg))',
				badgeFg: 'var(--fg)',
				format: formatRevShort
			});
		}
		return out;
	});

	const plannedPubs = $derived.by(() => {
		const feed = buildPubsFeed();
		return feed
			.filter((x) => {
				const st = String(x.status || '');
				return st === 'scheduled' || st === 'draft';
			})
			.slice(0, 8);
	});

	const pendingCount = $derived(
		moderationComments.filter((c) => String(c.status || '') === 'pending').length
	);

	const rangeLabel = $derived.by(() => {
		const tf = TIMEFRAMES.find((x) => x.days === days);
		return t(tf?.labelKey || 'web.days30');
	});

	/** @param {string} id */
	async function approve(id) {
		busy = id;
		try {
			await persistApproveComment(id);
		} catch (e) {
			alert(e instanceof Error ? e.message : String(e));
		} finally {
			busy = '';
		}
	}

	/** @param {string} id */
	async function reject(id) {
		busy = id;
		try {
			await persistRejectComment(id);
		} catch (e) {
			alert(e instanceof Error ? e.message : String(e));
		} finally {
			busy = '';
		}
	}

	/** @param {string} id */
	async function ban(id) {
		if (!confirm(t('pub.rejectBanConfirm'))) return;
		busy = id;
		try {
			await persistBanComment(id);
		} catch (e) {
			alert(e instanceof Error ? e.message : String(e));
		} finally {
			busy = '';
		}
	}

	/** @param {number | string | undefined} when */
	function formatWhen(when) {
		if (!when) return '';
		const d = new Date(when);
		if (Number.isNaN(d.getTime())) return '';
		return d.toLocaleString(undefined, {
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}
</script>

<div class="dash">
	<div class="top-grid">
		<!-- Left: counts boxes + combined chart -->
		<div class="charts-col">
			<div class="counts-head">
				<div class="counts-row">
					<div class="count-item">
						<span class="eyebrow count-eyebrow">{t('web.visits')}</span>
						<div class="count-value-row">
							<span class="count-ico"><Impression size={22} color="var(--fg-66)" /></span>
							<span class="count-num">{pageviewsTotal.toLocaleString()}</span>
						</div>
					</div>
					<div class="count-item">
						<span class="eyebrow count-eyebrow">{t('web.newSubscribers')}</span>
						<div class="count-value-row">
							<span class="count-ico subs" aria-hidden="true"><span class="subs-dot"></span></span>
							<span class="count-num">{subscriberNewTotal.toLocaleString()}</span>
						</div>
					</div>
					{#if hasShop}
						<div class="count-item">
							<span class="eyebrow count-eyebrow">{t('web.shopRevenue')}</span>
							<div class="count-value-row">
								<span class="count-ico revenue" style:color="var(--accent-2)">
									<CurrencyMark currency={shopCurrency} size={20} />
								</span>
								<span class="count-num">{formatMoney(revenueTotal, shopCurrency)}</span>
							</div>
						</div>
					{/if}
				</div>
				<button
					type="button"
					class="range-btn"
					bind:this={rangeAnchor}
					aria-haspopup="menu"
					aria-expanded={rangeOpen}
					onclick={() => (rangeOpen = !rangeOpen)}
				>
					<span class="eyebrow">{rangeLabel}</span>
					<span class="chev"><ChevronDown size={12} /></span>
				</button>
			</div>

			{#if !getAdminToken()}
				<p class="hint pad">{t('pub.addToken')}</p>
			{:else if analyticsError}
				<p class="hint pad">{analyticsError}</p>
			{:else if !loading && pageviewsTotal === 0 && subscriberNewTotal === 0 && revenueTotal === 0}
				<p class="hint pad">{t('web.noVisits')}</p>
			{/if}

			<div class="chart-pad">
				<SiteMetricChart
					chartId="web-combined"
					series={combinedSeries}
					labels={chartLabels}
					{loading}
					bind:hoverIndex={sharedHover}
					perSeriesYScale={true}
					plotFloorY={168}
					padTop={36}
				/>
			</div>
		</div>

		<!-- Right: countries -->
		<section class="countries-col">
			<div class="section-head">
				<span class="eyebrow">{t('web.byCountry')}</span>
				<div class="country-legend" aria-hidden="true">
					<span class="leg"><i class="swatch visits"></i>{t('web.visits')}</span>
					<span class="leg"><i class="swatch subs"></i>{t('web.newSubscribers')}</span>
					{#if hasShop}
						<span class="leg"><i class="swatch revenue"></i>{t('web.shopRevenue')}</span>
					{/if}
				</div>
			</div>
			<div class="countries-body">
				<SiteCountryBars
					rows={countryRows}
					{loading}
					showRevenue={hasShop}
					emptyLabel={t('web.noCountries')}
					formatRevenue={formatRevShort}
				/>
			</div>
		</section>
	</div>

	<div class="bottom-grid">
		<!-- Under graph: planned publications -->
		<section class="glance-col">
			<div class="section-head">
				<span class="eyebrow">{t('web.planned')}</span>
				{#if pendingCount > 0}
					<span class="count">{t('web.pendingComments', { n: pendingCount })}</span>
				{/if}
			</div>
			{#if plannedPubs.length === 0}
				<p class="hint">{t('web.plannedEmpty')}</p>
				{#if campaigns.length === 0 && !pubsUi.loading}
					<p class="hint quiet">{t('web.pubsPreview')}</p>
				{/if}
			{:else}
				<ul class="glance-list">
					{#each plannedPubs as item (item.key)}
						<li class="glance-row">
							<div class="glance-copy">
								<span class="glance-title">{item.title}</span>
								<span class="glance-meta">
									{item.status || 'draft'}
									{#if item.when}
										· {formatWhen(item.when)}
									{/if}
								</span>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<!-- Under countries: comments -->
		<section class="comments-col">
			<div class="section-head">
				<span class="eyebrow">{t('web.comments')}</span>
				<span class="count">{moderationComments.length}</span>
			</div>
			{#if !getAdminToken()}
				<p class="hint">{t('pub.addToken')}</p>
			{:else if pubsUi.error}
				<p class="hint">
					{pubsUi.error}
					<button type="button" class="linkish" onclick={() => refreshPublications()}
						>{t('common.retry')}</button
					>
				</p>
			{:else if moderationComments.length === 0}
				<p class="hint empty-title">{t('web.activityEmpty')}</p>
			{:else}
				<div class="comment-feed">
					{#each moderationComments as c (c.id)}
						<WebsiteCommentCard
							comment={c}
							busy={busy === c.id}
							onApprove={(id) => void approve(id)}
							onReject={(id) => void reject(id)}
							onBan={(id) => void ban(id)}
						/>
					{/each}
				</div>
			{/if}
		</section>
	</div>
</div>

<DropdownMenu
	open={rangeOpen}
	anchor={rangeAnchor}
	placement="below"
	align="end"
	width={140}
	onclose={() => (rangeOpen = false)}
>
	<div class="alpha-popover-list" role="listbox" aria-label={t('web.timeframe')}>
		{#each TIMEFRAMES as tf (tf.days)}
			<button
				type="button"
				class="alpha-popover-item"
				class:on={days === tf.days}
				role="option"
				aria-selected={days === tf.days}
				onclick={() => {
					days = tf.days;
					rangeOpen = false;
				}}>{t(tf.labelKey)}</button
			>
		{/each}
	</div>
</DropdownMenu>

<style>
	.dash {
		display: flex;
		flex-direction: column;
		min-width: 0;
		width: 100%;
		box-sizing: border-box;
		/* No L/R border — page chrome already frames the column; top hairline only */
		border-top: 1px solid var(--shell-border, var(--fg-8));
	}

	.top-grid,
	.bottom-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) minmax(220px, 0.9fr);
		align-items: stretch;
		min-width: 0;
	}

	.charts-col,
	.glance-col {
		min-width: 0;
		border-right: 1px solid var(--shell-border, var(--fg-8));
		border-bottom: 1px solid var(--shell-border, var(--fg-8));
		box-sizing: border-box;
	}

	.countries-col,
	.comments-col {
		min-width: 0;
		border-bottom: 1px solid var(--shell-border, var(--fg-8));
		box-sizing: border-box;
	}

	/* Counts boxes row — Zapstore StudioAppDetail */
	.counts-head {
		display: flex;
		align-items: stretch;
		border-bottom: 1px solid var(--shell-border, var(--fg-8));
	}

	.counts-row {
		display: flex;
		flex: 1;
		min-width: 0;
	}

	.count-item {
		flex: 1;
		min-width: 0;
		padding: 14px 18px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		border-right: 1px solid var(--shell-border, var(--fg-8));
		box-sizing: border-box;
	}

	.count-item:last-child {
		border-right: 0;
	}

	.count-eyebrow {
		color: var(--fg-33);
	}

	.count-value-row {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.count-ico {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		line-height: 0;
	}

	.subs-dot {
		width: 12px;
		height: 12px;
		border-radius: 999px;
		background: var(--gradient-accent-1, var(--accent-1));
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-1) 22%, transparent);
	}

	.count-num {
		font-size: 1.75rem;
		font-weight: 650;
		letter-spacing: -0.03em;
		line-height: 1;
		color: var(--fg);
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.range-btn {
		flex-shrink: 0;
		align-self: center;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-right: 14px;
		padding: 8px 12px;
		border: 0;
		border-radius: 8px;
		background: var(--fg-8);
		color: var(--fg-66);
		cursor: pointer;
		font: inherit;
	}

	.range-btn:hover {
		color: var(--fg);
	}

	.chev {
		display: inline-flex;
		padding-top: 2px;
		line-height: 0;
		color: var(--fg-33);
	}

	.chart-pad {
		padding: 12px 18px 18px;
		box-sizing: border-box;
	}

	.section-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 14px 18px 10px;
		box-sizing: border-box;
	}

	.countries-body,
	.glance-col,
	.comments-col {
		padding-left: 18px;
		padding-right: 18px;
		padding-bottom: 18px;
		box-sizing: border-box;
	}

	.glance-col .section-head,
	.comments-col .section-head {
		padding-left: 0;
		padding-right: 0;
	}

	.countries-col .countries-body {
		padding-top: 0;
	}

	.eyebrow {
		font-size: var(--eyebrow-size, 0.6875rem);
		font-weight: var(--eyebrow-weight, 600);
		text-transform: uppercase;
		letter-spacing: var(--eyebrow-tracking, 0.16em);
		color: var(--eyebrow-color, var(--fg-33));
	}

	.count {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--fg-33);
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.country-legend {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 12px;
		justify-content: flex-end;
	}

	.leg {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 0.6875rem;
		font-weight: 500;
		color: var(--fg-33);
	}

	.swatch {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 999px;
	}

	.swatch.visits {
		background: linear-gradient(90deg, var(--fg-33), var(--fg-66));
	}

	.swatch.subs {
		background: var(--gradient-accent-1, var(--accent-1));
	}

	.swatch.revenue {
		background: var(--gradient-accent-2, var(--accent-2));
	}

	.hint {
		margin: 0 0 10px;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--fg-33);
	}

	.hint.pad {
		padding: 0 18px;
	}

	.hint.quiet {
		color: var(--fg-16);
	}

	.empty-title {
		font-size: 0.9375rem;
		font-weight: 500;
	}

	.linkish {
		margin-left: 6px;
		border: 0;
		background: none;
		font: inherit;
		font-weight: 600;
		color: var(--fg);
		text-decoration: underline;
		cursor: pointer;
	}

	.comment-feed {
		display: flex;
		flex-direction: column;
	}

	.glance-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}

	.glance-row {
		padding: 12px 0;
		border-top: 1px solid var(--fg-8);
		box-sizing: border-box;
	}

	.glance-row:first-child {
		border-top: 0;
		padding-top: 0;
	}

	.glance-copy {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}

	.glance-title {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--fg);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.glance-meta {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	@media (max-width: 899px) {
		.top-grid,
		.bottom-grid {
			grid-template-columns: 1fr;
		}

		.charts-col,
		.glance-col {
			border-right: 0;
		}

		.counts-head {
			flex-wrap: wrap;
		}

		.range-btn {
			margin: 8px 14px 12px auto;
		}
	}
</style>
