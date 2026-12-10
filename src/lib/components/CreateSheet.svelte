<!-- Re-export from @alpha/ui (shared design system). -->
<script>
	import CreateSheet from '@alpha/ui/CreateSheet.svelte';

	let {
		open = false,
		label = 'Create',
		fullscreen = false,
		tall = false,
		dragDismiss = true,
		onclose = () => {},
		children
	} = $props();
</script>

<CreateSheet {open} {label} {fullscreen} {tall} {dragDismiss} {onclose}
	>{@render children?.()}</CreateSheet
>
