<script>
	/**
	 * Publication create/edit sheet — NoteCreate chrome + TipTap body.
	 * New pubs: kind pick (Post / Blog / Event) before compose. Edit skips kind.
	 * Compose: one scroll pane + fixed author/Publish bar.
	 */
	import { tick } from 'svelte';
	import CreateSheet from './CreateSheet.svelte';
	import PrimaryButton from './PrimaryButton.svelte';
	import DropdownMenu from './DropdownMenu.svelte';
	import FloatPanel from './FloatPanel.svelte';
	import ProfilePic from './ProfilePic.svelte';
	import Spinner from './Spinner.svelte';
	import NoteEditor from './NoteEditor.svelte';
	import ChevronDown from '@alpha/ui/icons/ChevronDown.svelte';
	import {
		audiences,
		campaigns,
		loadPostDetail,
		mailSettings,
		persistCampaign,
		persistCreatePost,
		persistScheduleCampaign,
		persistSendCampaign,
		persistUpdateCampaign,
		persistUpdatePost,
		publicPosts,
		refreshAudiences
	} from '$lib/publications.svelte.js';
	import { activePerson, displayNameFromEmail } from '$lib/actor.svelte.js';
	import { members } from '$lib/members.svelte.js';
	import { pictureUrlFor } from '$lib/avatar.svelte.js';
	import { htmlToMarkdown } from '$lib/note-text.js';
	import {
		absolutizeSiteMedia,
		absolutizeSiteUrl,
		extractAndStripLeadingHero,
		persistEditorMedia,
		stripLeadingHero
	} from '$lib/pub-media.js';
	import { closeComposer, ui } from '$lib/workspace.svelte.js';
	import { locale, t } from '$lib/i18n.svelte.js';
	import Camera from './icons/Camera.svelte';
	import { isVideoSrc } from '$lib/tiptap-video.js';

	/** @typedef {'blog' | 'post' | 'event'} PubKind */

	let subject = $state('');
	let description = $state('');
	let body = $state('');
	/** @type {string | null} */
	let imageUrl = $state(null);
	let publisherEmail = $state('');
	let publisherName = $state('');
	let publisherOpen = $state(false);
	let scheduleOpen = $state(false);
	let scheduleLocal = $state('');
	/** datetime-local for public `published_at` (ordering / display date). */
	let publishDateLocal = $state('');
	/** @type {HTMLButtonElement | undefined} */
	let authorBtn = $state();
	/** @type {HTMLButtonElement | null} */
	let scheduleBtn = $state(null);
	/** @type {HTMLInputElement | undefined} */
	let titleInput = $state();
	/** @type {HTMLTextAreaElement | undefined} */
	let captionInput = $state();
	/** @type {HTMLInputElement | undefined} */
	let coverInput = $state();
	let audienceId = $state('subscribers');
	let busy = $state(false);
	let err = $state('');
	/** @type {'idle' | 'saving' | 'saved' | 'scheduled' | 'published'} */
	let saveState = $state('idle');
	/** @type {string | null} */
	let seededFor = $state(null);
	/** @type {PubKind} */
	let pubKind = $state('blog');
	/** New pubs pick type first; edit opens compose directly. */
	/** @type {'kind' | 'compose'} */
	let step = $state('kind');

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
	const isEditing = $derived(Boolean(editingPostSlug || editingCampaign?.id));
	const showKindStep = $derived(open && !isEditing && step === 'kind');
	const showCompose = $derived(open && (isEditing || step === 'compose'));
	const siteSlug = $derived(
		editingPostSlug || (editingCampaign?.post_slug ? String(editingCampaign.post_slug) : '')
	);
	const isExistingSite = $derived(Boolean(siteSlug));
	const activeKind = $derived(pubKind);
	const editorKey = $derived(
		`${showCompose ? '1' : '0'}-${editingPostSlug || editingCampaign?.id || 'new'}-${activeKind}`
	);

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

	/** @param {string} html */
	function hasBody(html) {
		const text = String(html || '')
			.replace(/<[^>]+>/g, ' ')
			.replace(/&nbsp;/g, ' ')
			.trim();
		return text.length > 0;
	}

	/** @param {string | undefined | null} iso */
	function toLocalInput(iso) {
		if (!iso) return '';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		const pad = (n) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	/** @param {string} local */
	function fromLocalInput(local) {
		const s = String(local || '').trim();
		if (!s) return undefined;
		const d = new Date(s);
		if (Number.isNaN(d.getTime())) return undefined;
		return d.toISOString();
	}

	$effect(() => {
		if (!open) {
			seededFor = null;
			step = 'kind';
			publisherOpen = false;
			scheduleOpen = false;
			return;
		}
		if (isEditing && step !== 'compose') step = 'compose';
		/* Wait for kind pick before seeding a new compose. */
		if (!isEditing && step === 'kind') return;

		if (!audiences.length) void refreshAudiences().catch(() => {});
		const key = editingPostSlug
			? `post:${editingPostSlug}`
			: editingCampaign?.id
				? `c:${editingCampaign.id}`
				: `__new__:${pubKind}`;
		if (seededFor === key) return;
		seededFor = key;
		err = '';
		saveState = 'idle';
		imageUrl = null;
		publisherOpen = false;
		scheduleOpen = false;
		scheduleLocal = '';
		publishDateLocal = '';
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
			subject = editingPostMeta?.title_en || editingPostMeta?.title || '';
			description = editingPostMeta?.summary_en || editingPostMeta?.summary || '';
			body = '';
			publishDateLocal = toLocalInput(editingPostMeta?.published_at);
			void (async () => {
				try {
					const detail = await loadPostDetail(editingPostSlug);
					const meta = detail?.meta ?? detail;
					subject = meta?.title_en || meta?.title || subject;
					/* Prefer EN fields — live Niel (and EN locales) read summary_en / body_en. */
					description = meta?.summary_en || meta?.summary || description || '';
					/* Raw MD/HTML — NoteEditor.toEditorDoc parses ## / lists / paste MD. */
					/* Absolutize /media/… so images render on team.* (not the SPA 200.html). */
					const rawBody = absolutizeSiteMedia(
						detail?.body_markdown_en ||
							detail?.body_markdown ||
							detail?.body_html ||
							detail?.body ||
							''
					);
					/* Cover field owns the hero — never leave a leading image in the editor body. */
					const split = extractAndStripLeadingHero(rawBody);
					const metaCover = absolutizeSiteUrl(
						meta?.image_url || meta?.imageUrl || editingPostMeta?.image_url || ''
					);
					imageUrl = metaCover || absolutizeSiteUrl(split.cover) || null;
					body = absolutizeSiteMedia(split.body);
					const kind = String(meta?.kind || pubKind || 'blog');
					pubKind = kind === 'post' || kind === 'event' ? kind : 'blog';
					publishDateLocal = toLocalInput(meta?.published_at || editingPostMeta?.published_at);
					/* Moment posts: caption lives in description (or plain body). */
					if (pubKind === 'post') {
						const fromBody = String(body || '')
							.replace(/<[^>]+>/g, ' ')
							.replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
							.replace(/[#>*_`~\-]+/g, ' ')
							.replace(/\s+/g, ' ')
							.trim();
						description = String(description || fromBody || '').trim();
					}
					await tick();
				} catch (e) {
					err = e instanceof Error ? e.message : String(e);
				}
			})();
			queueMicrotask(() => {
				if (pubKind === 'post') captionInput?.focus();
				else titleInput?.focus();
			});
			return;
		}

		/* New compose — keep pubKind from the kind step (or campaign edit). */
		subject = editingCampaign?.subject ?? '';
		description = editingCampaign?.description ?? '';
		{
			const split = extractAndStripLeadingHero(absolutizeSiteMedia(editingCampaign?.body ?? ''));
			body = split.body;
			imageUrl =
				absolutizeSiteUrl(editingCampaign?.image_url || '') ||
				absolutizeSiteUrl(split.cover) ||
				null;
		}
		publisherEmail = editingCampaign?.publisher_email || me.email || '';
		publisherName =
			editingCampaign?.publisher_name ||
			displayNameFromEmail(publisherEmail) ||
			me.name ||
			'';
		publishDateLocal = '';
		if (editingCampaign?.status === 'sent') saveState = 'published';
		else if (editingCampaign?.status === 'scheduled') saveState = 'scheduled';
		else if (editingCampaign) saveState = 'saved';
		queueMicrotask(() => {
			if (pubKind === 'post') captionInput?.focus();
			else titleInput?.focus();
		});
	});

	/** @param {PubKind} next */
	function pickKind(next) {
		pubKind = next;
		err = '';
		step = 'compose';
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

	/** Always update the public site article when we have a slug. */
	async function updateSiteArticle() {
		const slug = siteSlug;
		const caption = description.trim();
		const nextSubject = isMomentPost ? titleFromCaption(caption) : subject.trim();
		const nextBody = isMomentPost ? caption : body.trim();
		if (!slug || !nextSubject) return false;
		if (isMomentPost) {
			if (!imageUrl || !caption) return false;
		} else if (!hasBody(nextBody)) {
			return false;
		}
		const publishedAt = fromLocalInput(publishDateLocal);
		const rawMd = isMomentPost ? caption : htmlToMarkdown(nextBody);
		const split = extractAndStripLeadingHero(rawMd);
		const cover =
			String(imageUrl || split.cover || '').trim() || undefined;
		/* Body never stores the hero — cover field owns it. */
		const md = isMomentPost ? caption : stripLeadingHero(rawMd);
		await persistUpdatePost(slug, {
			title: nextSubject,
			summary: caption || undefined,
			clear_summary: !caption,
			/* Store Markdown directly — avoids API whitespace-crushing HTML→MD. */
			body_markdown: md,
			kind: activeKind || 'blog',
			/* Persist cover separately so mid-body images never become the hero. */
			...(cover ? { image_url: cover } : {}),
			...(publishedAt ? { published_at: publishedAt } : {})
		});
		if (editingCampaign && editingCampaign.status !== 'sent') {
			await persistUpdateCampaign(editingCampaign.id, {
				subject: nextSubject,
				body: isMomentPost ? caption : nextBody,
				description: caption || undefined,
				image_url: imageUrl || undefined,
				...publisherPayload()
			});
		}
		return true;
	}

	async function publishNow() {
		scheduleOpen = false;
		const caption = description.trim();
		const nextSubject = isMomentPost ? titleFromCaption(caption) : subject.trim();
		const nextBody = isMomentPost ? caption : body.trim();
		if (busy) return;
		if (isMomentPost) {
			if (!imageUrl || !caption) return;
		} else if (!nextSubject || !hasBody(nextBody)) {
			return;
		}

		/* Existing site article → update in place (never remmail). */
		if (isExistingSite) {
			busy = true;
			saveState = 'saving';
			err = '';
			try {
				const ok = await updateSiteArticle();
				if (!ok) {
					err = 'Could not update the site article.';
					saveState = 'idle';
					return;
				}
				saveState = 'published';
				closeComposer();
			} catch (e) {
				err = e instanceof Error ? e.message : String(e);
				saveState = 'idle';
			} finally {
				busy = false;
			}
			return;
		}

		/* New post / event → site-only create */
		if (activeKind === 'post' || activeKind === 'event') {
			busy = true;
			saveState = 'saving';
			err = '';
			try {
				const publishedAt = fromLocalInput(publishDateLocal);
				const rawMd = isMomentPost ? caption : htmlToMarkdown(nextBody);
				const split = extractAndStripLeadingHero(rawMd);
				await persistCreatePost({
					title: nextSubject,
					kind: activeKind,
					summary: caption || undefined,
					body_markdown: isMomentPost ? caption : stripLeadingHero(rawMd),
					image_url: imageUrl || split.cover || undefined,
					...(publishedAt ? { published_at: publishedAt } : {})
				});
				saveState = 'published';
				closeComposer();
			} catch (e) {
				err = e instanceof Error ? e.message : String(e);
				saveState = 'idle';
			} finally {
				busy = false;
			}
			return;
		}

		/* New blog → campaign + send to list (creates site post) */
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

	async function confirmSchedule() {
		/* Existing site / site-only kinds: chevron edits public publish date. */
		if (isPublishDatePanel) {
			if (!publishDateLocal) {
				err = t('web.publishDateRequired');
				return;
			}
			scheduleOpen = false;
			await publishNow();
			return;
		}

		const when = scheduleLocal ? new Date(scheduleLocal) : null;
		if (!when || Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
			err = 'Pick a future date and time.';
			return;
		}
		const nextSubject = subject.trim();
		const nextBody = body.trim();
		if (!nextSubject || !hasBody(nextBody) || busy) return;

		busy = true;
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
			await persistScheduleCampaign(id, when.toISOString());
			saveState = 'scheduled';
			scheduleOpen = false;
			closeComposer();
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	const primaryLabel = $derived.by(() => {
		locale.value;
		if (busy) return t('common.saving');
		if (isExistingSite) return t('pub.updateOnSite');
		return t('web.publish');
	});

	/** Instagram-style posts: media + caption. Blogs/events: cover + title + summary + body. */
	const isMomentPost = $derived(activeKind === 'post');
	const showArticleFields = $derived(activeKind === 'blog' || activeKind === 'event');

	/** @param {string} caption */
	function titleFromCaption(caption) {
		const line = String(caption || '')
			.replace(/<[^>]+>/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
		if (!line) return t('pub.post');
		return line.length > 72 ? `${line.slice(0, 71)}…` : line;
	}

	const canSubmit = $derived.by(() => {
		if (busy) return false;
		if (isMomentPost) return Boolean(imageUrl && description.trim());
		return Boolean(subject.trim() && hasBody(body));
	});

	/** Chevron edits publish date for existing / post / event; schedules email for new blogs. */
	const isPublishDatePanel = $derived(
		isExistingSite || activeKind === 'post' || activeKind === 'event'
	);

	const scheduleDisabled = $derived(
		!canSubmit || (!isPublishDatePanel && editingCampaign?.status === 'sent')
	);

	const authorLabel = $derived(
		publisherName || displayNameFromEmail(publisherEmail) || t('web.publisher')
	);

	/** Type-aware title chrome — never reuse notes “Note title”. */
	const titlePlaceholder = $derived.by(() => {
		locale.value;
		if (activeKind === 'event') return t('pub.titlePlaceholderEvent');
		return t('pub.titlePlaceholderBlog');
	});

	const coverIsVideo = $derived(Boolean(imageUrl && isVideoSrc(imageUrl)));

	function pickCover() {
		coverInput?.click();
	}

	/** @param {Event} e */
	function onCoverFile(e) {
		const input = /** @type {HTMLInputElement} */ (e.currentTarget);
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		void (async () => {
			try {
				const { src } = await persistEditorMedia(file);
				if (src) imageUrl = src;
			} catch (err) {
				console.warn('[NewsletterCreate] cover upload failed', err);
			}
		})();
	}
</script>

{#if showKindStep}
	<CreateSheet open label={t('web.chooseType')} onclose={closeComposer}>
		<div class="kind-pick">
			<p class="kind-pick-title">{t('web.chooseType')}</p>
			{#each kindOptions as opt (opt.value)}
				<button type="button" class="kind-pick-btn" onclick={() => pickKind(/** @type {PubKind} */ (opt.value))}>
					{opt.label}
				</button>
			{/each}
		</div>
	</CreateSheet>
{/if}

{#if showCompose}
	<CreateSheet
		open={showCompose}
		tall
		label={sheetLabel}
		onclose={() => {
			if (publisherOpen) {
				publisherOpen = false;
				return;
			}
			if (scheduleOpen) {
				scheduleOpen = false;
				return;
			}
			closeComposer();
		}}
	>
		<div class="pub-sheet">
			<div class="pub-scroll" data-drag-dismiss-scroll>
				<!-- Cover / media first — blog & event hero, Instagram-style for posts -->
				<button
					type="button"
					class="cover-frame"
					class:has-media={Boolean(imageUrl)}
					class:moment={isMomentPost}
					onclick={pickCover}
					aria-label={imageUrl ? t('pub.changeCover') : t('pub.addCover')}
				>
					{#if imageUrl && coverIsVideo}
						<video class="cover-media" src={imageUrl} muted playsinline preload="metadata"></video>
					{:else if imageUrl}
						<img class="cover-media" src={imageUrl} alt="" draggable="false" />
					{/if}
					<span class="cover-affordance">
						<Camera size={imageUrl ? 28 : 24} />
					</span>
				</button>
				<input
					bind:this={coverInput}
					type="file"
					accept={isMomentPost ? 'image/*,video/mp4,video/webm,video/quicktime' : 'image/*'}
					hidden
					onchange={onCoverFile}
				/>

				{#if showArticleFields}
					<div class="sheet-title-row">
						<input
							bind:this={titleInput}
							class="sheet-input pub-title"
							placeholder={titlePlaceholder}
							bind:value={subject}
							aria-label={titlePlaceholder}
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

					<div class="body-pad">
						{#key editorKey}
							{#if showCompose}
								<NoteEditor
									value={body}
									placeholder={t('notes.typeCommands')}
									onChange={(html) => (body = html)}
								/>
							{/if}
						{/key}
					</div>

					{#if err}
						<p class="err" role="alert">{err}</p>
					{/if}
				{:else}
					<!-- Post: media + caption only -->
					<div class="field-pad caption-pad">
						<textarea
							bind:this={captionInput}
							class="desc-input caption-input"
							rows="4"
							placeholder={t('pub.captionPlaceholder')}
							bind:value={description}
							aria-label={t('pub.captionPlaceholder')}
						></textarea>
					</div>
					{#if err}
						<p class="err" role="alert">{err}</p>
					{/if}
				{/if}
			</div>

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
						onclick={() => {
							scheduleOpen = false;
							publisherOpen = !publisherOpen;
						}}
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

				<div
					class="send-split"
					class:is-disabled={!canSubmit}
					role="group"
					aria-label={t('web.publish')}
				>
					<PrimaryButton
						size="sheet"
						class="send-main"
						disabled={!canSubmit}
						onclick={publishNow}
					>
						{#if busy}
							<Spinner size={14} label={t('common.saving')} />
						{/if}
						{primaryLabel}
					</PrimaryButton>
					<span class="send-divider" aria-hidden="true"></span>
					<button
						type="button"
						class="send-schedule"
						bind:this={scheduleBtn}
						aria-label={isPublishDatePanel ? t('web.publishDate') : t('web.schedule')}
						aria-expanded={scheduleOpen}
						disabled={scheduleDisabled}
						onclick={() => {
							publisherOpen = false;
							scheduleOpen = !scheduleOpen;
						}}
					>
						<span class="send-chevron" aria-hidden="true">
							<svg width="16" height="16" viewBox="0 0 12 12" fill="none">
								<path
									d="M3 4.5 6 7.5 9 4.5"
									stroke="currentColor"
									stroke-width="1.2"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</span>
					</button>
				</div>
			</div>
		</div>
	</CreateSheet>
{/if}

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

<FloatPanel
	open={scheduleOpen}
	anchor={scheduleBtn}
	placement="above"
	align="end"
	width={240}
	maxHeight={260}
	onclose={() => (scheduleOpen = false)}
>
	<div class="schedule-panel">
		{#if isPublishDatePanel}
			<label class="schedule-label" for="pub-published-at">{t('web.publishDate')}</label>
			<input
				id="pub-published-at"
				class="schedule-input"
				type="datetime-local"
				bind:value={publishDateLocal}
			/>
			<button
				type="button"
				class="schedule-opt"
				onclick={() => {
					publishDateLocal = toLocalInput(new Date().toISOString());
				}}
			>
				{t('web.publishDateNow')}
			</button>
			<button
				type="button"
				class="schedule-confirm"
				disabled={!publishDateLocal || !canSubmit}
				onclick={() => void confirmSchedule()}
			>
				{isExistingSite ? t('pub.updateOnSite') : t('web.publish')}
			</button>
		{:else}
			<button type="button" class="schedule-opt" onclick={publishNow}>{t('web.publishNow')}</button>
			<label class="schedule-label" for="pub-schedule-at">{t('web.schedule')}</label>
			<input
				id="pub-schedule-at"
				class="schedule-input"
				type="datetime-local"
				bind:value={scheduleLocal}
			/>
			<button
				type="button"
				class="schedule-confirm"
				disabled={!scheduleLocal}
				onclick={() => void confirmSchedule()}
			>
				{t('web.scheduleTitle')}
			</button>
		{/if}
	</div>
</FloatPanel>

<style>
	.kind-pick {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 20px 16px 8px;
		box-sizing: border-box;
	}

	.kind-pick-title {
		margin: 0 0 8px;
		font-size: 1.25rem;
		font-weight: 650;
		letter-spacing: -0.01em;
		color: var(--fg);
		text-align: center;
	}

	.kind-pick-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 48px;
		padding: 12px 16px;
		border: 0;
		border-radius: 9999px;
		background: var(--fg-8);
		color: var(--fg);
		font: inherit;
		font-size: 1rem;
		font-weight: 600;
		cursor: pointer;
		box-sizing: border-box;
		-webkit-tap-highlight-color: transparent;
	}

	.kind-pick-btn:hover {
		transform: scale(1.02);
	}

	.pub-sheet {
		display: flex;
		flex-direction: column;
		flex: 1 1 auto;
		min-height: 0;
		height: 100%;
		box-sizing: border-box;
	}

	.pub-scroll {
		flex: 1 1 auto;
		min-height: 0;
		overflow-x: hidden;
		overflow-y: auto;
		overscroll-behavior: contain;
		-webkit-overflow-scrolling: touch;
		box-sizing: border-box;
	}

	.cover-frame {
		position: relative;
		display: grid;
		place-items: center;
		width: calc(100% - 32px);
		margin: 12px 16px 4px;
		aspect-ratio: 16 / 9;
		border: 0;
		border-radius: 16px;
		overflow: hidden;
		cursor: pointer;
		flex-shrink: 0;
		box-sizing: border-box;
		background: var(--fg-8);
		color: var(--fg-33);
		-webkit-tap-highlight-color: transparent;
	}

	/* Posts: portrait frame; blog/event stay landscape. Always contain — never crop. */
	.cover-frame.moment {
		aspect-ratio: 3 / 4;
		max-height: min(56vh, 520px);
		margin-top: 12px;
		margin-left: auto;
		margin-right: auto;
		width: min(calc(100% - 32px), 360px);
		border-radius: 20px;
	}

	.cover-frame.has-media {
		color: #fff;
	}

	.cover-frame:hover {
		transform: scale(1.01);
	}

	.cover-media {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
		object-position: center;
		display: block;
	}

	.cover-affordance {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: color-mix(in srgb, var(--bg, #000) 0%, transparent);
		transition: background 160ms ease;
	}

	.cover-frame:not(.has-media) .cover-affordance {
		background: transparent;
	}

	.cover-frame.has-media .cover-affordance {
		opacity: 0;
		background: color-mix(in srgb, #000 28%, transparent);
	}

	.cover-frame.has-media:hover .cover-affordance,
	.cover-frame.has-media:focus-visible .cover-affordance {
		opacity: 1;
	}

	.sheet-title-row {
		flex-shrink: 0;
		padding: 10px 16px 8px;
		box-sizing: border-box;
	}

	.sheet-title-row :global(.sheet-input.pub-title) {
		font-size: 1.375rem;
		font-weight: 650;
		line-height: 1.25;
		letter-spacing: -0.01em;
	}

	.field-pad {
		flex-shrink: 0;
		padding: 10px 16px;
		box-sizing: border-box;
	}

	.caption-pad {
		padding-top: 14px;
	}

	.desc-input {
		display: block;
		width: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		outline: none;
		resize: none;
		background: transparent;
		color: var(--fg-66);
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 400;
		line-height: 1.45;
		min-height: 2.75rem;
		box-sizing: border-box;
	}

	.caption-input {
		min-height: 6.5rem;
		font-size: 1.0625rem;
		color: var(--fg);
		line-height: 1.5;
	}

	.desc-input::placeholder {
		color: var(--fg-33);
		font-weight: 500;
	}

	.body-pad {
		padding: 10px 16px;
		box-sizing: border-box;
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
		background: var(--glass-panel, var(--bg));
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

	.send-split {
		position: relative;
		margin-left: auto;
		display: inline-flex;
		align-items: stretch;
		height: var(--ctrl-h, 36px);
		border-radius: 9999px;
		overflow: visible;
		flex-shrink: 0;
		background:
			var(--button-primary-bg) padding-box,
			var(--glass-shine) border-box;
		border: 1px solid transparent;
		box-sizing: border-box;
	}

	.send-split.is-disabled {
		opacity: 0.5;
	}

	.send-split :global(.send-main.alpha-btn.sheet) {
		margin-left: 0;
		border-radius: 9999px 0 0 9999px;
		padding-right: 14px;
		padding-left: 16px;
		border: 0;
		background: transparent;
		backdrop-filter: none;
		-webkit-backdrop-filter: none;
		height: 100%;
		min-height: 0;
		transform: none;
	}

	.send-split.is-disabled :global(.send-main.alpha-btn.sheet:disabled),
	.send-split.is-disabled :global(.send-main.alpha-btn.sheet.disabled) {
		opacity: 1;
	}

	.send-split :global(.send-main.alpha-btn.sheet:hover:not(:disabled)),
	.send-split :global(.send-main.alpha-btn.sheet:active:not(:disabled)) {
		transform: none;
		background: color-mix(in srgb, var(--fg) 6%, transparent);
	}

	.send-divider {
		width: 1px;
		align-self: stretch;
		margin: 0;
		background: color-mix(in srgb, var(--button-primary-fg, var(--fg)) 22%, transparent);
		flex-shrink: 0;
		z-index: 1;
	}

	.send-schedule {
		width: 30px;
		margin: 0;
		padding: 0 8px 0 6px;
		border: 0;
		border-radius: 0 9999px 9999px 0;
		display: grid;
		place-items: center;
		background: transparent;
		color: color-mix(in srgb, var(--button-primary-fg, var(--fg)) 55%, transparent);
		cursor: pointer;
		line-height: 0;
		box-sizing: border-box;
		-webkit-tap-highlight-color: transparent;
	}

	.send-chevron {
		display: grid;
		place-items: center;
		padding-top: 2px;
		line-height: 0;
	}

	.send-schedule:disabled {
		opacity: 1;
		cursor: default;
	}

	.send-schedule:not(:disabled):hover {
		background: color-mix(in srgb, var(--fg) 6%, transparent);
	}

	.schedule-panel {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 12px;
		box-sizing: border-box;
	}

	.schedule-label {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-66);
	}

	.schedule-input {
		width: 100%;
		margin: 0;
		padding: 8px 10px;
		border: 0;
		border-radius: 8px;
		background: var(--fg-8);
		color: var(--fg);
		font: inherit;
		font-size: 0.875rem;
		box-sizing: border-box;
	}

	.schedule-opt,
	.schedule-confirm {
		width: 100%;
		padding: 8px 10px;
		border: 0;
		border-radius: 8px;
		background: var(--fg-8);
		color: var(--fg);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		text-align: left;
		box-sizing: border-box;
	}

	.schedule-confirm {
		background: var(--button-primary-bg, var(--fg));
		color: var(--button-primary-fg, var(--bg));
		text-align: center;
	}

	.schedule-confirm:disabled,
	.schedule-opt:disabled {
		opacity: 0.45;
		cursor: default;
	}
</style>
