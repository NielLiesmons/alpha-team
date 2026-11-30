<script>
	/**
	 * Thin Team wrapper around shared @alpha/ui ProfilePic.
	 * Keeps `themeChoice` so gray/dark match Team before data-theme settles.
	 */
	import SharedProfilePic from '@alpha/ui/ProfilePic.svelte';
	import { themeChoice } from '$lib/theme.svelte.js';

	let {
		name = '',
		email = '',
		size = 24,
		pictureUrl = /** @type {string | null} */ (null),
		bare = false
	} = $props();

	const dark = $derived.by(() => {
		const choice = themeChoice.value;
		if (choice === 'light') return false;
		if (choice === 'gray' || choice === 'dark') return true;
		if (typeof document === 'undefined') return true;
		return document.documentElement.dataset.theme !== 'light';
	});
</script>

<SharedProfilePic {name} {email} {size} {pictureUrl} {bare} dark={dark} />
