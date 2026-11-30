<script>
	import Send from './icons/Send.svelte';

	/**
	 * Presentational chat composer pill — Team ChatChannelPanel chrome.
	 * Pass interactive controls via slots; `demo` renders a static bar.
	 *
	 * `send`: `"brand"` = Alpha logo (Team); `"arrow"` = upward send arrow (sites).
	 * @typedef {{
	 *   placeholder?: string,
	 *   canSend?: boolean,
	 *   expanded?: boolean,
	 *   demo?: boolean,
	 *   send?: 'brand' | 'arrow',
	 *   quote?: import('svelte').Snippet,
	 *   leading?: import('svelte').Snippet,
	 *   trailing?: import('svelte').Snippet,
	 *   children?: import('svelte').Snippet
	 * }} Props
	 * @type {Props}
	 */
	let {
		placeholder = 'Message',
		canSend = false,
		expanded = false,
		demo = false,
		send = 'brand',
		quote,
		leading,
		trailing,
		children
	} = $props();
</script>

<div class="composer-pill" class:chrome-expanded={expanded || Boolean(quote)}>
	{#if quote}
		<div class="composer-quote-wrap">
			{@render quote()}
		</div>
	{/if}

	{#if children}
		{@render children()}
	{:else}
		<div class="composer-row">
			{#if leading}
				{@render leading()}
			{:else}
				<span class="side-btn plus" aria-hidden="true">
					<svg width="18" height="18" viewBox="0 0 18 18" fill="none">
						<path
							d="M9 3.5v11M3.5 9h11"
							stroke="currentColor"
							stroke-width="1.7"
							stroke-linecap="round"
						/>
					</svg>
				</span>
			{/if}

			{#if demo}
				<span class="composer-ph">{placeholder}</span>
			{:else}
				<div class="composer-field">
					<!-- Consumer binds a real textarea via trailing/leading or wraps this component -->
				</div>
			{/if}

			{#if trailing}
				{@render trailing()}
			{:else if canSend || demo}
				<span class="side-btn send" aria-hidden="true">
					{#if send === 'arrow'}
						<Send size={14} />
					{:else}
						<svg width="14" height="15" viewBox="0 0 112 122" fill="currentColor" aria-hidden="true">
							<path
								d="M56 0c18 18 28 42 28 68 0 18-6 34-16 48L56 122 44 116C34 102 28 86 28 68 28 42 38 18 56 0Z"
							/>
						</svg>
					{/if}
				</span>
			{:else}
				<span class="side-btn mic" aria-hidden="true">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none">
						<path
							d="M12 14a3 3 0 0 0 3-3V7a3 3 0 1 0-6 0v4a3 3 0 0 0 3 3Z"
							stroke="currentColor"
							stroke-width="1.7"
						/>
						<path
							d="M19 11a7 7 0 0 1-14 0M12 18v3"
							stroke="currentColor"
							stroke-width="1.7"
							stroke-linecap="round"
						/>
					</svg>
				</span>
			{/if}
		</div>
	{/if}
</div>

<style>
	.composer-pill {
		/* Fixed equal radii — never a full pill (multi-line drafts look broken with 9999). */
		--composer-radius: 23.5px;
		--composer-quote-inset: 0.5rem;
		/* Match Team ChatComposerBar control box (pad + 1.25rem lh); inherits if set. */
		--composer-control-h: calc(0.375rem + 1.25rem + 0.4375rem);
		--composer-row-pad-y: 0.4375rem;
		--composer-row-h: calc(var(--composer-control-h) + 2 * var(--composer-row-pad-y));
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0;
		min-height: var(--composer-row-h);
		padding: 0;
		border-radius: var(--composer-radius);
		box-sizing: border-box;
		position: relative;
		isolation: isolate;
		border: 0;
		background: var(--composer-bg, color-mix(in srgb, var(--glass) 72%, transparent));
		backdrop-filter: blur(var(--glass-blur, 22px));
		-webkit-backdrop-filter: blur(var(--glass-blur, 22px));
		overflow: hidden;
		width: 100%;
	}

	.composer-pill:has(.composer-quote-wrap),
	.composer-pill:has(:global(.composer-quote-wrap)) {
		border-radius:
			calc(var(--composer-radius) - var(--composer-quote-inset))
			calc(var(--composer-radius) - var(--composer-quote-inset))
			var(--composer-radius)
			var(--composer-radius);
	}

	.composer-pill::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		padding: 1px;
		pointer-events: none;
		z-index: 1;
		background: linear-gradient(
			135deg,
			color-mix(in srgb, var(--fg, var(--ink)) 12%, transparent) 0%,
			color-mix(in srgb, var(--fg, var(--ink)) 3%, transparent) 45%,
			color-mix(in srgb, var(--fg, var(--ink)) 3%, transparent) 55%,
			color-mix(in srgb, var(--fg, var(--ink)) 9%, transparent) 100%
		);
		-webkit-mask:
			linear-gradient(#fff 0 0) content-box,
			linear-gradient(#fff 0 0);
		mask:
			linear-gradient(#fff 0 0) content-box,
			linear-gradient(#fff 0 0);
		-webkit-mask-composite: xor;
		mask-composite: exclude;
	}

	.composer-quote-wrap,
	.composer-pill :global(.composer-quote-wrap) {
		padding: var(--composer-quote-inset) var(--composer-quote-inset) 0;
		box-sizing: border-box;
		position: relative;
		z-index: 2;
	}

	.composer-pill :global(.composer-quote) {
		position: relative;
		display: flex;
		align-items: stretch;
		min-width: 0;
		width: 100%;
		border-radius: 0.5rem;
		overflow: hidden;
		background: color-mix(in srgb, var(--fg, var(--ink)) 8%, transparent);
	}

	.composer-pill :global(.composer-quote-bar) {
		width: 2.8px;
		flex-shrink: 0;
		align-self: stretch;
	}

	.composer-pill :global(.composer-quote-body) {
		flex: 1 1 auto;
		min-width: 0;
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 1px;
		padding: 0.25rem 0.5rem 0.3125rem;
		box-sizing: border-box;
	}

	.composer-pill :global(.composer-quote-name) {
		display: block;
		min-width: 0;
		padding-right: calc(var(--chrome-desk, 1.75rem) + 0.125rem);
		box-sizing: border-box;
		font-size: 0.8125rem;
		font-weight: 700;
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.composer-pill :global(.composer-quote-text) {
		display: block;
		width: 100%;
		min-width: 0;
		font-size: 0.8125rem;
		line-height: 1.35;
		color: var(--fg-66, var(--ink66));
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.composer-pill :global(.composer-quote-clear) {
		position: absolute;
		top: 0.125rem;
		right: 0.125rem;
		z-index: 3;
		width: var(--chrome-desk, 1.75rem);
		height: var(--chrome-desk, 1.75rem);
		display: grid;
		place-items: center;
		margin: 0;
		padding: 0;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--fg-33, var(--ink33));
		font-size: 1.125rem;
		line-height: 1;
		cursor: pointer;
		transform: translate(2px, -3px);
	}

	.composer-row {
		display: flex;
		align-items: flex-end;
		gap: 0.4375rem;
		min-height: var(--composer-row-h);
		padding: var(--composer-row-pad-y);
		box-sizing: border-box;
		position: relative;
		z-index: 2;
	}

	.composer-pill.chrome-expanded .composer-row {
		padding-top: 0.25rem;
	}

	.side-btn {
		width: var(--composer-control-h);
		height: var(--composer-control-h);
		flex-shrink: 0;
		display: grid;
		place-items: center;
		padding: 0;
		border: 0;
		border-radius: 9999px;
		box-sizing: border-box;
	}

	.side-btn.plus {
		background: color-mix(in srgb, var(--fg, var(--ink)) 12%, transparent);
		color: var(--fg-66, var(--ink66));
	}

	.side-btn.mic {
		background: transparent;
		color: var(--fg-33, var(--ink33));
	}

	.side-btn.send {
		background: var(--gradient-accent-1);
		color: #fff;
	}

	.composer-field {
		flex: 1;
		min-width: 0;
		max-height: 140px;
		display: flex;
		align-items: flex-end;
	}

	.composer-ph {
		flex: 1;
		min-width: 0;
		padding: 0.375rem 0.25rem 0.4375rem;
		color: var(--fg-33, var(--ink33));
		font-size: 0.9375rem;
		font-weight: 500;
		line-height: 1.25rem;
		text-align: left;
	}
</style>
