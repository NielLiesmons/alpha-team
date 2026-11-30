<script>
	/**
	 * Shared circular profile pic — Inter initials, email/name hue hash,
	 * optional `pictureUrl` for real photos. Used by Team, Bley, Niel.
	 */
	import {
		stringToColor,
		profileTextColor,
		profileColorSeed,
		readDocumentIsDark
	} from './profile-color.js';
	import { onMount } from 'svelte';

	/**
	 * @type {{
	 *   name?: string,
	 *   email?: string,
	 *   size?: number,
	 *   pictureUrl?: string | null,
	 *   bare?: boolean,
	 *   dark?: boolean | null
	 * }}
	 */
	let {
		name = '',
		email = '',
		size = 24,
		pictureUrl = /** @type {string | null} */ (null),
		/** Skip hairline ring (e.g. stacked reaction pfps). */
		bare = false,
		/** Override theme; `null` = follow `data-theme` / prefers-color-scheme. */
		dark = /** @type {boolean | null} */ (null)
	} = $props();

	let autoDark = $state(true);

	onMount(() => {
		autoDark = readDocumentIsDark();
		const root = document.documentElement;
		const mo = new MutationObserver(() => {
			autoDark = readDocumentIsDark();
		});
		mo.observe(root, { attributes: true, attributeFilter: ['data-theme', 'class'] });
		const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
		/** @param {MediaQueryListEvent} e */
		const onMq = (e) => {
			if (!root.dataset.theme) autoDark = e.matches;
		};
		mq?.addEventListener?.('change', onMq);
		return () => {
			mo.disconnect();
			mq?.removeEventListener?.('change', onMq);
		};
	});

	const isDark = $derived(dark == null ? autoDark : dark);
	const initial = $derived(name?.trim()?.[0]?.toUpperCase() ?? '');
	const color = $derived(stringToColor(profileColorSeed(email, name)));
	const text = $derived(profileTextColor(color, isDark));
	const bg = $derived(
		name?.trim()
			? `rgba(${color.r}, ${color.g}, ${color.b}, 0.24)`
			: 'color-mix(in srgb, var(--fg, var(--ink)) 10%, transparent)'
	);
	/* `size` is design-px at --ui-scale:1; render rem so avatars track root rem. */
	const rem = $derived(size / 16);
	const fontSizeRem = $derived(Math.round(size * 0.56) / 16);
	const iconWRem = $derived(Math.round(size * 0.42) / 16);
	const iconHRem = $derived(Math.round(Math.round(size * 0.42) * (20 / 16)) / 16);
	const hasPicture = $derived(Boolean(pictureUrl && String(pictureUrl).trim()));
</script>

<div
	class="profile-pic"
	class:bare
	style:width="{rem}rem"
	style:height="{rem}rem"
	aria-hidden="true"
>
	<div class="inner" style:background={bg} style:color={text} style:font-size="{fontSizeRem}rem">
		{#if hasPicture}
			<img class="photo" src={pictureUrl} alt="" />
		{:else if initial}
			{initial}
		{:else}
			<!-- Zapstore person glyph (head + shoulders) -->
			<svg
				class="user-icon"
				style:width="{iconWRem}rem"
				style:height="{iconHRem}rem"
				viewBox="0 0 16 20"
				fill="currentColor"
				aria-hidden="true"
			>
				<path
					d="M16 16.2353C16 18.3145 12.4183 20 8 20C3.58172 20 0 18.3145 0 16.2353C0 14.1561 3.58172 12.4706 8 12.4706C12.4183 12.4706 16 14.1561 16 16.2353Z"
				/>
				<path
					d="M12.8 4.70588C12.8 7.30487 10.651 9.41177 8 9.41177C5.34903 9.41177 3.2 7.30487 3.2 4.70588C3.2 2.1069 5.34903 0 8 0C10.651 0 12.8 2.1069 12.8 4.70588Z"
				/>
			</svg>
		{/if}
	</div>
</div>

<style>
	.profile-pic {
		flex-shrink: 0;
		border-radius: 50%;
	}

	.inner {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		border: 0.33px solid var(--white16, color-mix(in srgb, var(--fg, var(--ink)) 16%, transparent));
		display: flex;
		align-items: center;
		justify-content: center;
		/* Never inherit display/Ovo from marketing chrome — Inter like Team. */
		font-family: 'Inter', var(--font-sans), var(--font), system-ui, sans-serif;
		font-weight: 700;
		line-height: 1;
		overflow: hidden;
		user-select: none;
	}

	.profile-pic.bare .inner {
		border: 0;
	}

	.photo {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.user-icon {
		flex-shrink: 0;
		opacity: 0.85;
	}
</style>
