<script module>
	const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

	/** @param {string | undefined} iso */
	export function labelForIso(iso) {
		if (!iso) return '';
		const d = new Date(`${iso}T12:00:00Z`);
		if (Number.isNaN(d.getTime())) return iso;
		return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
	}
</script>

<script>
	/**
	 * Zapstore DownloadChart subset for Website Dashboard.
	 * Multi-series with per-series Y scale, linked hover, and dimmed zero-flat runs.
	 *
	 * @typedef {{
	 *   id: string,
	 *   counts: number[],
	 *   color0: string,
	 *   color1: string,
	 *   glowColor?: string,
	 *   glowOpacity?: number,
	 *   dotColor?: string,
	 *   dotBackdrop?: string | null,
	 *   badgeBg?: string,
	 *   badgeFg?: string,
	 *   format?: (n: number) => string
	 * }} MetricSeries
	 */
	let {
		/** @type {MetricSeries[]} */
		series = [],
		/** @type {string[]} */
		labels = [],
		loading = false,
		plotFloorY = 140,
		padTop = 28,
		padBottom = 12,
		chartId = 'smc',
		/** @type {number | null} */
		hoverIndex = $bindable(null),
		showDateRow = true,
		/** Independent 0..max scale per series (combined overlay). */
		perSeriesYScale = true
	} = $props();

	const DAYS = $derived(Math.max(1, labels.length || series[0]?.counts?.length || 7));
	const xDenom = $derived(Math.max(1, DAYS - 1));
	const dayLabels = $derived(
		labels.length ? labels : Array.from({ length: DAYS }, (_, i) => String(i + 1))
	);

	const SVG_H = $derived(plotFloorY + padBottom);

	let containerEl = $state(/** @type {HTMLDivElement | null} */ (null));
	let W = $state(400);

	$effect(() => {
		if (loading) hoverIndex = null;
	});

	$effect(() => {
		if (!containerEl) return;
		W = containerEl.clientWidth || 400;
		const ro = new ResizeObserver(([e]) => {
			W = e.contentRect.width;
		});
		ro.observe(containerEl);
		return () => ro.disconnect();
	});

	const RIGHT_ZONE = 14;
	const BADGE_H = 24;
	/** Zero-flat runs render at this opacity (Zapstore DownloadChart). */
	const ZERO_OPACITY = 1 / 3;

	/** Wider for money labels; keep visits/subs compact. */
	function badgeW(/** @type {string | number} */ val) {
		const s = String(val);
		return Math.max(44, Math.min(72, 18 + s.length * 7));
	}

	/** @param {number[]} data */
	function extent(data) {
		return Math.max(1, ...(data.length ? data : [0]));
	}

	/**
	 * Split the smooth line into zero-flat vs active runs so zero traces stay dim.
	 * @param {number[]} data
	 * @param {number} cW
	 * @param {number} cH
	 * @param {number} maxV
	 * @returns {{ faded: boolean, d: string }[]}
	 */
	function buildSegmentedPaths(data, cW, cH, maxV) {
		if (!data?.length) return [];
		const pts = data.map((v, i) => [
			(i / xDenom) * cW,
			padTop + cH - (v / maxV) * cH
		]);
		if (pts.length === 1) {
			return [
				{
					faded: data[0] === 0,
					d: `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`
				}
			];
		}
		/** @type {{ faded: boolean, d: string }[]} */
		const out = [];
		let i = 1;
		while (i < pts.length) {
			const faded = data[i - 1] === 0 && data[i] === 0;
			let d = `M ${pts[i - 1][0].toFixed(2)} ${pts[i - 1][1].toFixed(2)}`;
			while (i < pts.length) {
				const edgeFaded = data[i - 1] === 0 && data[i] === 0;
				if (edgeFaded !== faded) break;
				const cpx = ((pts[i - 1][0] + pts[i][0]) / 2).toFixed(2);
				d += ` C ${cpx} ${pts[i - 1][1].toFixed(2)} ${cpx} ${pts[i][1].toFixed(2)} ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`;
				i++;
			}
			out.push({ faded, d });
		}
		return out;
	}

	const chart = $derived.by(() => {
		const cW = Math.max(1, W - RIGHT_ZONE);
		const cH = Math.max(1, plotFloorY - padTop);
		const globalMax = extent(series.flatMap((s) => s.counts || []));
		/** @type {{ id: string, segments: { faded: boolean, d: string }[], endX: number, endY: number, maxV: number, counts: number[] }[]} */
		const lines = series.map((s) => {
			const counts = Array.isArray(s.counts) ? s.counts : [];
			const padded =
				counts.length === DAYS
					? counts
					: counts.length > DAYS
						? counts.slice(-DAYS)
						: [...Array(DAYS - counts.length).fill(0), ...counts];
			const maxV = perSeriesYScale ? extent(padded) : globalMax;
			const endI = DAYS - 1;
			const endX = (endI / xDenom) * cW;
			const endY = padTop + cH - ((padded[endI] || 0) / maxV) * cH;
			return {
				id: s.id,
				segments: buildSegmentedPaths(padded, cW, cH, maxV),
				endX,
				endY,
				maxV,
				counts: padded
			};
		});
		const lineX = lines[0]?.endX ?? cW;
		return { cW, cH, lines, lineX, globalMax };
	});

	const activeIndex = $derived(hoverIndex ?? DAYS - 1);
	const activeX = $derived((activeIndex / xDenom) * chart.cW);
	const activeLabel = $derived(dayLabels[activeIndex] ?? '');
	const pillX = $derived(Math.max(36, Math.min(W - 36, activeX)));
	const badgeLeft = $derived(activeX + 10 + 52 > chart.cW);

	function updateHover(/** @type {PointerEvent} */ event) {
		if (loading) return;
		const el = /** @type {SVGSVGElement} */ (event.currentTarget);
		const rect = el.getBoundingClientRect();
		const x = event.clientX - rect.left;
		hoverIndex = Math.max(0, Math.min(DAYS - 1, Math.round((x / chart.cW) * xDenom)));
	}

	function handleLeave(/** @type {PointerEvent} */ event) {
		if (event.pointerType === 'mouse') hoverIndex = null;
	}
</script>

<div class="chart-wrap" bind:this={containerEl}>
	{#if W > 0}
		<div class="chart-body" aria-busy={loading}>
			<svg
				class="chart-svg"
				class:loading
				width={W}
				height={SVG_H}
				viewBox="0 0 {W} {SVG_H}"
				xmlns="http://www.w3.org/2000/svg"
				aria-hidden="true"
				overflow="visible"
				onpointerdown={updateHover}
				onpointermove={updateHover}
				onpointerleave={handleLeave}
			>
				<defs>
					{#each series as s, i (s.id)}
						<linearGradient
							id="{chartId}-line-{i}"
							x1="0"
							y1="0"
							x2={chart.lineX}
							y2="0"
							gradientUnits="userSpaceOnUse"
						>
							<stop offset="0%" stop-color={s.color0} />
							<stop offset="100%" stop-color={s.color1} />
						</linearGradient>
						<filter id="{chartId}-glow-{i}" x="-20%" y="-250%" width="140%" height="600%">
							<feGaussianBlur in="SourceGraphic" stdDeviation="8" />
						</filter>
					{/each}
				</defs>

				{#if !loading}
					{#each chart.lines as line, i (line.id)}
						{@const s = series[i]}
						{#if s}
							{@const glowOp = s.glowOpacity ?? 0.22}
							{#each line.segments as seg, si (`${line.id}-${si}`)}
								{#if seg.d}
									<path
										d={seg.d}
										stroke={s.glowColor || s.color0}
										stroke-width="6"
										fill="none"
										filter="url(#{chartId}-glow-{i})"
										opacity={seg.faded ? glowOp * ZERO_OPACITY : glowOp}
									/>
									<path
										d={seg.d}
										stroke="url(#{chartId}-line-{i})"
										stroke-width="2.6"
										fill="none"
										opacity={seg.faded ? ZERO_OPACITY : 1}
									/>
								{/if}
							{/each}
						{/if}
					{/each}

					<line
						x1={activeX}
						y1={padTop}
						x2={activeX}
						y2={SVG_H}
						stroke={hoverIndex != null ? 'var(--fg-33)' : 'var(--fg-8)'}
						stroke-width="1"
						pointer-events="none"
					/>

					{#each chart.lines as line, i (line.id)}
						{@const s = series[i]}
						{#if s}
							{@const y =
								hoverIndex == null
									? line.endY
									: padTop + chart.cH - ((line.counts[activeIndex] || 0) / line.maxV) * chart.cH}
							{@const x = hoverIndex == null ? line.endX : activeX}
							{#if s.dotBackdrop}
								<circle cx={x} cy={y} r="5" fill={s.dotBackdrop} pointer-events="none" />
							{/if}
							<circle
								cx={x}
								cy={y}
								r="5"
								fill={s.dotColor || s.color1}
								pointer-events="none"
							/>
						{/if}
					{/each}

					{#if hoverIndex != null}
						{#each chart.lines as line, i (line.id)}
							{@const s = series[i]}
							{#if s}
								{@const raw = line.counts[activeIndex] || 0}
								{@const label = s.format ? s.format(raw) : String(raw)}
								{@const bw = badgeW(label)}
								{@const y = padTop + chart.cH - (raw / line.maxV) * chart.cH}
								<rect
									x={badgeLeft ? activeX - 10 - bw : activeX + 10}
									y={y - BADGE_H / 2}
									width={bw}
									height={BADGE_H}
									rx="6"
									fill={s.badgeBg || 'var(--fg-8)'}
									pointer-events="none"
								/>
								<text
									x={badgeLeft ? activeX - 10 - bw / 2 : activeX + 10 + bw / 2}
									y={y}
									text-anchor="middle"
									dominant-baseline="middle"
									font-size="12"
									font-weight="700"
									fill={s.badgeFg || 'var(--fg)'}
									pointer-events="none"
								>{label}</text>
							{/if}
						{/each}
					{/if}
				{/if}
			</svg>

			{#if showDateRow}
				<div class="date-row">
					<div class="date-pill" class:on={hoverIndex != null} style="left: {pillX}px;">
						{activeLabel}
					</div>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.chart-wrap {
		width: 100%;
		position: relative;
		overflow: visible;
	}

	.chart-body {
		position: relative;
		width: 100%;
	}

	.chart-svg {
		display: block;
		cursor: crosshair;
		touch-action: none;
		mask-image: linear-gradient(to right, transparent 0px, black 12px);
		-webkit-mask-image: linear-gradient(to right, transparent 0px, black 12px);
	}

	.chart-svg.loading {
		pointer-events: none;
		cursor: default;
		opacity: 0.35;
	}

	.date-row {
		position: relative;
		height: 26px;
	}

	.date-pill {
		position: absolute;
		height: 26px;
		background: var(--fg-8);
		border-radius: 8px;
		display: inline-flex;
		align-items: center;
		padding: 0 12px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
		white-space: nowrap;
		line-height: 1;
		transform: translateX(-50%);
		pointer-events: none;
		font-family: var(--font-sans, Inter, system-ui, sans-serif);
	}

	.date-pill.on {
		color: var(--fg);
	}
</style>
