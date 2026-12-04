<!-- Re-export from @alpha/ui (shared design system). -->
<script>
	import Modal from '@alpha/ui/Modal.svelte';

	let {
		open = $bindable(false),
		label = 'Dialog',
		/** Enable drag-down dismiss on mobile (gesture only - no handle UI) */
		dragDismiss = true,
		/** 'default' | 'media' - media ≈ 70vw × 90vh desktop viewer */
		size = 'default',
		children
	} = $props();
</script>

<Modal bind:open {label} {dragDismiss} {size}>{@render children?.()}</Modal>
