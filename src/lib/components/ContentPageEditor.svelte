<script>
	/**
	 * Content page fields — design-system inputs, title+desc compose pairs, save per group.
	 * Server values are the source of truth; local `dirty` holds unsaved edits only.
	 */
	import { onMount } from 'svelte';
	import SegmentedControl from '@alpha/ui/SegmentedControl.svelte';
	import PrimaryButton from './PrimaryButton.svelte';
	import {
		cloneContentJson,
		contentPageById,
		contentPageValues,
		contentUi,
		groupContentFields,
		localizedLabel,
		persistContentFields,
		refreshContent
	} from '$lib/content.svelte.js';
	import { persistEditorMedia } from '$lib/pub-media.js';
	import { getAdminToken } from '$lib/mail-api.js';
	import { locale, t } from '$lib/i18n.svelte.js';

	/** @type {{ pageId: string }} */
	let { pageId } = $props();

	/** Unsaved edits keyed by field key (plain object, dotted keys OK). */
	let dirty = $state(/** @type {Record<string, unknown>} */ ({}));
	/** @type {string} */
	let lang = $state('fr');
	/** @type {string} */
	let langPage = $state('');
	/** @type {Record<string, boolean>} */
	let busyMap = $state({});
	/** @type {Record<string, string>} */
	let savedMap = $state({});
	/** @type {Record<string, string>} */
	let errMap = $state({});

	const page = $derived(contentPageById(pageId));
	const locales = $derived(
		contentUi.locales.length ? contentUi.locales : [contentUi.defaultLocale || 'en']
	);
	const hasLocalized = $derived(
		Boolean(page?.fields?.some((f) => f.localized || f.item_fields?.some((i) => i.localized)))
	);
	const groups = $derived(groupContentFields(page?.fields || []));
	const LANG_EMOJI = /** @type {Record<string, string>} */ ({
		en: '🇬🇧',
		fr: '🇫🇷',
		nl: '🇳🇱',
		es: '🇪🇸'
	});

	const langOptions = $derived(
		locales.map((code) => ({
			value: code,
			label: code.toUpperCase(),
			emoji: LANG_EMOJI[code] || '🌐'
		}))
	);
	const canSave = $derived(Boolean(getAdminToken()));

	/** Live server map for this page (recomputes when contentUi.values changes). */
	const serverVals = $derived(contentPageValues(pageId));

	/** Merged view: server + dirty overrides. */
	const view = $derived(/** @type {Record<string, unknown>} */ ({ ...serverVals, ...dirty }));

	onMount(() => {
		if (!contentUi.loaded && !contentUi.loading) void refreshContent();
	});

	/* Reset dirty + language when navigating to another content page. */
	$effect(() => {
		const id = pageId;
		if (langPage === id) return;
		langPage = id;
		dirty = {};
		busyMap = {};
		savedMap = {};
		errMap = {};
		const def = contentUi.defaultLocale || locales[0] || 'en';
		lang = locales.includes(def) ? def : locales[0] || 'en';
	});

	/**
	 * @param {string} key
	 */
	function rawField(key) {
		return view[key];
	}

	/**
	 * @param {unknown} value
	 * @param {boolean} localized
	 */
	function readScalar(value, localized) {
		if (localized) {
			if (value && typeof value === 'object' && !Array.isArray(value)) {
				const map = /** @type {Record<string, unknown>} */ (value);
				const hit = map[lang] ?? map.fr ?? map.en;
				return hit == null ? '' : String(hit);
			}
			return value == null ? '' : String(value);
		}
		if (value == null) return '';
		if (typeof value === 'object') return '';
		return String(value);
	}

	/**
	 * @param {string} key
	 * @param {string} next
	 * @param {boolean} localized
	 */
	function writeScalar(key, next, localized) {
		if (localized) {
			const cur = rawField(key);
			const prev =
				cur && typeof cur === 'object' && !Array.isArray(cur)
					? { .../** @type {Record<string, string>} */ (cloneContentJson(cur)) }
					: {};
			prev[lang] = next;
			dirty = { ...dirty, [key]: prev };
			return;
		}
		dirty = { ...dirty, [key]: next };
	}

	/**
	 * @param {string} key
	 * @param {string} next
	 * @param {'number' | 'text'} as
	 */
	function writePlain(key, next, as) {
		if (as === 'number') {
			const n = Number(next);
			dirty = { ...dirty, [key]: Number.isFinite(n) ? n : next };
			return;
		}
		dirty = { ...dirty, [key]: next };
	}

	/**
	 * @param {string} key
	 * @returns {Record<string, unknown>[]}
	 */
	function listRows(key) {
		const raw = rawField(key);
		return Array.isArray(raw) ? /** @type {Record<string, unknown>[]} */ (cloneContentJson(raw)) : [];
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
		dirty = { ...dirty, [key]: [...rows, emptyRow(field)] };
	}

	/**
	 * @param {string} key
	 * @param {number} index
	 */
	function removeRow(key, index) {
		dirty = { ...dirty, [key]: listRows(key).filter((_, i) => i !== index) };
	}

	/**
	 * @param {string} key
	 * @param {number} index
	 * @param {number} dir
	 */
	function moveRow(key, index, dir) {
		const rows = listRows(key);
		const j = index + dir;
		if (j < 0 || j >= rows.length) return;
		const tmp = rows[index];
		rows[index] = rows[j];
		rows[j] = tmp;
		dirty = { ...dirty, [key]: rows };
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
		const rows = listRows(listKey);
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
		dirty = { ...dirty, [listKey]: rows };
	}

	/**
	 * @param {string} key
	 * @param {FileList | null} files
	 */
	async function onImagePick(key, files) {
		const file = files?.[0];
		if (!file) return;
		busyMap = { ...busyMap, [key]: true };
		errMap = { ...errMap, [key]: '' };
		try {
			const { src } = await persistEditorMedia(file);
			dirty = { ...dirty, [key]: src };
		} catch (e) {
			errMap = { ...errMap, [key]: e instanceof Error ? e.message : String(e) };
		} finally {
			busyMap = { ...busyMap, [key]: false };
		}
	}

	/**
	 * @param {string} listKey
	 * @param {number} index
	 * @param {string} itemKey
	 * @param {FileList | null} files
	 */
	async function onListImagePick(listKey, index, itemKey, files) {
		const file = files?.[0];
		if (!file) return;
		const busyKey = `${listKey}:${index}:${itemKey}`;
		busyMap = { ...busyMap, [busyKey]: true, [listKey]: true };
		errMap = { ...errMap, [listKey]: '' };
		try {
			const { src } = await persistEditorMedia(file);
			writeListCell(listKey, index, itemKey, src, false, 'text');
		} catch (e) {
			errMap = { ...errMap, [listKey]: e instanceof Error ? e.message : String(e) };
		} finally {
			busyMap = { ...busyMap, [busyKey]: false, [listKey]: false };
		}
	}

	/**
	 * @param {string} groupId
	 * @param {string[]} keys
	 */
	async function saveKeys(groupId, keys) {
		if (!canSave) return;
		busyMap = { ...busyMap, [groupId]: true };
		errMap = { ...errMap, [groupId]: '' };
		savedMap = { ...savedMap, [groupId]: '' };
		try {
			/** @type {Record<string, unknown>} */
			const patch = {};
			for (const key of keys) {
				patch[key] = key in dirty ? dirty[key] : serverVals[key];
			}
			await persistContentFields(pageId, patch);
			/* Drop saved keys from dirty so serverVals show through. */
			const next = { ...dirty };
			for (const key of keys) delete next[key];
			dirty = next;
			savedMap = { ...savedMap, [groupId]: '1' };
			setTimeout(() => {
				savedMap = { ...savedMap, [groupId]: '' };
			}, 1400);
		} catch (e) {
			errMap = { ...errMap, [groupId]: e instanceof Error ? e.message : String(e) };
		} finally {
			busyMap = { ...busyMap, [groupId]: false };
		}
	}

	/**
	 * @param {ReturnType<typeof groupContentFields>[number]} group
	 */
	function groupTitle(group) {
		if (group.kind === 'pair') {
			const stem = group.title.key.includes('.')
				? group.title.key.slice(0, group.title.key.lastIndexOf('.'))
				: group.title.key;
			const pretty = stem.replace(/[._-]+/g, ' ').trim();
			return pretty ? pretty.charAt(0).toUpperCase() + pretty.slice(1) : group.title.key;
		}
		const f = group.field;
		return localizedLabel(f.label, locale.value) || f.key;
	}
</script>

{#if !page}
	<p class="muted">{t('content.pageMissing')}</p>
{:else if contentUi.loading && Object.keys(serverVals).length === 0}
	<p class="muted">{t('common.loading')}</p>
{:else}
	<div class="editor">
		{#if hasLocalized && locales.length > 1}
			<div class="lang-wrap">
				<SegmentedControl
					options={langOptions}
					value={lang}
					label={t('common.language')}
					onchange={(next) => (lang = next)}
				/>
			</div>
		{/if}

		{#if !canSave}
			<p class="banner">{t('content.needToken')}</p>
		{/if}

		{#if contentUi.loaded && Object.keys(serverVals).length === 0}
			<p class="banner">{t('content.noValues')}</p>
		{/if}

		{#each groups as group (group.id)}
			{#if group.kind === 'pair'}
				<section class="block">
					<h3 class="block-title">{groupTitle(group)}</h3>
					<div class="compose">
						<input
							class="compose-title"
							type="text"
							disabled={busyMap[group.id]}
							value={readScalar(rawField(group.title.key), !!group.title.localized)}
							oninput={(e) =>
								writeScalar(group.title.key, e.currentTarget.value, !!group.title.localized)}
							placeholder={localizedLabel(group.title.label, locale.value)}
						/>
						<div class="compose-rule" aria-hidden="true"></div>
						<!-- Bley contact pattern: CTA sits inside the body field, no foot divider -->
						<div class="compose-body-wrap">
							<textarea
								class="compose-body"
								rows="4"
								disabled={busyMap[group.id]}
								value={readScalar(rawField(group.body.key), !!group.body.localized)}
								oninput={(e) =>
									writeScalar(group.body.key, e.currentTarget.value, !!group.body.localized)}
								placeholder={localizedLabel(group.body.label, locale.value)}
							></textarea>
							<div class="compose-send">
								{#if savedMap[group.id]}
									<span class="saved">{t('content.saved')}</span>
								{:else if errMap[group.id]}
									<span class="err">{errMap[group.id]}</span>
								{/if}
								<PrimaryButton
									size="sm"
									disabled={busyMap[group.id] || !canSave}
									onclick={() => void saveKeys(group.id, [group.title.key, group.body.key])}
								>
									{busyMap[group.id] ? t('web.saving') : t('common.save')}
								</PrimaryButton>
							</div>
						</div>
					</div>
				</section>
			{:else if group.kind === 'list'}
				{@const field = group.field}
				<section class="block">
					<div class="block-head">
						<h3 class="block-title">{groupTitle(group)}</h3>
						<button
							type="button"
							class="pill"
							disabled={busyMap[group.id] || listRows(field.key).length >= (field.max_items ?? 99)}
							onclick={() => addRow(field.key, field)}
						>
							{t('content.addRow')}
						</button>
					</div>
					<div class="compose list-shell">
						{#if listRows(field.key).length === 0}
							<p class="muted tight pad">{t('content.emptyList')}</p>
						{:else}
							<ul class="rows inset">
								{#each listRows(field.key) as row, index (`${field.key}-${index}`)}
									<li class="row-card">
										<div class="row-tools">
											<span class="row-index">{index + 1}</span>
											<button
												type="button"
												class="pill quiet"
												disabled={busyMap[group.id] || index === 0}
												onclick={() => moveRow(field.key, index, -1)}
												aria-label={t('content.moveUp')}>↑</button
											>
											<button
												type="button"
												class="pill quiet"
												disabled={busyMap[group.id] || index >= listRows(field.key).length - 1}
												onclick={() => moveRow(field.key, index, 1)}
												aria-label={t('content.moveDown')}>↓</button
											>
											<button
												type="button"
												class="pill quiet danger"
												disabled={busyMap[group.id]}
												onclick={() => removeRow(field.key, index)}>{t('common.delete')}</button
											>
										</div>
										{#each field.item_fields || [] as item (item.key)}
											{#if item.type === 'image'}
												<div class="row image-row">
													<span>{localizedLabel(item.label, locale.value) || item.key}</span>
													<div class="image-field">
														{#if row[item.key]}
															<img class="preview" src={String(row[item.key])} alt="" />
														{:else}
															<div class="preview empty" aria-hidden="true"></div>
														{/if}
														<div class="image-actions">
															<PrimaryButton
																size="sm"
																disabled={busyMap[group.id]}
																onclick={() =>
																	document
																		.getElementById(`img-${group.id}-${index}-${item.key}`)
																		?.click()}
															>
																{row[item.key] ? t('content.replaceImage') : t('content.pickImage')}
															</PrimaryButton>
															{#if row[item.key]}
																<button
																	type="button"
																	class="pill quiet"
																	disabled={busyMap[group.id]}
																	onclick={() =>
																		writeListCell(field.key, index, item.key, '', false, 'text')}
																>
																	{t('content.clearImage')}
																</button>
															{/if}
														</div>
														<input
															id={`img-${group.id}-${index}-${item.key}`}
															type="file"
															accept="image/jpeg,image/png,image/webp,image/*"
															hidden
															disabled={busyMap[group.id]}
															onchange={(e) =>
																void onListImagePick(
																	field.key,
																	index,
																	item.key,
																	e.currentTarget.files
																)}
														/>
													</div>
												</div>
											{:else}
												<label class="row">
													<span>{localizedLabel(item.label, locale.value) || item.key}</span>
													{#if item.type === 'textarea'}
														<textarea
															rows="3"
															disabled={busyMap[group.id]}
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
															type="number"
															step="any"
															disabled={busyMap[group.id]}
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
															type="text"
															disabled={busyMap[group.id]}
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
											{/if}
										{/each}
									</li>
								{/each}
							</ul>
						{/if}
						<div class="compose-send in-shell">
							{#if savedMap[group.id]}
								<span class="saved">{t('content.saved')}</span>
							{:else if errMap[group.id]}
								<span class="err">{errMap[group.id]}</span>
							{/if}
							<PrimaryButton
								size="sm"
								disabled={busyMap[group.id] || !canSave}
								onclick={() => void saveKeys(group.id, [field.key])}
							>
								{busyMap[group.id] ? t('web.saving') : t('common.save')}
							</PrimaryButton>
						</div>
					</div>
				</section>
			{:else}
				{@const field = group.field}
				<section class="block">
					<h3 class="block-title">{groupTitle(group)}</h3>
					{#if field.type === 'image'}
						<div class="compose image-shell">
							<div class="image-field">
								{#if rawField(field.key)}
									<img class="preview lg" src={String(rawField(field.key))} alt="" />
								{:else}
									<div class="preview lg empty" aria-hidden="true"></div>
								{/if}
								<div class="image-actions">
									<PrimaryButton
										size="sm"
										disabled={busyMap[group.id]}
										onclick={() => document.getElementById(`img-${group.id}`)?.click()}
									>
										{busyMap[group.id]
											? t('common.uploading')
											: rawField(field.key)
												? t('content.replaceImage')
												: t('content.pickImage')}
									</PrimaryButton>
									{#if rawField(field.key)}
										<button
											type="button"
											class="pill quiet"
											disabled={busyMap[group.id]}
											onclick={() => (dirty = { ...dirty, [field.key]: '' })}
										>
											{t('content.clearImage')}
										</button>
									{/if}
								</div>
								<input
									id={`img-${group.id}`}
									type="file"
									accept="image/jpeg,image/png,image/webp,image/*"
									hidden
									disabled={busyMap[group.id]}
									onchange={(e) => void onImagePick(field.key, e.currentTarget.files)}
								/>
							</div>
							<div class="compose-send in-shell">
								{#if savedMap[group.id]}
									<span class="saved">{t('content.saved')}</span>
								{:else if errMap[group.id]}
									<span class="err">{errMap[group.id]}</span>
								{/if}
								<PrimaryButton
									size="sm"
									disabled={busyMap[group.id] || !canSave}
									onclick={() => void saveKeys(group.id, [field.key])}
								>
									{busyMap[group.id] ? t('web.saving') : t('common.save')}
								</PrimaryButton>
							</div>
						</div>
					{:else if field.type === 'textarea'}
						<div class="compose">
							<div class="compose-body-wrap">
								<textarea
									class="compose-body solo"
									rows="4"
									disabled={busyMap[group.id]}
									value={readScalar(rawField(field.key), !!field.localized)}
									oninput={(e) => writeScalar(field.key, e.currentTarget.value, !!field.localized)}
									placeholder={localizedLabel(field.label, locale.value)}
								></textarea>
								<div class="compose-send">
									{#if savedMap[group.id]}
										<span class="saved">{t('content.saved')}</span>
									{:else if errMap[group.id]}
										<span class="err">{errMap[group.id]}</span>
									{/if}
									<PrimaryButton
										size="sm"
										disabled={busyMap[group.id] || !canSave}
										onclick={() => void saveKeys(group.id, [field.key])}
									>
										{busyMap[group.id] ? t('web.saving') : t('common.save')}
									</PrimaryButton>
								</div>
							</div>
						</div>
					{:else}
						<div class="field-shell">
							<input
								type={field.type === 'url' ? 'url' : field.type === 'number' ? 'number' : 'text'}
								step={field.type === 'number' ? 'any' : undefined}
								disabled={busyMap[group.id]}
								aria-label={localizedLabel(field.label, locale.value) || field.key}
								value={field.type === 'number'
									? (rawField(field.key) ?? '')
									: readScalar(rawField(field.key), !!field.localized)}
								oninput={(e) =>
									field.type === 'number'
										? writePlain(field.key, e.currentTarget.value, 'number')
										: writeScalar(field.key, e.currentTarget.value, !!field.localized)}
							/>
							{#if savedMap[group.id]}
								<span class="saved shell-status">{t('content.saved')}</span>
							{:else if errMap[group.id]}
								<span class="err shell-status">{errMap[group.id]}</span>
							{/if}
							<PrimaryButton
								size="sm"
								disabled={busyMap[group.id] || !canSave}
								onclick={() => void saveKeys(group.id, [field.key])}
							>
								{busyMap[group.id] ? t('web.saving') : t('common.save')}
							</PrimaryButton>
						</div>
					{/if}
				</section>
			{/if}
		{/each}
	</div>
{/if}

<style>
	.editor {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
		padding: 4px 2px 32px;
		box-sizing: border-box;
		width: 100%;
		max-width: none;
	}

	.lang-wrap {
		width: 100%;
		max-width: 20rem;
	}

	/* Design system: never show textarea resize triangles */
	.editor :global(textarea) {
		resize: none;
	}

	.banner {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--fg-66);
	}

	.block {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
	}

	.block-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.block-title {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--fg);
		line-height: 1.3;
	}

	.compose {
		display: flex;
		flex-direction: column;
		width: 100%;
		box-sizing: border-box;
		border-radius: 16px;
		border: 1px solid var(--fg-8);
		background: color-mix(in srgb, var(--fg) 4%, transparent);
		overflow: hidden;
	}

	.compose-title,
	.compose-body {
		display: block;
		width: 100%;
		margin: 0;
		border: none;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 500;
		line-height: 1.35;
		outline: none;
		box-sizing: border-box;
	}

	.compose-title {
		height: 2.75rem;
		padding: 0 1rem;
	}

	.compose-body {
		min-height: 6.5rem;
		padding: 0.85rem 1rem 3.1rem;
		resize: none;
		font-weight: 400;
		line-height: 1.45;
	}

	.compose-body.solo {
		min-height: 7rem;
	}

	.compose-title::placeholder,
	.compose-body::placeholder {
		color: var(--fg-33);
	}

	.compose-rule {
		height: 1px;
		background: var(--fg-8);
	}

	/* Bley contact: CTA floats inside the body field — never a foot row + divider */
	.compose-body-wrap {
		position: relative;
	}

	.compose-send {
		position: absolute;
		right: 0.55rem;
		bottom: 0.55rem;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.compose-send.in-shell {
		position: static;
		justify-content: flex-end;
		padding: 0.55rem 0.75rem 0.65rem;
	}

	.compose-send :global(.alpha-btn),
	.compose-send :global(.btn) {
		height: 32px;
		min-height: 32px;
		padding: 0 0.9rem;
		font-size: 13px;
	}

	.row {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.35rem;
		font-size: 0.875rem;
		font-weight: 600;
	}

	.row span {
		color: var(--fg-66);
		font-weight: 500;
		font-size: 0.8125rem;
	}

	.row input,
	.row textarea {
		width: 100%;
		padding: 0 0.75rem;
		border-radius: 999px;
		border: 1px solid var(--fg-8);
		background: color-mix(in srgb, var(--fg) 4%, transparent);
		color: var(--fg);
		font: inherit;
		font-weight: 400;
		box-sizing: border-box;
		outline: none;
	}

	.row input {
		height: 2.5rem;
	}

	.row textarea {
		border-radius: 14px;
		padding: 0.75rem;
		min-height: 4.5rem;
		resize: none;
		line-height: 1.45;
	}

	/* Subscribe-style: save pill lives inside the field shell */
	.field-shell {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 2.75rem;
		padding: 4px;
		box-sizing: border-box;
		border-radius: 999px;
		border: 1px solid var(--fg-8);
		background: color-mix(in srgb, var(--fg) 4%, transparent);
	}

	.field-shell input {
		flex: 1;
		min-width: 0;
		height: 2.5rem;
		margin: 0;
		padding: 0 0.75rem;
		border: 0;
		border-radius: 0;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-weight: 400;
		outline: none;
		box-sizing: border-box;
	}

	.field-shell :global(.alpha-btn),
	.field-shell :global(.btn) {
		flex-shrink: 0;
	}

	.list-shell .rows.inset {
		padding: 10px;
	}

	.list-shell .muted.pad,
	.image-shell .image-field {
		padding: 12px;
	}

	.shell-status {
		flex-shrink: 0;
		padding: 0 4px;
		white-space: nowrap;
	}

	.row input:focus,
	.row textarea:focus {
		border-color: var(--fg-16);
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		border: 0;
	}

	.image-row {
		gap: 0.5rem;
	}

	.image-field {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}

	.image-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.preview {
		width: 96px;
		height: 64px;
		object-fit: cover;
		border-radius: 12px;
		background: var(--fg-8);
		border: 1px solid var(--fg-8);
		box-sizing: border-box;
	}

	.preview.lg {
		width: 160px;
		height: 104px;
		border-radius: 14px;
	}

	.preview.empty {
		background: color-mix(in srgb, var(--fg) 4%, transparent);
	}

	.pill {
		display: inline-flex;
		align-items: center;
		justify-content: center;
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

	.muted {
		color: var(--fg-33);
		font-size: 0.875rem;
	}

	.muted.tight {
		margin: 0;
	}

	.saved {
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--accent-1, var(--fg-66));
	}

	.err {
		font-size: 0.8125rem;
		color: var(--accent-3, var(--destructive, #c44));
	}
</style>
