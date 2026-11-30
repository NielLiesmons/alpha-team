<script>
	/**
	 * Recoverable route error — never leave a dead blank screen on /mail etc.
	 * Layout may already have dismissed the pre-module boot shell.
	 */
	import { page } from '$app/stores';

	const status = $derived($page.status || 500);
	const message = $derived(
		String($page.error?.message || '').trim() || 'Something went wrong loading this screen.'
	);
</script>

<main class="route-error" role="alert">
	<p class="title">Couldn’t open this page</p>
	<p class="body">{status === 404 ? 'That screen isn’t here.' : message}</p>
	<p class="actions">
		<a href="/chat">Back to Chat</a>
		<a href="/api/recover">Reload app</a>
	</p>
</main>

<style>
	.route-error {
		min-height: 100dvh;
		margin: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		padding: 24px;
		box-sizing: border-box;
		text-align: center;
		background: var(--shell, #090909);
		color: var(--fg, #eee);
		font: 500 15px/1.45 'Inter', var(--font-sans, system-ui), sans-serif;
	}

	.title {
		margin: 0;
		font-size: 1.65rem;
		font-weight: 650;
		letter-spacing: -0.02em;
		color: var(--fg-33, rgba(238, 238, 238, 0.33));
	}

	.body {
		margin: 0;
		max-width: 20rem;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--fg-16, rgba(238, 238, 238, 0.16));
	}

	.actions {
		margin: 1rem 0 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		justify-content: center;
	}

	.actions a {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 2.75rem;
		padding: 0 1.1rem;
		border-radius: 999px;
		background: var(--fg-8, rgba(238, 238, 238, 0.08));
		color: var(--fg-66, rgba(238, 238, 238, 0.66));
		text-decoration: none;
		font-size: 0.875rem;
		font-weight: 600;
	}
</style>
