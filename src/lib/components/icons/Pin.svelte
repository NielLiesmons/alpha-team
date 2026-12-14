<!-- Re-export from @alpha/ui (shared design system). -->
<script>
	import Pin from '@alpha/ui/icons/Pin.svelte';

	/** @type {{ size?: number, className?: string }} */
	let { size = 14, className = '' } = $props();
</script>

<Pin {size} {className} />
