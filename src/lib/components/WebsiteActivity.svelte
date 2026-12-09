<script>
	/**
	 * Website Dashboard — Zapstore Studio–style grid chrome (not bento).
	 * Combined multi-metric chart + separate visits / subscribers / revenue charts.
	 * Bottom: comments (narrow left) + glance widgets (wide under graphs).
	 */
	import { onMount } from 'svelte';
	import ChevronDown from '@alpha/ui/icons/ChevronDown.svelte';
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
	let loading = $state(true);
	/** @type {any} */
	let summary = $state(null);
	let analyticsError = $state('');
	/** @type {{ date: string, count: number }[]} */
	let subscriberSeries = $state([]);
	/** New subscribers inside the selected window (not lifetime total). */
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
			ledgerEntries.some(
				(e) =>
					String(e.direction || '') === 'in' &&
					(String(e.channel || '').toLowerCase().includes('shop') ||
						String(e.kind || '').toLowerCase().includes('sale') ||
						String(e.kind || '').toLowerCase().includes('shop'))
			)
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
		const onPointerDown = (/** @type {PointerEvent} */ e) => {
			const tEl = e.target;
			if (!(tEl instanceof Element)) return;
			if (tEl.closest('[data-web-range]')) return;
			rangeOpen = false;
		};
		document.addEventListener('pointerdown', onPointerDown, true);
		return () => document.removeEventListener('pointerdown', onPointerDown, true);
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
		Array.isArray(summary?.series)
			? summary.series.map((p) => Number(p.pageviews) || 0)
			: []
	);
	const pageviewsTotal = $derived(visitCounts.reduce((s, n) => s + n, 0));

	const subCounts = $derived.by(() => {
		const map = new Map(subscriberSeries.map((s) => [s.date, s.count]));
		return seriesDates.map((d) => map.get(d) || 0);
	});

	/** Daily shop revenue in major units (cents → currency). */
	const revenueCounts = $derived.by(() => {
		if (!hasShop || !seriesDates.length) return [];
		const byDay = new Map();
		for (const e of ledgerEntries) {
			if (String(e.direction || '') !== 'in') continue;
			const kind = `${e.channel || ''} ${e.kind || ''}`.toLowerCase();
			const shopish =
				kind.includes('shop') || kind.includes('sale') || kind.includes('store');
			if (!shopish) continue;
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

	const countries = $derived(Array.isArray(summary?.countries) ? summary.countries : []);

	const visitSeries = $derived([
		{
			id: 'visits',
			counts: visitCounts,
			color0: 'var(--fg-33)',
			color1: 'var(--fg-66)',
			glowColor: 'var(--fg-33)',
			glowOpacity: 0.16,
			dotColor: 'var(--fg-66)',
			dotBackdrop: 'var(--bg)',
			badgeBg: 'var(--fg-8)'
		}
	]);

	const subSeries = $derived([
		{
			id: 'subs',
			counts: subCounts,
			color0: '#5445FF',
			color1: '#636AFF',
			glowColor: '#5445FF',
			glowOpacity: 0.28,
			dotColor: '#5C5FFF',
			badgeBg: 'color-mix(in srgb, #5445FF 22%, var(--bg))'
		}
	]);

	const revenueSeriesSpec = $derived([
		{
			id: 'revenue',
			counts: revenueCounts,
			color0: '#CC7A00',
			color1: '#FFB237',
			glowColor: '#FFB237',
			glowOpacity: 0.14,
			dotColor: '#FFB237',
			badgeBg: 'color-mix(in srgb, #FFB237 18%, var(--bg))'
		}
	]);

	const combinedSeries = $derived.by(() => {
		const out = [...visitSeries, ...subSeries];
		if (hasShop) out.push(...revenueSeriesSpec);
		return out;
	});

	const plannedPubs = $derived.by(() => {
		const feed = buildPubsFeed();
		return feed
			.filter((x) => {
				const st = String(x.status || '');
				return st === 'scheduled' || st === 'draft';
			})
			.slice(0, 6);
	});

	const pendingCount = $derived(
		moderationComments.filter((c) => String(c.status || '') === 'pending').length
	);

	const rangeLabel = $derived.by(() => {
		const tf = TIMEFRAMES.find((x) => x.days === days);
		return t(tf?.labelKey || 'web.days30');
	});

	function formatMoney(amount, currency = 'EUR') {
		try {
			return new Intl.NumberFormat(undefined, {
				style: 'currency',
				currency,
				maximumFractionDigits: 0
			}).format(amount);
		} catch {
			return `${amount.toFixed(0)} ${currency}`;
		}
	}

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
	<!-- Top analytics: combined + countries -->
	<div class="analytics-row">
		<section class="band charts-band">
			<div class="band-head">
				<div class="metric-counts">
					<div class="metric-count">
						<span class="metric-ico visits"><Impression size={22} color="var(--fg-66)" /></span>
						<span class="metric-val">{pageviewsTotal.toLocaleString()}</span>
						<span class="metric-lab">{t('web.visits')}</span>
					</div>
					<div class="metric-count">
						<span class="metric-ico subs" aria-hidden="true">
							<span class="subs-dot"></span>
						</span>
						<span class="metric-val">{subscriberNewTotal.toLocaleString()}</span>
						<span class="metric-lab">{t('web.newSubscribers')}</span>
					</div>
					{#if hasShop}
						<div class="metric-count">
							<span class="metric-ico revenue" style:color="var(--accent-2)">
								<CurrencyMark currency={shopCurrency} size={20} />
							</span>
							<span class="metric-val">{formatMoney(revenueTotal, shopCurrency)}</span>
							<span class="metric-lab">{t('web.shopRevenue')}</span>
						</div>
					{/if}
				</div>
				<div class="range-wrap" data-web-range>
					<button type="button" class="range-btn" onclick={() => (rangeOpen = !rangeOpen)}>
						<span class="eyebrow">{rangeLabel}</span>
						<span class="chev"><ChevronDown size={12} /></span>
					</button>
					{#if rangeOpen}
						<div class="range-menu" role="listbox">
							{#each TIMEFRAMES as tf (tf.days)}
								<button
									type="button"
									class="range-opt"
									class:on={days === tf.days}
									onclick={() => {
										days = tf.days;
										rangeOpen = false;
									}}>{t(tf.labelKey)}</button
								>
							{/each}
						</div>
					{/if}
				</div>
			</div>

			{#if !getAdminToken()}
				<p class="hint">{t('pub.addToken')}</p>
			{:else if analyticsError}
				<p class="hint">{analyticsError}</p>
			{:else if !loading && pageviewsTotal === 0 && subscriberNewTotal === 0 && revenueTotal === 0}
				<p class="hint">{t('web.noVisits')}</p>
			{/if}

			<div class="legend" aria-hidden="true">
				<span class="leg"><i class="swatch visits"></i>{t('web.visits')}</span>
				<span class="leg"><i class="swatch subs"></i>{t('web.newSubscribers')}</span>
				{#if hasShop}
					<span class="leg"><i class="swatch revenue"></i>{t('web.shopRevenue')}</span>
				{/if}
			</div>

			<div class="combined-chart">
				<SiteMetricChart
					chartId="web-combined"
					series={combinedSeries}
					labels={chartLabels}
					{loading}
					bind:hoverIndex={sharedHover}
					perSeriesYScale={true}
					plotFloorY={150}
					padTop={36}
				/>
			</div>
		</section>

		<section class="band countries-band">
			<div class="band-head tight">
				<span class="eyebrow">{t('web.byCountry')}</span>
			</div>
			<SiteCountryBars rows={countries} {loading} emptyLabel={t('web.noCountries')} />
		</section>
	</div>

	<!-- Separate metric charts (Zapstore Insights style) -->
	<section class="band metric-band">
		<div class="metric-float">
			<span class="metric-ico visits"><Impression size={22} color="var(--fg-66)" /></span>
			<span class="metric-val">{pageviewsTotal.toLocaleString()}</span>
		</div>
		<SiteMetricChart
			chartId="web-visits"
			series={visitSeries}
			labels={chartLabels}
			{loading}
			bind:hoverIndex={sharedHover}
			showDateRow={false}
			perSeriesYScale={false}
			plotFloorY={120}
			padTop={48}
		/>
	</section>

	<section class="band metric-band">
		<div class="metric-float">
			<span class="metric-ico subs" aria-hidden="true"><span class="subs-dot lg"></span></span>
			<span class="metric-val">{subscriberNewTotal.toLocaleString()}</span>
		</div>
		<SiteMetricChart
			chartId="web-subs"
			series={subSeries}
			labels={chartLabels}
			{loading}
			bind:hoverIndex={sharedHover}
			showDateRow={false}
			perSeriesYScale={false}
			plotFloorY={120}
			padTop={48}
		/>
	</section>

	{#if hasShop}
		<section class="band metric-band">
			<div class="metric-float">
				<span class="metric-ico revenue" style:color="var(--accent-2)">
					<CurrencyMark currency={shopCurrency} size={20} />
				</span>
				<span class="metric-val">{formatMoney(revenueTotal, shopCurrency)}</span>
			</div>
			<SiteMetricChart
				chartId="web-revenue"
				series={revenueSeriesSpec}
				labels={chartLabels}
				{loading}
				bind:hoverIndex={sharedHover}
				showDateRow={true}
				perSeriesYScale={false}
				plotFloorY={120}
				padTop={48}
			/>
		</section>
	{/if}

	<!-- Bottom: comments (narrow left) + glance (wide) -->
	<div class="bottom-row">
		<section class="band comments-band">
			<div class="band-head tight">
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

		<section class="band glance-band">
			<div class="band-head tight">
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
	</div>
</div>

<style>
	.dash {
		display: flex;
		flex-direction: column;
		min-width: 0;
		width: 100%;
		box-sizing: border-box;
		/* Hairline grid like Zapstore studio — not bento cards */
		border-left: 1px solid var(--shell-border, var(--fg-8));
		border-right: 1px solid var(--shell-border, var(--fg-8));
	}

	.analytics-row {
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) minmax(220px, 0.9fr);
		align-items: stretch;
		min-width: 0;
	}

	.bottom-row {
		display: grid;
		/* Comments left = country column width; glance under charts */
		grid-template-columns: minmax(220px, 0.9fr) minmax(0, 1.6fr);
		align-items: start;
		min-width: 0;
	}

	.band {
		position: relative;
		min-width: 0;
		padding: 18px 22px 20px;
		box-sizing: border-box;
		border-bottom: 1px solid var(--shell-border, var(--fg-8));
		background: transparent;
	}

	.charts-band {
		border-right: 1px solid var(--shell-border, var(--fg-8));
	}

	.countries-band {
		border-left: 0;
	}

	.comments-band {
		border-right: 1px solid var(--shell-border, var(--fg-8));
	}

	.band-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 10px;
	}

	.band-head.tight {
		margin-bottom: 12px;
		align-items: center;
	}

	.metric-counts {
		display: flex;
		flex-wrap: wrap;
		gap: 14px 22px;
		min-width: 0;
	}

	.metric-count {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.metric-ico {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		line-height: 0;
	}

	.subs-dot {
		width: 10px;
		height: 10px;
		border-radius: 999px;
		background: var(--gradient-accent-1, var(--accent-1));
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-1) 22%, transparent);
	}

	.subs-dot.lg {
		width: 12px;
		height: 12px;
	}

	.metric-val {
		font-size: 1.5rem;
		font-weight: 650;
		letter-spacing: -0.03em;
		line-height: 1.1;
		color: var(--fg);
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.metric-lab {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
		padding-top: 2px;
	}

	.metric-band .metric-float {
		position: absolute;
		top: 18px;
		left: 22px;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 10px;
		pointer-events: none;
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

	.range-wrap {
		position: relative;
		flex-shrink: 0;
	}

	.range-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 4px 6px;
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: var(--fg-33);
		cursor: pointer;
		font: inherit;
	}

	.range-btn:hover {
		background: var(--fg-8);
		color: var(--fg);
	}

	.chev {
		display: inline-flex;
		padding-top: 2px;
		line-height: 0;
		color: var(--fg-16, var(--fg-33));
	}

	.range-menu {
		position: absolute;
		top: calc(100% + 4px);
		right: 0;
		min-width: 110px;
		padding: 4px;
		border-radius: 8px;
		border: 1px solid var(--glass-border, var(--fg-8));
		background: var(--composer-bg, var(--modal-bg, var(--bg)));
		box-shadow: 0 8px 24px var(--shadow, transparent);
		z-index: 40;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.range-opt {
		display: block;
		width: 100%;
		text-align: left;
		padding: 6px 10px;
		border: 0;
		border-radius: 6px;
		background: transparent;
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--fg-66);
		cursor: pointer;
	}

	.range-opt:hover,
	.range-opt.on {
		background: var(--fg-8);
		color: var(--fg);
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin: 0 0 4px;
	}

	.leg {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
	}

	.swatch {
		display: inline-block;
		width: 10px;
		height: 10px;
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
		.analytics-row,
		.bottom-row {
			grid-template-columns: 1fr;
		}

		.charts-band,
		.comments-band {
			border-right: 0;
		}
	}
</style>
