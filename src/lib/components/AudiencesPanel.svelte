<script>
	/**
	 * Audience detail (3rd column) — Files-folder language:
	 * hero meta, FieldShell email+Add, flush member rows with PFP + subtle @domain,
	 * click / right-click → design-system popover (copy / remove).
	 * Import CSV + delete list live in DetailColumn top-bar ⋮.
	 */
	import { onMount } from 'svelte';
	import ChevronDown from '@alpha/ui/icons/ChevronDown.svelte';
	import FieldShell from '@alpha/ui/FieldShell.svelte';
	import FeedEmpty from '$lib/components/FeedEmpty.svelte';
	import PrimaryButton from '$lib/components/PrimaryButton.svelte';
	import ProfilePic from '$lib/components/ProfilePic.svelte';
	import DropdownMenu from '$lib/components/DropdownMenu.svelte';
	import Copy from '$lib/components/icons/Copy.svelte';
	import Trash from '$lib/components/icons/Trash.svelte';
	import {
		audiences,
		campaigns,
		loadAudienceMembers,
		mailSettings,
		persistAddAudienceMember,
		persistRemoveAudienceMember,
		publicPosts,
		refreshAudiences
	} from '$lib/publications.svelte.js';
	import { pictureUrlFor } from '$lib/avatar.svelte.js';
	import { displayNameFromEmail } from '$lib/actor.svelte.js';
	import { getAdminToken } from '$lib/mail-api.js';
	import { mailDomain } from '$lib/space-host.js';
	import { t } from '$lib/i18n.svelte.js';

	/** @type {{ audienceId: string, refreshToken?: number }} */
	let { audienceId, refreshToken = 0 } = $props();

	/** @type {any[]} */
	let members = $state([]);
	let membersLoading = $state(false);
	let err = $state('');
	let info = $state('');
	let addEmail = $state('');
	let busy = $state(false);

	/** Member row popover */
	let memberMenuOpen = $state(false);
	/** @type {any | null} */
	let memberMenuTarget = $state(null);
	/** @type {{ x: number, y: number } | null} */
	let memberMenuPoint = $state(null);

	/** Publishers explain popover */
	let pubInfoOpen = $state(false);
	/** @type {HTMLElement | null} */
	let pubInfoAnchor = $state(null);

	const active = $derived(audiences.find((a) => a.id === audienceId) || null);

	const linkedLabel = $derived.by(() => {
		const id = audienceId;
		const camps = campaigns.filter((c) => String(c.audience_id || '') === id);
		const posts = publicPosts.filter((p) => String(p.audience_id || '') === id);
		const n = camps.length + posts.length;
		if (!n) return t('aud.linkedNone');
		if (n === 1) {
			const title =
				camps[0]?.subject ||
				camps[0]?.title ||
				posts[0]?.title ||
				t('aud.linkedOne');
			return t('aud.linkedOneNamed', { title: String(title).trim() || t('aud.linkedOne') });
		}
		return t('aud.linkedMany', { n: String(n) });
	});

	const publishersLabel = $derived.by(() => {
		const pubs = mailSettings.publishers || [];
		if (!pubs.length) return t('aud.publishersNone');
		if (pubs.length === 1) {
			const p = pubs[0];
			return t('aud.publishersOne', {
				name: String(p.name || '').trim() || displayNameFromEmail(p.email) || p.email
			});
		}
		return t('aud.publishersMany', { n: String(pubs.length) });
	});

	const publishAddr = $derived(`publish@${mailDomain()}`);

	onMount(() => {
		if (!audiences.length) void refreshAudiences().catch(() => {});
		if (!getAdminToken()) err = t('aud.needToken');
	});

	$effect(() => {
		const id = audienceId;
		void refreshToken;
		info = '';
		err = getAdminToken() ? '' : t('aud.needToken');
		if (!id) {
			members = [];
			return;
		}
		let cancelled = false;
		membersLoading = true;
		void loadAudienceMembers(id, { all: true })
			.then((rows) => {
				if (!cancelled) members = rows;
			})
			.catch((e) => {
				if (!cancelled) err = e instanceof Error ? e.message : String(e);
			})
			.finally(() => {
				if (!cancelled) membersLoading = false;
			});
		return () => {
			cancelled = true;
		};
	});

	/** @param {string} email */
	function splitEmail(email) {
		const raw = String(email || '').trim();
		const at = raw.indexOf('@');
		if (at < 0) return { local: raw, domain: '' };
		return { local: raw.slice(0, at), domain: raw.slice(at) };
	}

	async function addMember() {
		if (!audienceId || !addEmail.trim() || busy) return;
		busy = true;
		err = '';
		info = '';
		try {
			await persistAddAudienceMember(audienceId, { email: addEmail.trim() });
			addEmail = '';
			members = await loadAudienceMembers(audienceId, { all: true });
			info = t('aud.memberAdded');
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	/**
	 * @param {any} member
	 * @param {MouseEvent} e
	 */
	function openMemberMenu(member, e) {
		e.preventDefault();
		e.stopPropagation();
		memberMenuTarget = member;
		memberMenuPoint = { x: e.clientX, y: e.clientY };
		memberMenuOpen = true;
	}

	function closeMemberMenu() {
		memberMenuOpen = false;
		memberMenuTarget = null;
		memberMenuPoint = null;
	}

	async function copyMemberEmail() {
		const email = String(memberMenuTarget?.email || '').trim();
		closeMemberMenu();
		if (!email) return;
		try {
			await navigator.clipboard.writeText(email);
			info = t('aud.emailCopied');
		} catch {
			window.prompt(t('aud.copyEmail'), email);
		}
	}

	async function removeMember() {
		const email = String(memberMenuTarget?.email || '').trim();
		closeMemberMenu();
		if (!email || !audienceId || busy) return;
		if (!confirm(t('aud.removeMemberConfirm', { email }))) return;
		busy = true;
		err = '';
		try {
			await persistRemoveAudienceMember(audienceId, email);
			members = await loadAudienceMembers(audienceId, { all: true });
			info = t('aud.memberRemoved');
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	/** @param {MouseEvent} e */
	function togglePubInfo(e) {
		const btn = /** @type {HTMLElement} */ (e.currentTarget);
		if (pubInfoOpen && pubInfoAnchor === btn) {
			pubInfoOpen = false;
			return;
		}
		pubInfoAnchor = btn;
		pubInfoOpen = true;
	}
</script>

<div class="aud">
	{#if err}
		<p class="banner bad">{err}</p>
	{/if}
	{#if info}
		<p class="banner ok">{info}</p>
	{/if}

	{#if !active}
		<FeedEmpty title={t('aud.noSelected')} body={t('aud.pickList')} />
	{:else}
		<section class="hero">
			<h2 class="hero-title">{active.title || t('common.untitled')}</h2>
			<p class="hero-meta">
				<span class="meta-bit">
					{t('aud.memberCount', {
						n: String(active.member_count ?? members.filter((m) => m.status === 'subscribed').length)
					})}
				</span>
				<span class="meta-sep" aria-hidden="true">·</span>
				<span class="meta-bit">{linkedLabel}</span>
				<span class="meta-sep" aria-hidden="true">·</span>
				<button
					type="button"
					class="meta-pub"
					aria-expanded={pubInfoOpen}
					aria-haspopup="menu"
					onclick={togglePubInfo}
				>
					<span>{publishersLabel}</span>
					<span class="meta-chev" aria-hidden="true"><ChevronDown size={12} /></span>
				</button>
			</p>
			{#if active.description}
				<p class="hero-desc">{active.description}</p>
			{/if}
		</section>

		<form
			class="add"
			onsubmit={(e) => {
				e.preventDefault();
				void addMember();
			}}
		>
			<FieldShell>
				<input
					type="email"
					placeholder={t('aud.emailPlaceholder')}
					bind:value={addEmail}
					disabled={busy}
					required
					aria-label={t('aud.emailPlaceholder')}
				/>
				<PrimaryButton type="submit" size="sm" disabled={busy || !addEmail.trim()}>
					{t('aud.addMember')}
				</PrimaryButton>
			</FieldShell>
		</form>

		{#if membersLoading}
			<p class="muted">{t('common.loading')}</p>
		{:else if members.length === 0}
			<FeedEmpty title={t('aud.emptyMembersTitle')} body={t('aud.emptyMembers')} />
		{:else}
			<div class="card-stack">
				{#each members as m (m.id || m.email)}
					{@const parts = splitEmail(m.email)}
					<button
						type="button"
						class="row"
						class:off={m.status !== 'subscribed'}
						onclick={(e) => openMemberMenu(m, e)}
						oncontextmenu={(e) => openMemberMenu(m, e)}
					>
						<ProfilePic
							name={m.name || displayNameFromEmail(m.email) || m.email}
							email={m.email}
							pictureUrl={pictureUrlFor(m.email)}
							size={28}
						/>
						<span class="name-line">
							<span class="local">{parts.local}</span>{#if parts.domain}<span class="domain"
									>{parts.domain}</span
								>{/if}
						</span>
					</button>
				{/each}
			</div>
		{/if}
	{/if}
</div>

<DropdownMenu
	open={memberMenuOpen}
	point={memberMenuPoint}
	placement="below"
	align="start"
	width={220}
	onclose={closeMemberMenu}
>
	<div class="alpha-popover-list" role="menu">
		{#if memberMenuTarget?.name}
			<div class="alpha-popover-eyebrow" style="padding-left: 12px">{memberMenuTarget.name}</div>
		{/if}
		<button type="button" class="alpha-popover-item" role="menuitem" onclick={() => void copyMemberEmail()}>
			<span class="alpha-popover-ico"><Copy size={14} /></span>
			<span class="alpha-popover-label">{t('aud.copyEmail')}</span>
		</button>
		<button
			type="button"
			class="alpha-popover-item danger"
			role="menuitem"
			onclick={() => void removeMember()}
		>
			<span class="alpha-popover-ico"><Trash size={15} /></span>
			<span class="alpha-popover-label">{t('aud.removeMember')}</span>
		</button>
	</div>
</DropdownMenu>

<DropdownMenu
	open={pubInfoOpen}
	anchor={pubInfoAnchor}
	placement="below"
	align="start"
	width={280}
	onclose={() => (pubInfoOpen = false)}
>
	<div class="pub-info">
		<p class="pub-info-title">{t('aud.publishers')}</p>
		<p class="pub-info-body">{t('aud.publishersHint', { addr: publishAddr })}</p>
		{#if mailSettings.publishers.length}
			<ul class="pub-info-list">
				{#each mailSettings.publishers as p (p.email)}
					<li>{p.name ? `${p.name} · ${p.email}` : p.email}</li>
				{/each}
			</ul>
		{:else}
			<p class="pub-info-empty">{t('aud.noPublishers')}</p>
		{/if}
	</div>
</DropdownMenu>

<style>
	.aud {
		display: flex;
		flex-direction: column;
		min-height: 0;
		flex: 1;
		gap: 8px;
		padding: 4px 0 32px;
		box-sizing: border-box;
	}

	.banner {
		margin: 0 0 4px;
		padding: 10px 0;
		font-size: 0.8125rem;
		font-weight: 500;
	}

	.banner.bad {
		color: var(--accent-3, var(--destructive, #c44));
	}

	.banner.ok {
		color: var(--fg-66);
	}

	.hero {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 4px 0 12px;
		min-width: 0;
	}

	.hero-title {
		margin: 0;
		font-family: 'Inter', var(--font), system-ui, sans-serif;
		font-size: 1.375rem;
		font-weight: 650;
		letter-spacing: -0.02em;
		color: var(--fg);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.hero-meta {
		margin: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--fg-66);
		line-height: 1.35;
	}

	.meta-sep {
		color: var(--fg-33);
	}

	.meta-pub {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: inherit;
		font-weight: 500;
		color: var(--fg-66);
		cursor: pointer;
	}

	.meta-pub:hover {
		color: var(--fg);
	}

	.meta-chev {
		display: inline-flex;
		padding-top: 2px;
		color: var(--fg-33);
	}

	.hero-desc {
		margin: 4px 0 0;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--fg-33);
	}

	.add {
		margin: 0 0 8px;
	}

	.muted {
		margin: 12px 0;
		color: var(--fg-33);
		font-size: 0.8125rem;
	}

	.card-stack {
		display: flex;
		flex-direction: column;
		padding: 0 0 16px;
		margin: 0;
		box-sizing: border-box;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: 40px;
		padding: 6px 0;
		border: 0;
		border-radius: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
		box-sizing: border-box;
	}

	.row:hover,
	.row:focus-visible {
		background: var(--fg-4);
	}

	.row.off {
		opacity: 0.5;
	}

	.name-line {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: 'Inter', var(--font), system-ui, sans-serif;
		font-size: 0.875rem;
		font-weight: 400;
		line-height: 1.3;
	}

	.local {
		color: var(--fg);
	}

	.domain {
		color: var(--fg-33);
		font-weight: 450;
	}

	.pub-info {
		padding: 12px 14px 14px;
		box-sizing: border-box;
	}

	.pub-info-title {
		margin: 0 0 6px;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--fg-66);
	}

	.pub-info-body {
		margin: 0;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--fg-66);
	}

	.pub-info-list {
		list-style: none;
		margin: 10px 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 0.8125rem;
		color: var(--fg);
	}

	.pub-info-empty {
		margin: 10px 0 0;
		font-size: 0.8125rem;
		color: var(--fg-33);
	}
</style>
