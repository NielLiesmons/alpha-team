<script>
	/**
	 * Standard list-chrome filter control for the notifications column.
	 * FloatPanel + DS popover rows (icon before every item).
	 * @type {{
	 *   value?: string,
	 *   options?: { id: string, label: string, icon?: import('svelte').Component<any> }[],
	 *   label?: string,
	 *   onchange?: (id: string) => void
	 * }}
	 */
	import FloatPanel from './FloatPanel.svelte';
	import ChevronRight from './icons/ChevronRight.svelte';
	import Check from '@alpha/ui/icons/Check.svelte';

	let {
		value = 'all',
		options = /** @type {{ id: string, label: string, icon?: import('svelte').Component<any> }[]} */ ([]),
		label = 'Filter',
		onchange = /** @type {(id: string) => void} */ (() => {})
	} = $props();

	let open = $state(false);
	/** @type {HTMLButtonElement | undefined} */
	let btn = $state();
	const active = $derived(value !== 'all');
</script>

<div class="notif-filter-wrap">
	<button
		bind:this={btn}
		type="button"
		class="chrome-btn"
		class:on={active || open}
		aria-label={label}
		aria-expanded={open}
		aria-haspopup="listbox"
		onclick={() => (open = !open)}
	>
		<svg class="chrome-ico" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path
				d="M2.5 4h11M4.5 8h7M6.5 12h3"
				stroke="currentColor"
				stroke-width="1.5"
				stroke-linecap="round"
			/>
		</svg>
	</button>
	<FloatPanel
		{open}
		anchor={btn}
		placement="below"
		align="end"
		width={200}
		maxHeight={280}
		onclose={() => (open = false)}
	>
		<div class="alpha-popover-list" role="listbox" aria-label={label}>
			{#each options as opt (opt.id)}
				{@const Icon = opt.icon}
				<button
					type="button"
					class="alpha-popover-item"
					class:on={value === opt.id}
					role="option"
					aria-selected={value === opt.id}
					onclick={() => {
						onchange(opt.id);
						open = false;
					}}
				>
					<span class="alpha-popover-ico" aria-hidden="true">
						{#if Icon}
							<Icon size={16} />
						{:else}
							<ChevronRight size={14} />
						{/if}
					</span>
					<span class="alpha-popover-label">{opt.label}</span>
					<span class="alpha-popover-check" aria-hidden="true">
						{#if value === opt.id}
							<Check size={14} />
						{/if}
					</span>
				</button>
			{/each}
		</div>
	</FloatPanel>
</div>

<style>
	.notif-filter-wrap {
		position: relative;
		flex-shrink: 0;
	}

	/* Match UiShell list filter + ChromeActionButton desktop glass rounded square */
	.chrome-btn {
		width: var(--chrome-desk, 1.75rem);
		height: var(--chrome-desk, 1.75rem);
		margin: 0;
		padding: 0;
		display: grid;
		place-items: center;
		border: 1px solid transparent;
		border-radius: var(--chrome-radius-desk, 0.625rem);
		background:
			linear-gradient(var(--glass), var(--glass)) padding-box,
			var(--glass-shine) border-box;
		color: var(--fg-66);
		cursor: pointer;
		box-sizing: border-box;
		backdrop-filter: blur(var(--glass-blur));
		-webkit-backdrop-filter: blur(var(--glass-blur));
		-webkit-tap-highlight-color: transparent;
		transition: transform 0.15s var(--ease, cubic-bezier(0.22, 1, 0.36, 1));
	}

	.chrome-btn:hover,
	.chrome-btn.on,
	.chrome-btn[aria-expanded='true'] {
		transform: scale(1.06);
	}

	.chrome-btn:active {
		transform: scale(0.96);
	}

	.chrome-ico {
		display: block;
		width: var(--chrome-icon-desk, 1rem);
		height: var(--chrome-icon-desk, 1rem);
	}

	@media (max-width: 767px) {
		.chrome-btn {
			width: var(--chrome-mobile, 2.75rem);
			height: var(--chrome-mobile, 2.75rem);
			border-radius: 9999px;
		}

		.chrome-btn:hover,
		.chrome-btn.on,
		.chrome-btn[aria-expanded='true'] {
			transform: scale(1.04);
		}

		.chrome-ico {
			width: var(--chrome-icon-md, 1.25rem);
			height: var(--chrome-icon-md, 1.25rem);
		}
	}
</style>
