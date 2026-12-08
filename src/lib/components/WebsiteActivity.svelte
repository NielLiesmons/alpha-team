<script>
	/**
	 * Website Dashboard — wide list+detail.
	 * Top: visits + subscribers chart beside countries (desktop).
	 * Below: comment notifications (Chat activity density).
	 */
	import { onMount } from 'svelte';
	import ProfilePic from '$lib/components/ProfilePic.svelte';
	import Reply from '$lib/components/icons/Reply.svelte';
	import SiteCountryBars from '$lib/components/website/SiteCountryBars.svelte';
	import SiteVisitsChart from '$lib/components/website/SiteVisitsChart.svelte';
	import {
		audiences,
		moderationComments,
		persistApproveComment,
		persistBanComment,
		persistRejectComment,
		pubsUi,
		refreshPublications
	} from '$lib/publications.svelte.js';
	import { fetchAnalyticsSummary, fetchAudienceMembers, getAdminToken } from '$lib/mail-api.js';
	import { t } from '$lib/i18n.svelte.js';

	let busy = $state('');
	let days = $state(7);
	let loading = $state(true);
	/** @type {any} */
	let summary = $state(null);
	let analyticsError = $state('');
	/** @type {{ date: string, count: number }[]} */
	let subscriberSeries = $state([]);
	let subscriberTotal = $state(0);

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
			subscriberTotal = 0;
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
			subscriberTotal =
				Number(aud?.member_count) ||
				items.filter((m) => String(m.status || 'subscribed') !== 'unsubscribed').length;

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
			let running = 0;
			/* Prefill with people who joined before the window. */
			if (seriesDates.length) {
				const start = seriesDates[0];
				for (const [day, n] of byDay) {
					if (day < start) running += n;
				}
			}
			subscriberSeries = seriesDates.map((date) => {
				running += byDay.get(date) || 0;
				return { date, count: running };
			});
		} catch {
			subscriberSeries = [];
			const aud = audiences.find((a) => a.id === 'subscribers') || audiences[0];
			subscriberTotal = Number(aud?.member_count) || 0;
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

	const pageviewsTotal = $derived(Number(summary?.pageviews) || 0);
	const series = $derived.by(() => {
		const base = Array.isArray(summary?.series) ? summary.series : [];
		const subMap = new Map(subscriberSeries.map((s) => [s.date, s.count]));
		return base.map((p) => ({
			date: p.date,
			pageviews: Number(p.pageviews) || 0,
			uniques: Number(p.uniques) || 0,
			subscribers: subMap.has(p.date) ? subMap.get(p.date) : undefined
		}));
	});
	const countries = $derived(Array.isArray(summary?.countries) ? summary.countries : []);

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

	/** @param {number | string | undefined} ts */
	function formatWhen(ts) {
		if (!ts) return '';
		const d = new Date(ts);
		if (Number.isNaN(d.getTime())) return '';
		return d.toLocaleString(undefined, {
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	/** @param {any} c */
	function authorName(c) {
		return c.author_display || c.author_name || c.author_email || '—';
	}
</script>

<div class="dash">
	<div class="top-row">
		<section class="panel chart-panel">
			<div class="panel-head">
				<div class="metrics">
					<div class="metric-block">
						<span class="eyebrow">{t('web.visits')}</span>
						<span class="metric">{pageviewsTotal.toLocaleString()}</span>
					</div>
					<div class="metric-block">
						<span class="eyebrow">{t('web.subscribers')}</span>
						<span class="metric">{subscriberTotal.toLocaleString()}</span>
					</div>
				</div>
				<div class="timeframes" role="group" aria-label={t('web.timeframe')}>
					<button type="button" class="tf" class:on={days === 7} onclick={() => (days = 7)}>
						{t('web.days7')}
					</button>
					<button type="button" class="tf" class:on={days === 30} onclick={() => (days = 30)}>
						{t('web.days30')}
					</button>
				</div>
			</div>
			{#if !getAdminToken()}
				<p class="hint">{t('pub.addToken')}</p>
			{:else if analyticsError}
				<p class="hint">{analyticsError}</p>
			{:else if !loading && pageviewsTotal === 0 && subscriberTotal === 0}
				<p class="hint">{t('web.noVisits')}</p>
			{/if}
			<div class="legend" aria-hidden="true">
				<span class="leg"><i class="swatch visits"></i>{t('web.visits')}</span>
				<span class="leg"><i class="swatch subs"></i>{t('web.subscribers')}</span>
			</div>
			<SiteVisitsChart {series} {loading} secondaryKey="subscribers" />
		</section>

		<section class="panel countries-panel">
			<div class="panel-head">
				<span class="eyebrow">{t('web.byCountry')}</span>
			</div>
			<SiteCountryBars rows={countries} {loading} emptyLabel={t('web.noCountries')} />
		</section>
	</div>

	<section class="panel comments-panel">
		<div class="panel-head">
			<span class="eyebrow">{t('web.comments')}</span>
			<span class="count">{moderationComments.length}</span>
		</div>
		{#if !getAdminToken()}
			<p class="hint">{t('pub.addToken')}</p>
		{:else if pubsUi.error}
			<p class="hint">
				{pubsUi.error}
				<button type="button" class="linkish" onclick={() => refreshPublications()}>{t('common.retry')}</button>
			</p>
		{:else if moderationComments.length === 0}
			<p class="hint empty-title">{t('web.activityEmpty')}</p>
		{:else}
			<ul class="notif-list">
				{#each moderationComments as c (c.id)}
					<li class="notif-row">
						<span class="pfp" aria-hidden="true">
							<ProfilePic name={authorName(c)} email={c.author_email || ''} size={36} />
							<span class="badge">
								<span class="badge-glyph"><Reply size={12} /></span>
							</span>
						</span>
						<div class="copy">
							<div class="line1">
								<span class="who">{authorName(c)}</span>
								<span class="verb">{t('web.commented')}</span>
								<span class="when">{formatWhen(c.created_at)}</span>
							</div>
							<p class="preview">{c.body}</p>
							{#if c.post_slug || c.status}
								<div class="trail">
									{#if c.post_slug}<span>{c.post_slug}</span>{/if}
									{#if c.status}<span>{c.status}</span>{/if}
								</div>
							{/if}
							<div class="acts">
								{#if c.status !== 'approved'}
									<button
										type="button"
										class="pill"
										disabled={busy === c.id}
										onclick={() => void approve(c.id)}>{t('pub.approve')}</button
									>
								{/if}
								<button
									type="button"
									class="pill"
									disabled={busy === c.id}
									onclick={() => void reject(c.id)}>{t('pub.reject')}</button
								>
								<button
									type="button"
									class="pill danger"
									disabled={busy === c.id}
									onclick={() => void ban(c.id)}>{t('pub.banEmail')}</button
								>
							</div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>

<style>
	.dash {
		display: flex;
		flex-direction: column;
		gap: 12px;
		box-sizing: border-box;
		max-width: 1200px;
		margin: 0 auto;
		width: 100%;
	}

	.top-row {
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) minmax(220px, 0.9fr);
		gap: 12px;
		align-items: stretch;
	}

	.panel {
		min-width: 0;
		padding: 14px 14px 16px;
		border-radius: 16px;
		background: var(--fg-4);
		box-sizing: border-box;
	}

	.panel-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 8px;
	}

	.metrics {
		display: flex;
		flex-wrap: wrap;
		gap: 18px 28px;
		min-width: 0;
	}

	.metric-block {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.eyebrow {
		font-size: var(--eyebrow-size, 0.6875rem);
		font-weight: var(--eyebrow-weight, 600);
		text-transform: uppercase;
		letter-spacing: var(--eyebrow-tracking, 0.16em);
		color: var(--eyebrow-color, var(--fg-33));
	}

	.metric {
		font-size: 1.75rem;
		font-weight: 700;
		letter-spacing: -0.03em;
		line-height: 1.15;
		color: var(--fg);
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.count {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--fg-33);
		padding-top: 2px;
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.timeframes {
		display: flex;
		gap: 4px;
		flex-shrink: 0;
	}

	.tf {
		height: 28px;
		padding: 0 10px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--fg-33);
		font: inherit;
		font-size: 0.75rem;
		font-weight: 600;
		cursor: pointer;
	}

	.tf.on,
	.tf:hover {
		background: var(--fg-8);
		color: var(--fg);
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin: 0 0 6px;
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
		background: var(--fg);
	}

	.swatch.subs {
		background: var(--fg-33);
	}

	.hint {
		margin: 0 0 10px;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--fg-33);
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

	.notif-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}

	.notif-row {
		display: flex;
		align-items: flex-start;
		gap: 16px;
		padding: 12px 2px;
		border-radius: 12px;
		box-sizing: border-box;
	}

	.notif-row + .notif-row {
		border-top: 1px solid var(--fg-8);
	}

	.pfp {
		position: relative;
		flex-shrink: 0;
		width: 36px;
		height: 36px;
		line-height: 0;
		margin-top: 2px;
	}

	.badge {
		position: absolute;
		right: -12px;
		bottom: -4px;
		width: 28px;
		height: 28px;
		display: grid;
		place-items: center;
		border-radius: 9999px;
		box-sizing: border-box;
		border: 1px solid transparent;
		background:
			linear-gradient(var(--glass), var(--glass)) padding-box,
			var(--glass-shine) border-box;
		backdrop-filter: blur(var(--glass-blur));
		-webkit-backdrop-filter: blur(var(--glass-blur));
		color: var(--fg-66);
		line-height: 0;
		pointer-events: none;
	}

	.badge-glyph {
		display: grid;
		place-items: center;
		line-height: 0;
	}

	.copy {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.line1 {
		display: flex;
		align-items: baseline;
		gap: 6px;
		min-width: 0;
		font-size: 0.875rem;
		line-height: 1.25;
	}

	.who {
		font-weight: 600;
		color: var(--fg);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.verb {
		font-weight: 500;
		color: var(--fg-33);
		flex-shrink: 0;
	}

	.when {
		margin-left: auto;
		flex-shrink: 0;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
		padding-right: 2px;
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.preview {
		margin: 0;
		font-size: 0.8125rem;
		font-weight: 500;
		line-height: 1.35;
		color: var(--fg-66);
		white-space: pre-wrap;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.trail {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
	}

	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 4px;
	}

	.pill {
		height: 28px;
		padding: 0 12px;
		border: 0;
		border-radius: 999px;
		background: var(--fg-8);
		color: var(--fg-66);
		font: inherit;
		font-size: 0.75rem;
		font-weight: 600;
		cursor: pointer;
	}

	.pill:hover:not(:disabled) {
		color: var(--fg);
	}

	.pill.danger {
		color: var(--accent-3, var(--destructive, var(--fg-66)));
	}

	.pill:disabled {
		opacity: 0.45;
		cursor: default;
	}

	@media (max-width: 899px) {
		.top-row {
			grid-template-columns: 1fr;
		}
	}
</style>
