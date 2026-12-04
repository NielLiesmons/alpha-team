<script>
	/**
	 * Copy - shared Zapstore clipboard glyph from `@alpha/ui`.
	 * @type {{ size?: number, className?: string, strokeWidth?: number | string }}
	 */
	import UiCopy from '@alpha/ui/icons/Copy.svelte';

	let { size = 16, className = '', strokeWidth: _strokeWidth = 1.5 } = $props();
</script>

<UiCopy {size} {className} />
