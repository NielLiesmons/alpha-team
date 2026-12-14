<!-- Re-export from @alpha/ui (shared design system). -->
<script>
	import FeedEmpty from '@alpha/ui/FeedEmpty.svelte';

	/** @type {{ title: string, body?: string, class?: string }} */
	let { title, body = '', class: className = '' } = $props();
</script>

<FeedEmpty {title} {body} class={className} />
