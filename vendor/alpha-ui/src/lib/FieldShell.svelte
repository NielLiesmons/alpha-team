<script>
	/**
	 * Single-line field with primary CTA inside the shell (Subscribe / invite / create).
	 * Put the text input first, then PrimaryButton (or primary CTA) as trailing child.
	 * Never place the CTA under/beside the shell.
	 *
	 * @type {{ class?: string, children?: import('svelte').Snippet }}
	 */
	let { class: className = '', children } = $props();
</script>

<div class="alpha-field-shell {className}">
	{@render children?.()}
</div>
