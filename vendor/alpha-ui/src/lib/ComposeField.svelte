<script>
	/**
	 * Multi-line compose — Bley contact pattern.
	 * Optional title row + one hairline + body with absolute Save/Send in the body.
	 * Never a foot row with border-top under the textarea.
	 *
	 * @type {{
	 *   class?: string,
	 *   title?: import('svelte').Snippet,
	 *   body: import('svelte').Snippet,
	 *   action?: import('svelte').Snippet,
	 *   actionInShell?: boolean
	 * }}
	 */
	let {
		class: className = '',
		title,
		body,
		action,
		actionInShell = false
	} = $props();
</script>

<div class="alpha-compose {className}">
	{#if title}
		{@render title()}
		<div class="alpha-compose-rule" aria-hidden="true"></div>
	{/if}
	{#if action && !actionInShell}
		<div class="alpha-compose-body-wrap">
			{@render body()}
			<div class="alpha-compose-send">
				{@render action()}
			</div>
		</div>
	{:else}
		{@render body()}
		{#if action && actionInShell}
			<div class="alpha-compose-send in-shell">
				{@render action()}
			</div>
		{/if}
	{/if}
</div>
