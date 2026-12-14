<script>
	/**
	 * Edit one content page’s fields — live on save. Form fields only (no WYSIWYG).
	 */
	import { tick } from 'svelte';
	import PrimaryButton from './PrimaryButton.svelte';
	import {
		contentPageById,
		contentPageValues,
		contentUi,
		localizedLabel,
		persistContentPage
	} from '$lib/content.svelte.js';
	import { persistEditorMedia } from '$lib/pub-media.js';
	import { getAdminToken } from '$lib/mail-api.js';
	import { locale, t } from '$lib/i18n.svelte.js';
	import { activeWebsite } from '$lib/sections.js';

	/** @type {{ pageId: string }} */
	let { pageId } = $props();

	/** @type {Record<string, unknown>} */
	let draft = $state({});
	/** @type {string} */
	let seededFor = $state('');
	let busy = $state(false);
	let savedFlash = $state(false);
	let err = $state('');
	/** @type {string} */
	let lang = $state('fr');

	const page = $derived(contentPageById(pageId));
	const locales = $derived(
		contentUi.locales.length ? contentUi.locales : [contentUi.defaultLocale || 'en']
	);
	const hasLocalized = $derived(
		Boolean(page?.fields?.some((f) => f.localized || f.item_fields?.some((i) => i.localized)))
	);
	const site = $derived(activeWebsite());

	$effect(() => {
		const id = pageId;
		const p = contentPageById(id);
		if (!p) return;
		const key = `${id}:${contentUi.updatedAt || ''}`;
		if (seededFor === key) return;
		seededFor = key;
		draft = structuredClone(contentPageValues(id));
		lang = locales.includes(contentUi.defaultLocale)
			? contentUi.defaultLocale
			: locales[0] || 'en';
		err = '';
		savedFlash = false;
		tick();
	});

	/**
	 * @param {unknown} value
	 * @param {boolean} localized
	 */
	function readScalar(value, localized) {
		if (localized) {
			const map = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
			return String(/** @type {Record<string, unknown>} */ (map)[lang] ?? '');
		}
		if (value == null) return '';
		return String(value);
	}

	/**
	 * @param {string} key
	 * @param {string} next
	 * @param {boolean} localized
	 */
	function writeScalar(key, next, localized) {
		if (localized) {
			const prev =
				draft[key] && typeof draft[key] === 'object' && !Array.isArray(draft[key])
					? { .../** @type {Record<string, string>} */ (draft[key]) }
					: {};
			prev[lang] = next;
			draft = { ...draft, [key]: prev };
			return;
		}
		draft = { ...draft, [key]: next };
	}

	/**
	 * @param {string} key
	 * @param {string | number} next
	 * @param {'number' | 'text'} as
	 */
	function writePlain(key, next, as) {
		if (as === 'number') {
			const n = Number(next);
			draft = { ...draft, [key]: Number.isFinite(n) ? n : next };
			return;
		}
		draft = { ...draft, [key]: next };
	}

	/**
	 * @param {string} key
	 * @returns {Record<string, unknown>[]}
	 */
	function listRows(key) {
		const raw = draft[key];
		return Array.isArray(raw) ? /** @type {Record<string, unknown>[]} */ (raw) : [];
	}

	/**
	 * @param {import('$lib/content.svelte.js').ContentFieldDef} field
	 */
	function emptyRow(field) {
		/** @type {Record<string, unknown>} */
		const row = {};
		for (const item of field.item_fields || []) {
			if (item.localized) {
				/** @type {Record<string, string>} */
				const loc = {};
				for (const l of locales) loc[l] = '';
				row[item.key] = loc;
			} else if (item.type === 'number') {
				row[item.key] = 0;
			} else if (item.type === 'list') {
				row[item.key] = [];
			} else {
				row[item.key] = '';
			}
		}
		return row;
	}

	/**
	 * @param {string} key
	 * @param {import('$lib/content.svelte.js').ContentFieldDef} field
	 */
	function addRow(key, field) {
		const max = field.max_items ?? 99;
		const rows = listRows(key);
		if (rows.length >= max) return;
		draft = { ...draft, [key]: [...rows, emptyRow(field)] };
	}

	/**
	 * @param {string} key
	 * @param {number} index
	 */
	function removeRow(key, index) {
		const rows = listRows(key).filter((_, i) => i !== index);
		draft = { ...draft, [key]: rows };
	}

	/**
	 * @param {string} key
	 * @param {number} index
	 * @param {number} dir
	 */
	function moveRow(key, index, dir) {
		const rows = [...listRows(key)];
		const j = index + dir;
		if (j < 0 || j >= rows.length) return;
		const tmp = rows[index];
		rows[index] = rows[j];
		rows[j] = tmp;
		draft = { ...draft, [key]: rows };
	}

	/**
	 * @param {string} listKey
	 * @param {number} index
	 * @param {string} itemKey
	 * @param {string} next
	 * @param {boolean} localized
	 * @param {'number' | 'text'} as
	 */
	function writeListCell(listKey, index, itemKey, next, localized, as) {
		const rows = listRows(listKey).map((r) => ({ ...r }));
		const row = { ...(rows[index] || {}) };
		if (localized) {
			const prev =
				row[itemKey] && typeof row[itemKey] === 'object' && !Array.isArray(row[itemKey])
					? { .../** @type {Record<string, string>} */ (row[itemKey]) }
					: {};
			prev[lang] = next;
			row[itemKey] = prev;
		} else if (as === 'number') {
			const n = Number(next);
			row[itemKey] = Number.isFinite(n) ? n : next;
		} else {
			row[itemKey] = next;
		}
		rows[index] = row;
		draft = { ...draft, [listKey]: rows };
	}

	/**
	 * @param {string} key
	 * @param {FileList | null} files
	 */
	async function onImagePick(key, files) {
		const file = files?.[0];
		if (!file) return;
		busy = true;
		err = '';
		try {
			const { src } = await persistEditorMedia(file);
			draft = { ...draft, [key]: src };
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	async function save() {
		if (!page) return;
		busy = true;
		err = '';
		savedFlash = false;
		try {
			await persistContentPage(pageId, draft);
			savedFlash = true;
			setTimeout(() => {
				savedFlash = false;
			}, 1600);
		} catch (e) {
			err = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	function openOnSite() {
		const base = String(site?.siteUrl || '').replace(/\/$/, '');
		const path = page?.path || '/';
		if (!base) return;
		const def = contentUi.defaultLocale || 'fr';
		const multilang = locales.length > 1 && def !== 'en';
		const href =
			multilang && path === '/'
				? `${base}/${def}`
				: multilang && !path.startsWith(`/${def}`)
					? `${base}/${def}${path.startsWith('/') ? path : `/${path}`}`
					: `${base}${path.startsWith('/') ? path : `/${path}`}`;
		window.open(href, '_blank', 'noopener,noreferrer');
	}
</script>

{#if !page}
	<p class="muted">{t('content.pageMissing')}</p>
{:else}
	<div class="editor">
		<div class="head">
			<div class="head-text">
				<h2 class="title">{localizedLabel(page.label, locale.value) || page.id}</h2>
				{#if page.path}
					<p class="path">{page.path}</p>
				{/if}
			</div>
			<div class="head-actions">
				{#if page.path && site?.siteUrl}
					<button type="button" class="pill quiet" onclick={openOnSite}>{t('content.openSite')}</button>
				{/if}
			</div>
		</div>

		{#if hasLocalized && locales.length > 1}
			<div class="lang-seg" role="group" aria-label={t('common.language')}>
				{#each locales as code (code)}
					<button type="button" class:on={lang === code} onclick={() => (lang = code)}>
						{code.toUpperCase()}
					</button>
				{/each}
			</div>
		{/if}

		{#if !getAdminToken()}
			<p class="banner">{t('content.needToken')}</p>
		{/if}

		{#each page.fields as field (field.key)}
			{#if field.type === 'list'}
				<section class="list-block">
					<div class="list-head">
						<span class="field-label">{localizedLabel(field.label, locale.value) || field.key}</span>
						<button
							type="button"
							class="pill"
							disabled={busy || listRows(field.key).length >= (field.max_items ?? 99)}
							onclick={() => addRow(field.key, field)}
						>
							{t('content.addRow')}
						</button>
					</div>
					{#if field.hint}
						<p class="hint">{localizedLabel(field.hint, locale.value)}</p>
					{/if}
					{#if listRows(field.key).length === 0}
						<p class="muted tight">{t('content.emptyList')}</p>
					{:else}
						<ul class="rows">
							{#each listRows(field.key) as row, index (index)}
								<li class="row-card">
									<div class="row-tools">
										<span class="row-index">{index + 1}</span>
										<button
											type="button"
											class="pill quiet"
											disabled={busy || index === 0}
											onclick={() => moveRow(field.key, index, -1)}
											aria-label={t('content.moveUp')}
										>
											↑
										</button>
										<button
											type="button"
											class="pill quiet"
											disabled={busy || index >= listRows(field.key).length - 1}
											onclick={() => moveRow(field.key, index, 1)}
											aria-label={t('content.moveDown')}
										>
											↓
										</button>
										<button
											type="button"
											class="pill quiet danger"
											disabled={busy}
											onclick={() => removeRow(field.key, index)}
										>
											{t('common.delete')}
										</button>
									</div>
									{#each field.item_fields || [] as item (item.key)}
										<label class="field">
											<span class="field-label"
												>{localizedLabel(item.label, locale.value) || item.key}</span
											>
											{#if item.type === 'textarea'}
												<textarea
													class="sheet-input desc"
													rows="3"
													disabled={busy}
													value={readScalar(row[item.key], !!item.localized)}
													oninput={(e) =>
														writeListCell(
															field.key,
															index,
															item.key,
															e.currentTarget.value,
															!!item.localized,
															'text'
														)}
												></textarea>
											{:else if item.type === 'number'}
												<input
													class="sheet-input"
													type="number"
													step="any"
													disabled={busy}
													value={row[item.key] ?? ''}
													oninput={(e) =>
														writeListCell(
															field.key,
															index,
															item.key,
															e.currentTarget.value,
															false,
															'number'
														)}
												/>
											{:else}
												<input
													class="sheet-input"
													type="text"
													disabled={busy}
													value={readScalar(row[item.key], !!item.localized)}
													oninput={(e) =>
														writeListCell(
															field.key,
															index,
															item.key,
															e.currentTarget.value,
															!!item.localized,
															'text'
														)}
												/>
											{/if}
										</label>
									{/each}
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			{:else}
				<label class="field">
					<span class="field-label">{localizedLabel(field.label, locale.value) || field.key}</span>
					{#if field.hint}
						<span class="hint">{localizedLabel(field.hint, locale.value)}</span>
					{/if}
					{#if field.type === 'textarea'}
						<textarea
							class="sheet-input desc"
							rows="4"
							disabled={busy}
							value={readScalar(draft[field.key], !!field.localized)}
							oninput={(e) => writeScalar(field.key, e.currentTarget.value, !!field.localized)}
						></textarea>
					{:else if field.type === 'image'}
						<div class="image-field">
							{#if draft[field.key]}
								<img class="preview" src={String(draft[field.key])} alt="" />
							{/if}
							<label class="pill file">
								{draft[field.key] ? t('content.replaceImage') : t('content.pickImage')}
								<input
									type="file"
									accept="image/*"
									disabled={busy}
									onchange={(e) => void onImagePick(field.key, e.currentTarget.files)}
								/>
							</label>
							{#if draft[field.key]}
								<button
									type="button"
									class="pill quiet"
									disabled={busy}
									onclick={() => (draft = { ...draft, [field.key]: '' })}
								>
									{t('content.clearImage')}
								</button>
							{/if}
						</div>
					{:else if field.type === 'number'}
						<input
							class="sheet-input"
							type="number"
							step="any"
							disabled={busy}
							value={draft[field.key] ?? ''}
							oninput={(e) => writePlain(field.key, e.currentTarget.value, 'number')}
						/>
					{:else if field.type === 'url'}
						<input
							class="sheet-input"
							type="url"
							disabled={busy}
							value={readScalar(draft[field.key], !!field.localized)}
							oninput={(e) => writeScalar(field.key, e.currentTarget.value, !!field.localized)}
						/>
					{:else}
						<input
							class="sheet-input"
							type="text"
							disabled={busy}
							value={readScalar(draft[field.key], !!field.localized)}
							oninput={(e) => writeScalar(field.key, e.currentTarget.value, !!field.localized)}
						/>
					{/if}
				</label>
			{/if}
			<div class="form-divider"></div>
		{/each}

		{#if err}
			<p class="err" role="alert">{err}</p>
		{/if}

		<div class="dock">
			{#if savedFlash}
				<span class="saved">{t('content.saved')}</span>
			{:else}
				<span class="hint-live">{t('content.liveHint')}</span>
			{/if}
			<PrimaryButton size="sheet" disabled={busy || !getAdminToken()} onclick={() => void save()}>
				{busy ? t('web.saving') : t('common.save')}
			</PrimaryButton>
		</div>
	</div>
{/if}

<style>
	.editor {
		display: flex;
		flex-direction: column;
		gap: 0;
		padding: 4px 4px 88px;
		box-sizing: border-box;
		max-width: 40rem;
	}

	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 12px;
	}

	.title {
		margin: 0;
		font-size: 1.05rem;
		font-weight: 600;
		color: var(--fg);
		line-height: 1.3;
	}

	.path {
		margin: 4px 0 0;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
	}

	.head-actions {
		display: flex;
		gap: 8px;
		flex-shrink: 0;
	}

	.lang-seg {
		display: inline-flex;
		gap: 2px;
		padding: 3px;
		margin-bottom: 14px;
		border-radius: 999px;
		background: var(--fg-8);
		width: fit-content;
	}

	.lang-seg button {
		border: 0;
		background: transparent;
		color: var(--fg-66);
		font: inherit;
		font-size: 0.75rem;
		font-weight: 600;
		padding: 6px 12px;
		border-radius: 999px;
		cursor: pointer;
	}

	.lang-seg button.on {
		background: var(--fg-4);
		color: var(--fg);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin: 0;
	}

	.field-label {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--fg-66);
		letter-spacing: var(--eyebrow-tracking, 0.02em);
	}

	.hint,
	.hint-live {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--fg-33);
		line-height: 1.35;
	}

	.sheet-input {
		width: 100%;
		box-sizing: border-box;
	}

	.sheet-input.desc {
		min-height: 5.5rem;
		resize: vertical;
		line-height: 1.45;
	}

	.image-field {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}

	.preview {
		width: 96px;
		height: 64px;
		object-fit: cover;
		border-radius: 10px;
		background: var(--fg-8);
	}

	.pill {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		border: 0;
		border-radius: 999px;
		padding: 8px 14px;
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--fg);
		background: var(--fg-8);
		cursor: pointer;
	}

	.pill:disabled {
		opacity: 0.45;
		cursor: default;
	}

	.pill.quiet {
		color: var(--fg-66);
		background: transparent;
	}

	.pill.danger {
		color: var(--accent-3, var(--destructive, #c44));
	}

	.pill.file {
		position: relative;
		overflow: hidden;
	}

	.pill.file input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}

	.list-block {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.list-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.rows {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.row-card {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 12px;
		border-radius: 14px;
		background: var(--fg-4);
		box-sizing: border-box;
	}

	.row-tools {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.row-index {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--fg-33);
		margin-right: auto;
		padding-right: 2px;
	}

	.banner {
		margin: 0 0 12px;
		font-size: 0.8125rem;
		color: var(--fg-66);
	}

	.muted {
		color: var(--fg-33);
		font-size: 0.875rem;
	}

	.muted.tight {
		margin: 0;
	}

	.err {
		margin: 8px 0 0;
		color: var(--accent-3, var(--destructive, #c44));
		font-size: 0.8125rem;
	}

	.dock {
		position: sticky;
		bottom: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 12px 0 4px;
		margin-top: 8px;
		background: linear-gradient(to top, var(--modal-bg, var(--bg)) 70%, transparent);
	}

	.saved {
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--accent-1, var(--fg-66));
	}

	.form-divider {
		height: 1px;
		margin: 14px 0;
		background: var(--fg-8);
		border: 0;
	}
</style>
