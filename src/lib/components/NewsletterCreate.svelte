<script>
	/**
	 * Publication create/edit sheet — NoteCreate-shaped chrome.
	 * Top: Post / Blog / Event switch. Fields: title, description, content.
	 * Bottom: author pill (popover) + Publish.
	 */
	import { tick } from 'svelte';
	import CreateSheet from './CreateSheet.svelte';
	import PrimaryButton from './PrimaryButton.svelte';
	import DropdownMenu from './DropdownMenu.svelte';
	import ProfilePic from './ProfilePic.svelte';
	import Spinner from './Spinner.svelte';
	import SegmentedControl from '@alpha/ui/SegmentedControl.svelte';
	import ChevronDown from '@alpha/ui/icons/ChevronDown.svelte';
	import {
		audiences,
		campaigns,
		loadPostDetail,
		mailSettings,
		persistCampaign,
		persistCreatePost,
		persistSendCampaign,
		persistUpdateCampaign,
		persistUpdatePost,
		publicPosts,
		refreshAudiences
	} from '$lib/publications.svelte.js';
	import { activePerson, displayNameFromEmail } from '$lib/actor.svelte.js';
	import { members } from '$lib/members.svelte.js';
	import { pictureUrlFor } from '$lib/avatar.svelte.js';
	import { closeComposer, ui } from '$lib/workspace.svelte.js';
	import { locale, t } from '$lib/i18n.svelte.js';

	/** @typedef {'blog' | 'post' | 'event'} PubKind */

	let subject = $state('');
	let description = $state('');
	let body = $state('');
	/** @type {string | null} */
	let imageUrl = $state(null);
	let publisherEmail = $state('');
	let publisherName = $state('');
	let publisherOpen = $state(false);
	/** @type {HTMLButtonElement | undefined} */
	let authorBtn = $state();
	/** @type {HTMLInputElement | undefined} */
	let titleInput = $state();
	let audienceId = $state('subscribers');
	let busy = $state(false);
	let err = $state('');
	/** @type {'idle' | 'saving' | 'saved' | 'published'} */
	let saveState = $state('idle');
	/** @type {string | null} */
	let seededFor = $state(null);
	/** @type {PubKind} */
	let pubKind = $state('blog');

	const editingCampaign = $derived(
		ui.composer?.kind === 'newsletter' &&
			ui.composer.id &&
			!String(ui.composer.id).startsWith('post:')
			? campaigns.find((c) => c.id === ui.composer.id)
			: null
	);

	const editingPostSlug = $derived.by(() => {
		if (ui.composer?.kind !== 'newsletter') return '';
		const id = ui.composer?.id ? String(ui.composer.id) : '';
		if (id.startsWith('post:')) return id.slice(5);
		return ui.composer?.postSlug ? String(ui.composer.postSlug) : '';
	});

	const editingPostMeta = $derived(
		editingPostSlug
			? publicPosts.find((p) => p.slug === editingPostSlug || p.id === editingPostSlug)
			: null
	);

	const open = $derived(ui.composer?.kind === 'newsletter');
	const siteSlug = $derived(
		editingPostSlug || (editingCampaign?.post_slug ? String(editingCampaign.post_slug) : '')
	);
	const isNew = $derived(!editingCampaign && !editingPostSlug);
	const activeKind = $derived(pubKind);

	const kindOptions = $derived.by(() => {
		locale.value;
		return [
			{ value: 'post', label: t('pub.post') },
			{ value: 'blog', label: t('pub.blog') },
			{ value: 'event', label: t('pub.event') }
		];
	});

	const publisherOptions = $derived.by(() => {
		const me = activePerson();
		/** @type {{ email: string, name: string }[]} */
		const rows = [];
		const seen = new Set();
		for (const m of members) {
			const email = String(m.email || '')
				.trim()
				.toLowerCase();
			if (!email || seen.has(email)) continue;
			seen.add(email);
			rows.push({ email, name: m.name || displayNameFromEmail(email) });
		}
		if (me.email && !seen.has(me.email.toLowerCase())) {
			rows.unshift({
				email: me.email.toLowerCase(),
				name: me.name || displayNameFromEmail(me.email)
			});
		}
		if (!rows.length && me.email) {
			rows.push({
				email: me.email.toLowerCase(),
				name: me.name || displayNameFromEmail(me.email)
			});
		}
		return rows;
	});

	const sheetLabel = $derived.by(() => {
		locale.value;
		if (editingPostSlug) return t('pub.editPublication');
		if (editingCampaign) {
			return editingCampaign.status === 'sent' ? t('pub.editLetter') : t('detail.newsletter');
		}
		if (activeKind === 'post') return t('pub.post');
		if (activeKind === 'event') return t('pub.event');
		return t('pub.newLetter');
	});

	/** @param {string} md */
	function mdToPlain(md) {
		const text = String(md || '');
		if (!text.trim()) return '';
		if (/<[a-z][\s\S]*>/i.test(text)) {
			return text
				.replace(/<br\s*\/?>/gi, '\n')
				.replace(/<\/p>/gi, '\n\n')
				.replace(/<[^>]+>/g, '')
				.replace(/&amp;/g, '&')
				.replace(/&lt;/g, '<')
				.replace(/&gt;/g, '>')
				.replace(/&nbsp;/g, ' ')
				.trim();
		}
		return text;
	}

	/** @param {string} plain */
	function plainToHtml(plain) {
		const text = String(plain || '').trim();
		if (!text) return '';
		return text
			.split(/\n\n+/)
			.map(
				(p) =>
					`<p>${p
						.replace(/&/g, '&amp;')
						.replace(/</g, '&lt;')
						.replace(/\n/g, '<br>')}</p>`
			)
			.join('');
	}

	$effect(() => {
		if (!open) {
			seededFor = null;
			publisherOpen = false;
			return;
		}
		if (!audiences.length) void refreshAudiences().catch(() => {});
		const key = editingPostSlug
			? `post:${editingPostSlug}`
			: editingCampaign?.id
				? `c:${editingCampaign.id}`
				: '__new__';
		if (seededFor === key) return;
		seededFor = key;
		err = '';
		saveState = 'idle';
		imageUrl = null;
		publisherOpen = false;
		audienceId =
			editingCampaign?.audience_id ||
			mailSettings.default_audience_id ||
			'subscribers';

		const me = activePerson();
		if (editingPostSlug) {
			const k = String(editingPostMeta?.kind || 'blog');
			pubKind = k === 'post' || k === 'event' ? k : 'blog';
			publisherEmail = me.email || '';
			publisherName = me.name || displayNameFromEmail(me.email) || '';
			subject = editingPostMeta?.title || '';
			description = editingPostMeta?.summary || '';
			body = '';
			void (async () => {
				try {
					const detail = await loadPostDetail(editingPostSlug);
					const meta = detail?.meta ?? detail;
					subject = meta?.title || subject;
					description = meta?.summary || description || '';
					body = mdToPlain(detail?.body_markdown || detail?.body_html || '');
					const kind = String(meta?.kind || pubKind || 'blog');
					pubKind = kind === 'post' || kind === 'event' ? kind : 'blog';
					await tick();
				} catch (e) {
					err = e instanceof Error ? e.message : String(e);
				}
			})();
			queueMicrotask(() => titleInput?.focus());
			return;
		}

		pubKind = editingCampaign ? 'blog' : 'blog';
		subject = editingCampaign?.subject ?? '';
		description = editingCampaign?.description ?? '';
		body = mdToPlain(editingCampaign?.body ?? '');
		imageUrl = editingCampaign?.image_url || null;
		publisherEmail = editingCampaign?.publisher_email || me.email || '';
		publisherName =
			editingCampaign?.publisher_name ||
			displayNameFromEmail(publisherEmail) ||
			me.name ||
			'';
		if (editingCampaign?.status === 'sent') saveState = 'published';
		else if (editingCampaign) saveState = 'saved';
		queueMicrotask(() => titleInput?.focus());
	});

	/** @param {string} next */
	function onKindChange(next) {
		if (next === 'post' || next === 'blog' || next === 'event') {
			pubKind = next;
			err = '';
		}
	}

	/** @param {{ email: string, name: string }} p */
	function pickPublisher(p) {
		publisherEmail = p.email;
		publisherName = p.name;
		publisherOpen = false;
	}

	function publisherPayload() {
		return {
			publisher_email: publisherEmail || undefined,
			publisher_name: publisherName || undefined,
			audience_id: audienceId || 'subscribers'
		};
	}

	async function saveWebsite() {
		const nextSubject = subject.trim();
		const nextBody = plainToHtml(body);
		if (!nextSubject || !nextBody) return;
		const slug = siteSlug;
		if (!slug) {
			err = 'No public post slug yet - publish the letter first so it lands on the site.';
			return;
		}
		busy = true;
		saveState = 'saving';
		err = '';
		try {
			await persistUpdatePost(slug, {
				title: nextSubject,
				summary: description.trim() || undefined,
				clear_summary: !description.trim(),
				body_html: nextBody,
				kind: activeKind || 'blog'
			});
			saveState = 'published';
			closeComposer();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
			saveState = 'idle';
		} finally {
			busy = false;
		}
	}

	/** @param {boolean} [confirmSend] */
	async function publishSiteOnly(confirmSend = true) {
		const kind = activeKind || 'post';
		const caption = description.trim() || body.trim();
		const title =
			subject.trim() ||
			(kind === 'post' ? caption.split('\n')[0]?.slice(0, 80) || 'Post' : subject.trim());
		if (kind === 'post') {
			if (!imageUrl && !caption && !body.trim()) return;
		} else if (!title.trim() || !(body.trim() || caption)) {
			return;
		}
		if (busy) return;
		busy = true;
		saveState = 'saving';
		err = '';
		try {
			const html = plainToHtml(body.trim() || caption);
			if (editingPostSlug) {
				await persistUpdatePost(editingPostSlug, {
					title,
					summary: description.trim() || undefined,
					clear_summary: !description.trim(),
					body_html: html,
					kind
				});
			} else {
				await persistCreatePost({
					title,
					kind,
					summary: description.trim() || undefined,
					body_html: html || `<p>${caption}</p>`,
					image_url: imageUrl || undefined
				});
			}
			saveState = 'published';
			closeComposer();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
			saveState = 'idle';
		} finally {
			busy = false;
		}
		void confirmSend;
	}

	async function saveAndSend() {
		if (activeKind === 'post' || activeKind === 'event') {
			await publishSiteOnly(true);
			return;
		}
		const nextSubject = subject.trim();
		const nextBody = plainToHtml(body);
		if (!nextSubject || !nextBody || busy) return;
		if (editingPostSlug || editingCampaign?.status === 'sent') {
			await saveWebsite();
			return;
		}
		if (!confirm(t('pub.publishConfirm'))) return;
		busy = true;
		saveState = 'saving';
		err = '';
		try {
			const payload = {
				subject: nextSubject,
				body: nextBody,
				description: description.trim() || undefined,
				image_url: imageUrl || undefined,
				...publisherPayload()
			};
			let id = editingCampaign?.id;
			if (!id) {
				const c = await persistCampaign(payload);
				id = c.id;
			} else {
				await persistUpdateCampaign(id, payload);
			}
			await persistSendCampaign(id);
			saveState = 'published';
			closeComposer();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
			saveState = 'idle';
		} finally {
			busy = false;
		}
	}

	const primaryLabel = $derived.by(() => {
		locale.value;
		if (busy) return t('common.saving');
		if (editingPostSlug || editingCampaign?.status === 'sent') return t('pub.updateOnSite');
		return t('web.publish');
	});

	const canSubmit = $derived.by(() => {
		if (busy) return false;
		if (activeKind === 'post') {
			return Boolean(subject.trim() || description.trim() || body.trim());
		}
		if (activeKind === 'event') {
			return Boolean(subject.trim() && (body.trim() || description.trim()));
		}
		return Boolean(subject.trim() && body.trim());
	});

	const authorLabel = $derived(
		publisherName || displayNameFromEmail(publisherEmail) || t('web.publisher')
	);
</script>

<CreateSheet
	{open}
	label={sheetLabel}
	onclose={() => {
		if (publisherOpen) {
			publisherOpen = false;
			return;
		}
		closeComposer();
	}}
>
	<div class="kind-row">
		<SegmentedControl
			options={kindOptions}
			value={activeKind}
			label={t('web.chooseType')}
			onchange={onKindChange}
		/>
	</div>

	<div class="form-divider"></div>

	<div class="sheet-title-row">
		<input
			bind:this={titleInput}
			class="sheet-input"
			placeholder={t('notes.titlePlaceholder')}
			bind:value={subject}
			aria-label={t('notes.titlePlaceholder')}
		/>
	</div>

	<div class="form-divider"></div>

	<div class="field-pad">
		<textarea
			class="desc-input"
			rows="2"
			placeholder={t('tasks.addDescription')}
			bind:value={description}
			aria-label={t('tasks.addDescription')}
		></textarea>
	</div>

	<div class="form-divider"></div>

	<div class="body-scroll">
		<textarea
			class="body-input"
			placeholder={t('pub.content')}
			bind:value={body}
			aria-label={t('pub.content')}
		></textarea>
	</div>

	{#if err}
		<p class="err" role="alert">{err}</p>
	{/if}

	<div class="form-divider"></div>

	<div class="task-bottom-row">
		<div class="bottom-pills">
			<button
				bind:this={authorBtn}
				type="button"
				class="meta-pill author-pill"
				class:empty={!publisherEmail}
				aria-label={t('web.publisher')}
				aria-expanded={publisherOpen}
				aria-haspopup="listbox"
				onclick={() => (publisherOpen = !publisherOpen)}
			>
				{#if publisherEmail}
					<ProfilePic
						name={authorLabel}
						email={publisherEmail}
						pictureUrl={pictureUrlFor(publisherEmail)}
						size={18}
					/>
				{/if}
				<span class="author-name">{authorLabel}</span>
				<span class="chev" aria-hidden="true"><ChevronDown size={12} /></span>
			</button>
		</div>

		<PrimaryButton size="sheet" disabled={!canSubmit} onclick={saveAndSend}>
			{#if busy}
				<Spinner size={14} label={t('common.saving')} />
			{/if}
			{primaryLabel}
		</PrimaryButton>
	</div>
</CreateSheet>

<DropdownMenu
	open={publisherOpen}
	anchor={authorBtn}
	placement="above"
	width={240}
	maxHeight={280}
	onclose={() => (publisherOpen = false)}
>
	<div class="alpha-popover-list" role="listbox" aria-label={t('web.publisher')}>
		{#each publisherOptions as p (p.email)}
			<button
				type="button"
				class="alpha-popover-item"
				class:on={publisherEmail === p.email}
				role="option"
				aria-selected={publisherEmail === p.email}
				onclick={() => pickPublisher(p)}
			>
				<span class="alpha-popover-ico" aria-hidden="true">
					<ProfilePic
						name={p.name}
						email={p.email}
						pictureUrl={pictureUrlFor(p.email)}
						size={18}
					/>
				</span>
				<span>{p.name}</span>
			</button>
		{/each}
	</div>
</DropdownMenu>

<style>
	.kind-row {
		flex-shrink: 0;
		padding: 12px 16px 10px;
		box-sizing: border-box;
	}

	.sheet-title-row {
		flex-shrink: 0;
		padding: 12px 16px 10px;
		box-sizing: border-box;
	}

	.field-pad {
		flex-shrink: 0;
		padding: 10px 16px;
		box-sizing: border-box;
	}

	.desc-input,
	.body-input {
		display: block;
		width: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		outline: none;
		resize: none;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 400;
		line-height: 1.45;
		box-sizing: border-box;
	}

	.desc-input {
		min-height: 2.75rem;
		color: var(--fg-66);
	}

	.desc-input::placeholder,
	.body-input::placeholder {
		color: var(--fg-33);
		font-weight: 500;
	}

	.body-scroll {
		flex: 1 1 auto;
		min-height: 0;
		max-height: min(42svh, 360px);
		overflow-x: hidden;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 10px 16px;
		box-sizing: border-box;
		-webkit-overflow-scrolling: touch;
	}

	.body-input {
		min-height: 10rem;
	}

	.err {
		margin: 0;
		padding: 8px 16px 0;
		font-size: 0.8125rem;
		color: var(--accent-3, var(--destructive, #c44));
	}

	.task-bottom-row {
		--ctrl-h: 36px;
		display: flex;
		flex-direction: row;
		align-items: center;
		gap: 8px;
		padding: 12px 16px 0;
		flex-shrink: 0;
		position: relative;
		z-index: 3;
	}

	.bottom-pills {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		min-width: 0;
		flex: 1;
	}

	.meta-pill {
		height: var(--ctrl-h);
		max-width: 220px;
		padding: 0 10px 0 8px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		border: 0;
		border-radius: 9999px;
		background: var(--fg-8);
		color: var(--fg-66);
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 500;
		cursor: pointer;
		box-sizing: border-box;
	}

	.meta-pill.empty {
		color: var(--fg-33);
	}

	.meta-pill[aria-expanded='true'] {
		background: var(--float-trigger-on, var(--fg-8));
	}

	.author-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--fg);
	}

	.meta-pill.empty .author-name {
		color: var(--fg-33);
	}

	.chev {
		display: inline-flex;
		padding-top: 2px;
		line-height: 0;
		color: var(--fg-33);
		flex-shrink: 0;
	}
</style>
