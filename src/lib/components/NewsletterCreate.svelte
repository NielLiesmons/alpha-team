<script>
	/**
	 * Publication create/edit sheet.
	 * Type picker → blog (letter) / post (media+caption) / event.
	 * Fixed bottom dock with Publish — matches Tasks / Notes.
	 */
	import { tick } from 'svelte';
	import CreateSheet from './CreateSheet.svelte';
	import PrimaryButton from './PrimaryButton.svelte';
	import MailHeroEditor from './MailHeroEditor.svelte';
	import NoteEditor from './NoteEditor.svelte';
	import EditorToolbar from './EditorToolbar.svelte';
	import ProfilePic from './ProfilePic.svelte';
	import Pen from './icons/Pen.svelte';
	import {
		audiences,
		campaigns,
		loadPostDetail,
		mailSettings,
		persistCampaign,
		persistCreatePost,
		persistMailSettings,
		persistSendCampaign,
		persistUpdateCampaign,
		persistUpdatePost,
		publicPosts,
		refreshAudiences
	} from '$lib/publications.svelte.js';
	import { activePerson, displayNameFromEmail } from '$lib/actor.svelte.js';
	import { members } from '$lib/members.svelte.js';
	import { pictureUrlFor } from '$lib/avatar.svelte.js';
	import { space } from '$lib/sections.js';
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
	let audienceId = $state('subscribers');
	let footerHtml = $state('');
	let footerEditing = $state(false);
	let busy = $state(false);
	let err = $state('');
	/** @type {'idle' | 'saving' | 'saved' | 'published'} */
	let saveState = $state('idle');
	/** @type {string | null} */
	let seededFor = $state(null);
	/** @type {import('@tiptap/core').Editor | null} */
	let tipTap = $state(null);
	/** @type {PubKind | null} */
	let pubKind = $state(null);
	/** @type {HTMLInputElement | undefined} */
	let mediaInput = $state();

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
	const branding = $derived(mailSettings.branding);
	const siteSlug = $derived(
		editingPostSlug || (editingCampaign?.post_slug ? String(editingCampaign.post_slug) : '')
	);
	const isNew = $derived(!editingCampaign && !editingPostSlug);
	const needsType = $derived(isNew && !pubKind);
	const activeKind = $derived.by(() => {
		if (pubKind) return pubKind;
		if (editingPostMeta?.kind === 'post' || editingPostMeta?.kind === 'event') {
			return /** @type {PubKind} */ (editingPostMeta.kind);
		}
		if (editingPostSlug || editingCampaign) return /** @type {PubKind} */ ('blog');
		return /** @type {PubKind | null} */ (null);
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
			rows.unshift({ email: me.email.toLowerCase(), name: me.name || displayNameFromEmail(me.email) });
		}
		if (!rows.length && me.email) {
			rows.push({ email: me.email.toLowerCase(), name: me.name || displayNameFromEmail(me.email) });
		}
		return rows;
	});

	const sheetLabel = $derived.by(() => {
		locale.value;
		if (needsType) return t('create.newsletter');
		if (editingPostSlug) return t('pub.editPublication');
		if (editingCampaign) {
			return editingCampaign.status === 'sent' ? t('pub.editLetter') : t('detail.newsletter');
		}
		if (activeKind === 'post') return t('pub.post');
		if (activeKind === 'event') return t('pub.event');
		return t('pub.newLetter');
	});

	const statusPill = $derived.by(() => {
		locale.value;
		if (busy || saveState === 'saving') return t('web.saving');
		if (editingPostSlug || editingCampaign?.status === 'sent' || saveState === 'published') {
			return t('web.published');
		}
		if (editingCampaign?.status === 'scheduled') return t('web.scheduled');
		if (saveState === 'saved' || editingCampaign?.status === 'draft') return t('web.savedDraft');
		return t('web.savedDraft');
	});

	const editorKey = $derived(
		`${open ? '1' : '0'}-${editingPostSlug || editingCampaign?.id || 'new'}-${activeKind || 'x'}`
	);

	/** @param {string} md */
	function mdToEditorHtml(md) {
		const text = String(md || '').trim();
		if (!text) return '';
		if (/<[a-z][\s\S]*>/i.test(text)) return text;
		return text
			.split(/\n\n+/)
			.map(
				(p) =>
					`<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`
			)
			.join('');
	}

	$effect(() => {
		if (!open) {
			seededFor = null;
			publisherOpen = false;
			pubKind = null;
			footerEditing = false;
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
		footerHtml = mailSettings.footer_html || '';
		footerEditing = false;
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
					body = mdToEditorHtml(detail?.body_markdown || '');
					const kind = String(meta?.kind || pubKind || 'blog');
					pubKind = kind === 'post' || kind === 'event' ? kind : 'blog';
					await tick();
				} catch (e) {
					err = e instanceof Error ? e.message : String(e);
				}
			})();
			return;
		}

		pubKind = editingCampaign ? 'blog' : null;
		subject = editingCampaign?.subject ?? '';
		description = editingCampaign?.description ?? '';
		body = editingCampaign?.body ?? '';
		imageUrl = editingCampaign?.image_url || null;
		publisherEmail = editingCampaign?.publisher_email || me.email || '';
		publisherName =
			editingCampaign?.publisher_name ||
			displayNameFromEmail(publisherEmail) ||
			me.name ||
			'';
		if (editingCampaign?.status === 'sent') saveState = 'published';
		else if (editingCampaign) saveState = 'saved';
		void tick();
	});

	/** @param {PubKind} kind */
	function pickKind(kind) {
		pubKind = kind;
		err = '';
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

	async function persistFooterIfChanged() {
		const next = footerHtml.trim();
		const prev = String(mailSettings.footer_html || '').trim();
		if (next === prev) return;
		await persistMailSettings({ footer_html: footerHtml });
	}

	/** @param {Event} e */
	async function onMedia(e) {
		const input = /** @type {HTMLInputElement} */ (e.currentTarget);
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		if (!(file.type.startsWith('image/') || file.type.startsWith('video/'))) return;
		const reader = new FileReader();
		reader.onload = () => {
			const url = String(reader.result || '');
			if (url) imageUrl = url;
		};
		reader.readAsDataURL(file);
	}

	async function saveDraft() {
		if (activeKind === 'post' || activeKind === 'event') {
			await publishSiteOnly(false);
			return;
		}
		const nextSubject = subject.trim();
		const nextBody = body.trim();
		if (!nextSubject || !nextBody || busy) return;
		if (editingPostSlug || editingCampaign?.status === 'sent') {
			await saveWebsite();
			return;
		}
		busy = true;
		saveState = 'saving';
		err = '';
		try {
			await persistFooterIfChanged();
			const payload = {
				subject: nextSubject,
				body: nextBody,
				description: description.trim() || undefined,
				image_url: imageUrl || undefined,
				...publisherPayload()
			};
			if (editingCampaign) {
				await persistUpdateCampaign(editingCampaign.id, payload);
			} else {
				await persistCampaign(payload);
			}
			saveState = 'saved';
			closeComposer();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
			saveState = 'idle';
		} finally {
			busy = false;
		}
	}

	async function saveWebsite() {
		const nextSubject = subject.trim();
		const nextBody = body.trim();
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
			await persistFooterIfChanged();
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
			(kind === 'post'
				? caption.split('\n')[0]?.slice(0, 80) || 'Post'
				: subject.trim());
		if (kind === 'post') {
			if (!imageUrl && !caption) return;
		} else if (!title.trim() || !(body.trim() || caption)) {
			return;
		}
		if (busy) return;
		busy = true;
		saveState = 'saving';
		err = '';
		try {
			if (editingPostSlug) {
				await persistUpdatePost(editingPostSlug, {
					title,
					summary: caption || undefined,
					clear_summary: !caption,
					body_html:
						kind === 'post'
							? `<p>${caption.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`
							: body.trim(),
					kind
				});
			} else {
				await persistCreatePost({
					title,
					kind,
					summary: caption || undefined,
					body_html:
						kind === 'post'
							? `<p>${caption.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`
							: body.trim() || `<p>${caption}</p>`,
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
		const nextBody = body.trim();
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
			await persistFooterIfChanged();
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
		if (busy) {
			if (activeKind === 'post' || activeKind === 'event' || editingPostSlug || editingCampaign?.status === 'sent') {
				return t('common.saving');
			}
			return t('common.sending');
		}
		if (activeKind === 'post' || activeKind === 'event') return t('web.publish');
		if (editingPostSlug || editingCampaign?.status === 'sent') return t('pub.updateOnSite');
		return t('web.publish');
	});

	const canSubmit = $derived.by(() => {
		if (busy || needsType) return false;
		if (activeKind === 'post') return Boolean(imageUrl || description.trim() || body.trim());
		if (activeKind === 'event') return Boolean(subject.trim() && (body.trim() || description.trim()));
		return Boolean(subject.trim() && body.trim());
	});

	const footerPreviewHtml = $derived(
		footerHtml.trim() ||
			`<p style="opacity:.55">${t('web.footerPreview')}</p>`
	);
</script>

<CreateSheet
	{open}
	label={sheetLabel}
	onclose={() => {
		publisherOpen = false;
		closeComposer();
	}}
>
	<div class="sheet-scroll">
		{#if needsType}
			<div class="type-pick" aria-label={t('web.chooseType')}>
				<p class="type-title">{t('web.chooseType')}</p>
				<div class="type-grid">
					<button type="button" class="type-card" onclick={() => pickKind('blog')}>
						<span class="type-name">{t('pub.blog')}</span>
						<span class="type-hint">{t('web.pubsPreview')}</span>
					</button>
					<button type="button" class="type-card" onclick={() => pickKind('post')}>
						<span class="type-name">{t('pub.post')}</span>
						<span class="type-hint">{t('web.addMedia')}</span>
					</button>
					<button type="button" class="type-card" onclick={() => pickKind('event')}>
						<span class="type-name">{t('pub.event')}</span>
						<span class="type-hint">{t('pub.event')}</span>
					</button>
				</div>
			</div>
		{:else if activeKind === 'post'}
			<div class="post-compose">
				<button
					type="button"
					class="media-drop"
					class:has={Boolean(imageUrl)}
					onclick={() => mediaInput?.click()}
				>
					{#if imageUrl}
						{#if imageUrl.startsWith('data:video') || imageUrl.includes('video')}
							<video class="media-preview" src={imageUrl} controls playsinline></video>
						{:else}
							<img class="media-preview" src={imageUrl} alt="" />
						{/if}
					{:else}
						<span class="media-label">{t('web.addMedia')}</span>
					{/if}
				</button>
				<input
					bind:this={mediaInput}
					type="file"
					accept="image/*,video/*"
					hidden
					onchange={onMedia}
				/>
				<textarea
					class="caption"
					rows="4"
					placeholder={t('web.captionPlaceholder')}
					bind:value={description}
					aria-label={t('web.captionPlaceholder')}
				></textarea>
			</div>
		{:else}
			<div class="pad">
				<MailHeroEditor
					brand={mailSettings.brand_name || space.name || 'Space'}
					logoUrl={branding.logo_url || ''}
					accent={branding.accent || '#dd8f87'}
					pageBg={branding.page_bg || '#f7f3f1'}
					ink={branding.ink || '#160b0f'}
					title={subject}
					description={description}
					{imageUrl}
					{publisherName}
					{publisherEmail}
					{publisherOpen}
					onTitle={(v) => (subject = v)}
					onDescription={(v) => (description = v)}
					onImage={(url) => (imageUrl = url)}
					onPublisherToggle={() => (publisherOpen = !publisherOpen)}
				>
					{#snippet publisherMenu()}
						<div class="publisher-menu" role="listbox" aria-label={t('web.publisher')}>
							{#each publisherOptions as p (p.email)}
								<button type="button" class="publisher-opt" onclick={() => pickPublisher(p)}>
									<ProfilePic
										name={p.name}
										email={p.email}
										pictureUrl={pictureUrlFor(p.email)}
										size={22}
									/>
									<span>{p.name}</span>
								</button>
							{/each}
						</div>
					{/snippet}
				</MailHeroEditor>
			</div>
			<div class="form-divider"></div>
			<div class="body-pad">
				{#key editorKey}
					{#if open}
						<NoteEditor
							value={body}
							placeholder={t('notes.typeCommands')}
							onChange={(html) => (body = html)}
							onReady={(ed) => (tipTap = ed)}
						/>
					{/if}
				{/key}
			</div>
			<div class="editor-tools">
				<EditorToolbar editor={tipTap} />
			</div>

			{#if activeKind === 'blog' && !editingPostSlug && editingCampaign?.status !== 'sent'}
				<section class="audience-block" aria-label={t('aud.sendTo')}>
					<label class="audience-label" for="letter-audience">{t('aud.sendTo')}</label>
					<select id="letter-audience" class="audience-select" bind:value={audienceId}>
						{#each audiences as a (a.id)}
							<option value={a.id}>
								{a.title}{#if a.is_default}
									({t('aud.default')}){/if} — {a.member_count ?? 0}
							</option>
						{:else}
							<option value="subscribers">{t('aud.default')}</option>
						{/each}
					</select>
				</section>
			{/if}

			{#if activeKind === 'blog'}
				<section class="footer-preview" aria-label={t('web.footerPreview')}>
					<div class="footer-bar">
						<span class="footer-label">{t('web.footerPreview')}</span>
						<button
							type="button"
							class="pen-hit"
							aria-label={t('web.editFooter')}
							aria-pressed={footerEditing}
							onclick={() => (footerEditing = !footerEditing)}
						>
							<Pen size={14} />
						</button>
					</div>
					{#if footerEditing}
						<textarea
							class="footer-area"
							rows="4"
							bind:value={footerHtml}
							aria-label={t('web.footerEdit')}
						></textarea>
					{:else}
						<div class="footer-wysiwyg">{@html footerPreviewHtml}</div>
					{/if}
				</section>
			{/if}
		{/if}

		{#if err}
			<p class="err" role="alert">{err}</p>
		{/if}
	</div>

	{#if !needsType}
		<div class="sheet-dock">
			<span class="status-pill" aria-live="polite">{statusPill}</span>
			<div class="actions">
				{#if activeKind === 'blog' && !(editingPostSlug || editingCampaign?.status === 'sent')}
					<button type="button" class="ghost-btn" disabled={!canSubmit} onclick={saveDraft}>
						{busy ? '…' : t('pub.saveDraft')}
					</button>
				{/if}
				<PrimaryButton size="sheet" disabled={!canSubmit} onclick={saveAndSend}>
					{primaryLabel}
				</PrimaryButton>
			</div>
		</div>
	{/if}
</CreateSheet>

<style>
	.sheet-scroll {
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	.sheet-dock {
		position: sticky;
		bottom: 0;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 12px 16px 4px;
		border-top: 1px solid var(--fg-8);
		background: var(--modal-bg, var(--glass-panel, var(--bg)));
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
	}

	.type-pick {
		padding: 28px 20px 24px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.type-title {
		margin: 0;
		font-size: 1.05rem;
		font-weight: 600;
		color: var(--fg);
		text-align: center;
	}

	.type-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 10px;
	}

	.type-card {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
		padding: 16px 18px;
		border: 0;
		border-radius: 16px;
		background: var(--fg-4);
		color: var(--fg);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.type-card:hover {
		background: var(--fg-8);
	}

	.type-name {
		font-size: 1rem;
		font-weight: 650;
	}

	.type-hint {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--fg-33);
	}

	.post-compose {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 14px 16px 8px;
	}

	.media-drop {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		aspect-ratio: 1;
		max-height: min(52vh, 420px);
		border: 0;
		border-radius: 18px;
		background: var(--fg-4);
		color: var(--fg-33);
		font: inherit;
		cursor: pointer;
		overflow: hidden;
		padding: 0;
	}

	.media-drop.has {
		background: #000;
	}

	.media-label {
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--fg-33);
	}

	.media-preview {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.caption {
		width: 100%;
		min-height: 96px;
		padding: 12px 4px;
		border: 0;
		border-radius: 0;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 0.9375rem;
		line-height: 1.45;
		resize: vertical;
		box-sizing: border-box;
	}

	.caption::placeholder {
		color: var(--fg-33);
	}

	.pad {
		padding: 10px 14px 0;
	}

	.body-pad {
		padding: 8px 14px 4px;
		min-height: 140px;
	}

	.editor-tools {
		padding: 0 14px 10px;
		flex-shrink: 0;
	}

	.form-divider {
		height: 1px;
		margin: 8px 14px;
		background: var(--fg-8);
	}

	.publisher-menu {
		position: absolute;
		top: calc(100% + 6px);
		right: 0;
		z-index: 8;
		min-width: 220px;
		padding: 6px;
		border-radius: 12px;
		background: var(--modal-bg, var(--bg));
		box-shadow: var(--shadow-2, 0 8px 24px color-mix(in srgb, var(--ink) 16%, transparent));
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.publisher-opt {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 8px;
		border: 0;
		border-radius: 10px;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 500;
		text-align: left;
		cursor: pointer;
	}

	.publisher-opt:hover {
		background: var(--fg-4);
	}

	.audience-block {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 4px 14px 12px;
	}

	.audience-label {
		font-size: var(--eyebrow-size, 0.6875rem);
		font-weight: 600;
		letter-spacing: var(--eyebrow-tracking, 0.16em);
		text-transform: uppercase;
		color: var(--fg-33);
	}

	.audience-select {
		border: none;
		background: var(--fg-8);
		border-radius: 999px;
		padding: 10px 14px;
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--fg);
		max-width: 100%;
	}

	.footer-preview {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 4px 0 0;
		padding: 12px 14px 10px;
		border-top: 1px solid var(--fg-8);
		box-sizing: border-box;
	}

	.footer-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.footer-label {
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--fg-66);
	}

	.pen-hit {
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 999px;
		background: var(--fg-8);
		color: var(--fg-66);
		cursor: pointer;
	}

	.pen-hit:hover,
	.pen-hit[aria-pressed='true'] {
		color: var(--fg);
	}

	.footer-wysiwyg {
		padding: 10px 2px;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--fg-66);
		overflow: hidden;
	}

	.footer-wysiwyg :global(a) {
		color: var(--fg-66);
	}

	.footer-area {
		width: 100%;
		min-height: 88px;
		padding: 10px 12px;
		border: 0;
		border-radius: 12px;
		background: var(--fg-4);
		color: var(--fg);
		font: inherit;
		font-size: 0.8125rem;
		line-height: 1.45;
		resize: vertical;
		box-sizing: border-box;
	}

	.status-pill {
		display: inline-flex;
		align-items: center;
		height: 22px;
		padding: 0 9px;
		border-radius: 999px;
		background: color-mix(in srgb, var(--fg) 5%, transparent);
		color: var(--fg-33);
		font-size: 0.6875rem;
		font-weight: 550;
		letter-spacing: 0.01em;
		pointer-events: none;
		user-select: none;
	}

	.actions {
		display: flex;
		gap: 8px;
		margin-left: auto;
	}

	.ghost-btn {
		height: 40px;
		padding: 0 14px;
		border: 0;
		border-radius: 12px;
		background: var(--fg-4);
		color: var(--fg-66);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.ghost-btn:disabled {
		opacity: 0.4;
		cursor: default;
	}

	.err {
		margin: 0 14px 8px;
		font-size: 0.8125rem;
		color: var(--fg-66);
	}
</style>
