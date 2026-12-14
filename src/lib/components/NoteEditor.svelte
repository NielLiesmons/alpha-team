<script>
	/**
	 * Shared rich text editor (notes, tasks, mail, publications).
	 * Empty lines: “Type / for commands” + round + (attach media).
	 * `/` opens a flat Aa-style WYSIWYG style list (not categorized).
	 */
	import { onDestroy, onMount, tick } from 'svelte';
	import { Editor } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import Link from '@tiptap/extension-link';
	import Image from '@tiptap/extension-image';
	import Placeholder from '@tiptap/extension-placeholder';
	import TaskList from '@tiptap/extension-task-list';
	import TaskItem from '@tiptap/extension-task-item';
	import {
		clipboardHtmlIsRich,
		looksLikeMarkdown,
		markdownToHtml,
		toEditorDoc
	} from '$lib/note-text.js';
	import { persistEditorMedia } from '$lib/pub-media.js';
	import { Video } from '$lib/tiptap-video.js';
	import { t } from '$lib/i18n.svelte.js';
	import EditorGlyph from './icons/EditorGlyph.svelte';
	import Camera from './icons/Camera.svelte';

	/** @typedef {{ id: string, label: string, kind: 'style' | 'inline' | 'list' | 'media' | 'sep', preview?: string, mark?: string, glyph?: string, run?: (ed: Editor) => void }} SlashItem */

	/**
	 * @type {{
	 *   value?: string,
	 *   placeholder?: string,
	 *   editable?: boolean,
	 *   onChange?: (html: string) => void,
	 *   onReady?: (ed: Editor | null) => void
	 * }}
	 */
	let {
		value = '',
		placeholder = 'Type / for commands',
		editable = true,
		onChange = undefined,
		onReady = undefined
	} = $props();

	/** @type {HTMLDivElement | undefined} */
	let host = $state();
	/** @type {HTMLDivElement | undefined} */
	let wrapEl = $state();
	/** @type {HTMLInputElement | undefined} */
	let mediaInput = $state();
	/** @type {HTMLInputElement | undefined} */
	let attachInput = $state();
	/** @type {Editor | null} */
	let editor = null;
	let applyingExternal = false;

	/** @type {{ open: boolean, top: number, left: number, query: string, from: number, active: number } | null} */
	let slash = $state(null);

	/** Floating + after the placeholder on the empty focused line. */
	/** @type {{ top: number, left: number, size: number } | null} */
	let plusPos = $state(null);

	/** @type {HTMLDivElement | undefined} */
	let slashScrollEl = $state();
	let slashFadeTop = $state(false);
	let slashFadeBottom = $state(false);

	/** Portal slash menu to body so sheet overflow can’t clip it. */
	/** @param {HTMLElement} node */
	function portalToBody(node) {
		document.body.appendChild(node);
		return {
			destroy() {
				node.remove();
			}
		};
	}

	function updateSlashFade() {
		const el = slashScrollEl;
		if (!el) {
			slashFadeTop = false;
			slashFadeBottom = false;
			return;
		}
		const overflow = el.scrollHeight > el.clientHeight + 1;
		if (!overflow) {
			slashFadeTop = false;
			slashFadeBottom = false;
			return;
		}
		slashFadeTop = el.scrollTop > 2;
		slashFadeBottom = el.scrollTop + el.clientHeight < el.scrollHeight - 2;
	}

	/** Width of the placeholder copy in prose metrics (for parking + after it). */
	function measurePlaceholderWidth() {
		const label = String(placeholder || '').trim();
		if (!label || typeof document === 'undefined') return 0;
		const probe = document.createElement('span');
		probe.textContent = label;
		probe.setAttribute('aria-hidden', 'true');
		probe.style.cssText = [
			'position:absolute',
			'visibility:hidden',
			'pointer-events:none',
			'white-space:nowrap',
			'font-family:Inter,var(--font),system-ui,sans-serif',
			'font-size:0.9375rem',
			'font-weight:400',
			'letter-spacing:normal'
		].join(';');
		(wrapEl || document.body).appendChild(probe);
		const w = probe.getBoundingClientRect().width;
		probe.remove();
		return w;
	}

	/**
	 * Prefer Markdown when plain text looks like MD.
	 * @param {DataTransfer | null} data
	 */
	function markdownFromClipboard(data) {
		if (!data) return null;
		const text = data.getData('text/plain');
		if (!text || !looksLikeMarkdown(text)) return null;
		const html = data.getData('text/html') || '';
		if (html && clipboardHtmlIsRich(html)) return null;
		return markdownToHtml(text);
	}

	/**
	 * @param {Editor} ed
	 * @param {string} html
	 */
	function insertMarkdownHtml(ed, html) {
		ed.chain()
			.focus()
			.insertContent(html, {
				parseOptions: { preserveWhitespace: false }
			})
			.run();
	}

	function closeSlash() {
		slash = null;
	}

	/** @param {Editor} ed */
	function syncPlus(ed) {
		if (!editable || !ed.isFocused) {
			plusPos = null;
			return;
		}
		const { empty } = ed.state.selection;
		const fromPos = ed.state.selection.$from;
		if (!empty) {
			plusPos = null;
			return;
		}
		const parent = fromPos.parent;
		/* Match TipTap placeholder: only empty paragraphs — not empty headings/quotes. */
		if (
			!parent.isTextblock ||
			parent.type.name !== 'paragraph' ||
			parent.content.size > 0
		) {
			plusPos = null;
			return;
		}
		/* Don’t stack + over an open slash menu. */
		const textBefore = ed.state.doc.textBetween(Math.max(0, fromPos.pos - 64), fromPos.pos, '\n', '\0');
		if (/(?:^|\n)\/([^\n]*)$/.test(textBefore)) {
			plusPos = null;
			return;
		}
		try {
			const coords = ed.view.coordsAtPos(fromPos.pos);
			const hostRect = wrapEl?.getBoundingClientRect();
			if (!hostRect) {
				plusPos = null;
				return;
			}
			const lineH = Math.max(16, coords.bottom - coords.top);
			const lineMid = coords.top - hostRect.top + lineH / 2;
			const caretLeft = coords.left - hostRect.left;
			const gap = 8;
			const after = caretLeft + measurePlaceholderWidth() + gap;
			plusPos = {
				top: lineMid,
				left: Math.max(0, after),
				size: lineH
			};
		} catch {
			plusPos = null;
		}
	}

	/** @param {Editor} ed */
	function syncSlash(ed) {
		const { from, empty } = ed.state.selection;
		if (!empty) {
			closeSlash();
			syncPlus(ed);
			return;
		}
		const textBefore = ed.state.doc.textBetween(Math.max(0, from - 64), from, '\n', '\0');
		const m = textBefore.match(/(?:^|\n)\/([^\n]*)$/);
		if (!m) {
			closeSlash();
			syncPlus(ed);
			return;
		}
		plusPos = null;
		const query = m[1] ?? '';
		const start = from - query.length - 1;
		const coords = ed.view.coordsAtPos(start);
		const prevActive = slash?.active ?? 0;
		const menuW = 280;
		const pad = 8;
		const vw = typeof window !== 'undefined' ? window.innerWidth : 800;
		const vh = typeof window !== 'undefined' ? window.innerHeight : 600;
		const left = Math.max(pad, Math.min(coords.left, vw - menuW - pad));
		/* Prefer below caret; flip above if near the bottom of the viewport. */
		const below = coords.bottom + 8;
		const top = below + 320 > vh ? Math.max(pad, coords.top - 8 - 320) : below;
		slash = {
			open: true,
			query,
			from: start,
			top,
			left,
			active: prevActive
		};
		queueMicrotask(() => updateSlashFade());
	}

	const slashItems = $derived.by(() => {
		/** @type {SlashItem[]} */
		const items = [
			{
				id: 'h1',
				label: t('fmt.heading1'),
				kind: 'style',
				preview: 'h1',
				run: (ed) => ed.chain().focus().toggleHeading({ level: 1 }).run()
			},
			{
				id: 'h2',
				label: t('fmt.heading2'),
				kind: 'style',
				preview: 'h2',
				run: (ed) => ed.chain().focus().toggleHeading({ level: 2 }).run()
			},
			{
				id: 'h3',
				label: t('fmt.heading3'),
				kind: 'style',
				preview: 'h3',
				run: (ed) => ed.chain().focus().toggleHeading({ level: 3 }).run()
			},
			{
				id: 'p',
				label: t('fmt.paragraph'),
				kind: 'style',
				preview: 'p',
				run: (ed) => ed.chain().focus().setParagraph().run()
			},
			{
				id: 'quote',
				label: t('fmt.quote'),
				kind: 'style',
				preview: 'quote',
				run: (ed) => ed.chain().focus().toggleBlockquote().run()
			},
			{ id: 'sep-1', label: '', kind: 'sep' },
			{
				id: 'bold',
				label: t('fmt.bold'),
				kind: 'inline',
				mark: 'B',
				run: (ed) => ed.chain().focus().toggleBold().run()
			},
			{
				id: 'italic',
				label: t('fmt.italic'),
				kind: 'inline',
				mark: 'I',
				run: (ed) => ed.chain().focus().toggleItalic().run()
			},
			{ id: 'sep-2', label: '', kind: 'sep' },
			{
				id: 'bullet',
				label: t('fmt.bulletList'),
				kind: 'list',
				glyph: 'list',
				run: (ed) => ed.chain().focus().toggleBulletList().run()
			},
			{
				id: 'ordered',
				label: t('fmt.numberedList'),
				kind: 'list',
				glyph: 'numbered',
				run: (ed) => ed.chain().focus().toggleOrderedList().run()
			},
			{
				id: 'task',
				label: t('fmt.taskList'),
				kind: 'list',
				glyph: 'checklist',
				run: (ed) => ed.chain().focus().toggleTaskList().run()
			},
			{
				id: 'code',
				label: t('fmt.codeBlock'),
				kind: 'list',
				glyph: 'code',
				run: (ed) => ed.chain().focus().toggleCodeBlock().run()
			},
			{ id: 'sep-3', label: '', kind: 'sep' },
			{
				id: 'media',
				label: t('fmt.insertMedia'),
				kind: 'media',
				run: () => mediaInput?.click()
			},
			{
				id: 'attach',
				label: t('fmt.attach'),
				kind: 'list',
				glyph: 'attach',
				run: () => attachInput?.click()
			}
		];
		return items;
	});

	const filteredSlash = $derived.by(() => {
		const q = (slash?.query || '').trim().toLowerCase();
		if (!q) return slashItems;
		return slashItems.filter((i) => {
			if (i.kind === 'sep') return false;
			return i.label.toLowerCase().includes(q) || i.id.includes(q);
		});
	});

	/** Actionable rows only (keyboard highlight skips separators). */
	const slashActions = $derived(filteredSlash.filter((i) => i.kind !== 'sep' && i.run));

	/** @param {SlashItem} item */
	function runSlash(item) {
		if (!editor || !item.run) return;
		const from = slash?.from ?? editor.state.selection.from;
		const to = editor.state.selection.from;
		editor.chain().focus().deleteRange({ from, to }).run();
		closeSlash();
		item.run(editor);
		void tick().then(() => editor && syncPlus(editor));
	}

	function openMediaPicker() {
		mediaInput?.click();
	}

	/** @param {Event} e */
	function onMediaFile(e) {
		const input = /** @type {HTMLInputElement} */ (e.currentTarget);
		const file = input.files?.[0];
		if (!file || !editor) return;
		input.value = '';
		void (async () => {
			try {
				const { src, video } = await persistEditorMedia(file);
				if (!src || !editor || editor.isDestroyed) return;
				if (video) editor.chain().focus().insertContent({ type: 'video', attrs: { src } }).run();
				else editor.chain().focus().setImage({ src }).run();
			} catch (err) {
				console.warn('[NoteEditor] media insert failed', err);
			}
		})();
	}

	onMount(() => {
		if (!host) return;
		editor = new Editor({
			element: host,
			editable,
			extensions: [
				StarterKit.configure({
					heading: { levels: [1, 2, 3] }
				}),
				TaskList,
				TaskItem.configure({
					nested: true
				}),
				Link.configure({
					openOnClick: true,
					autolink: true,
					linkOnPaste: true,
					HTMLAttributes: {
						rel: 'noopener noreferrer',
						target: '_blank'
					}
				}),
				Image.configure({
					allowBase64: true,
					HTMLAttributes: { class: 'editor-img' }
				}),
				Video,
				Placeholder.configure({
					placeholder,
					showOnlyWhenEditable: true,
					showOnlyCurrent: true
				})
			],
			content: toEditorDoc(value),
			editorProps: {
				attributes: {
					class: 'note-prose'
				},
				handlePaste(_view, event) {
					const mdHtml = markdownFromClipboard(event.clipboardData);
					if (!mdHtml || !editor || editor.isDestroyed) return false;
					event.preventDefault();
					insertMarkdownHtml(editor, mdHtml);
					return true;
				},
				handleDrop(_view, event) {
					const mdHtml = markdownFromClipboard(event.dataTransfer);
					if (!mdHtml || !editor || editor.isDestroyed) return false;
					event.preventDefault();
					insertMarkdownHtml(editor, mdHtml);
					return true;
				},
				handleKeyDown(_view, event) {
					if (!slash?.open) return false;
					const items = slashActions;
					if (event.key === 'Escape') {
						event.preventDefault();
						closeSlash();
						return true;
					}
					if (event.key === 'ArrowDown') {
						event.preventDefault();
						if (!slash) return true;
						slash = {
							...slash,
							active: Math.min((slash.active ?? 0) + 1, Math.max(0, items.length - 1))
						};
						return true;
					}
					if (event.key === 'ArrowUp') {
						event.preventDefault();
						if (!slash) return true;
						slash = { ...slash, active: Math.max((slash.active ?? 0) - 1, 0) };
						return true;
					}
					if (event.key === 'Enter' && items.length) {
						event.preventDefault();
						const idx = Math.min(slash?.active ?? 0, items.length - 1);
						runSlash(items[idx]);
						return true;
					}
					return false;
				}
			},
			onUpdate: ({ editor: ed }) => {
				if (applyingExternal) return;
				onChange?.(ed.getHTML());
				syncSlash(ed);
			},
			onSelectionUpdate: ({ editor: ed }) => {
				syncSlash(ed);
			},
			onFocus: ({ editor: ed }) => {
				syncPlus(ed);
			},
			onBlur: () => {
				/* Delay so + / slash clicks register first. */
				queueMicrotask(() => {
					plusPos = null;
				});
			}
		});
		onReady?.(editor);
	});

	$effect(() => {
		if (!editor || editor.isDestroyed) return;
		editor.setEditable(editable);
	});

	$effect(() => {
		const next = toEditorDoc(value);
		if (!editor || editor.isDestroyed) return;
		if (editor.isFocused) return;
		if (editor.getHTML() === next) return;
		applyingExternal = true;
		editor.commands.setContent(next, { emitUpdate: false });
		applyingExternal = false;
	});

	/* Keep slash active index in range when filter shrinks. */
	$effect(() => {
		const n = slashActions.length;
		if (slash?.open && (slash.active ?? 0) >= n) {
			slash = { ...slash, active: Math.max(0, n - 1) };
		}
	});

	$effect(() => {
		if (!slash?.open) {
			slashFadeTop = false;
			slashFadeBottom = false;
			return;
		}
		void filteredSlash;
		queueMicrotask(() => updateSlashFade());
	});

	onDestroy(() => {
		onReady?.(null);
		editor?.destroy();
		editor = null;
	});
</script>

<div class="note-editor" class:readonly={!editable}>
	<div class="host-wrap" bind:this={wrapEl}>
		{#if plusPos && editable}
			<button
				type="button"
				class="line-plus"
				style:top="{plusPos.top}px"
				style:left="{plusPos.left}px"
				style:width="{plusPos.size}px"
				style:height="{plusPos.size}px"
				aria-label={t('notes.insertMedia')}
				tabindex="-1"
				onmousedown={(e) => {
					e.preventDefault();
					openMediaPicker();
				}}
			>
				<svg class="line-plus-ico" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path
						d="M8 3.25v9.5M3.25 8h9.5"
						stroke="currentColor"
						stroke-width="1.5"
						stroke-linecap="round"
					/>
				</svg>
			</button>
		{/if}
		<div class="host" bind:this={host}></div>
	</div>
	{#if slash?.open && slashActions.length}
		<div
			class="slash-menu alpha-popover"
			style:top="{slash.top}px"
			style:left="{slash.left}px"
			role="listbox"
			aria-label={t('notes.typeCommands')}
			use:portalToBody
			onmousedown={(e) => e.preventDefault()}
		>
			<div
				class="slash-list style-menu"
				class:fade-top={slashFadeTop}
				class:fade-bottom={slashFadeBottom}
				role="presentation"
				bind:this={slashScrollEl}
				onscroll={updateSlashFade}
			>
				{#each filteredSlash as item (item.id)}
					{#if item.kind === 'sep'}
						<div class="style-sep" role="separator"></div>
					{:else}
						{@const actionIdx = slashActions.findIndex((x) => x.id === item.id)}
						<button
							type="button"
							class="slash-row"
							class:style-opt={item.kind === 'style'}
							class:inline-opt={item.kind === 'inline' || item.kind === 'list' || item.kind === 'media'}
							class:on={actionIdx === (slash?.active ?? 0)}
							role="option"
							aria-selected={actionIdx === (slash?.active ?? 0)}
							onclick={() => runSlash(item)}
						>
							{#if item.kind === 'style'}
								<span class="style-preview {item.preview}">{item.label}</span>
							{:else if item.kind === 'inline'}
								<span class="inline-mark" class:italic={item.id === 'italic'} class:bold={item.id === 'bold'}
									>{item.mark}</span
								>
								<span>{item.label}</span>
							{:else if item.kind === 'media'}
								<span class="list-ico" aria-hidden="true"><Camera size={16} /></span>
								<span>{item.label}</span>
							{:else}
								<span class="list-ico" aria-hidden="true">
									<EditorGlyph
										name={/** @type {'list' | 'numbered' | 'checklist' | 'code' | 'attach'} */ (
											item.glyph || 'list'
										)}
										size={16}
									/>
								</span>
								<span>{item.label}</span>
							{/if}
						</button>
					{/if}
				{/each}
			</div>
		</div>
	{/if}
	<input
		bind:this={mediaInput}
		type="file"
		accept="image/*,video/mp4,video/webm,video/quicktime"
		hidden
		onchange={onMediaFile}
	/>
	<input bind:this={attachInput} type="file" accept="*/*" hidden onchange={onMediaFile} />
</div>

<style>
	.note-editor {
		width: 100%;
		min-height: 8rem;
	}

	.note-editor.readonly {
		min-height: 0;
	}

	.host-wrap {
		position: relative;
		width: 100%;
		min-height: inherit;
	}

	.host {
		width: 100%;
		min-height: inherit;
	}

	.line-plus {
		position: absolute;
		z-index: 5;
		margin: 0;
		padding: 0;
		border: 0;
		border-radius: 9999px;
		display: grid;
		place-items: center;
		transform: translateY(-50%);
		background: var(--fg-8);
		color: var(--fg-66);
		line-height: 0;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		box-sizing: border-box;
	}

	.line-plus-ico {
		display: block;
		width: 62%;
		height: 62%;
		/* Optical center — same chrome plus as list Create */
	}

	.line-plus:hover {
		transform: translateY(-50%) scale(1.06);
		color: var(--fg);
	}

	.slash-menu {
		position: fixed;
		z-index: 120;
		width: min(280px, calc(100vw - 16px));
		padding: 4px;
		box-sizing: border-box;
		pointer-events: auto;
	}

	.style-menu {
		display: flex;
		flex-direction: column;
		gap: 2px;
		max-height: min(420px, 55vh);
		overflow: auto;
		overscroll-behavior: contain;
		-webkit-overflow-scrolling: touch;
		/* Default: no edge fade until scroll overflow needs it */
		-webkit-mask-image: linear-gradient(#000, #000);
		mask-image: linear-gradient(#000, #000);
	}

	.style-menu.fade-top {
		-webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 100%);
		mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 100%);
	}

	.style-menu.fade-bottom {
		-webkit-mask-image: linear-gradient(to bottom, #000 0, #000 calc(100% - 14px), transparent 100%);
		mask-image: linear-gradient(to bottom, #000 0, #000 calc(100% - 14px), transparent 100%);
	}

	.style-menu.fade-top.fade-bottom {
		-webkit-mask-image: linear-gradient(
			to bottom,
			transparent 0,
			#000 14px,
			#000 calc(100% - 14px),
			transparent 100%
		);
		mask-image: linear-gradient(
			to bottom,
			transparent 0,
			#000 14px,
			#000 calc(100% - 14px),
			transparent 100%
		);
	}

	.slash-row {
		display: flex;
		align-items: center;
		width: 100%;
		margin: 0;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: var(--fg-66);
		font: inherit;
		text-align: left;
		cursor: pointer;
		box-sizing: border-box;
	}

	.slash-row.style-opt {
		justify-content: flex-start;
		min-height: 40px;
		padding: 8px 12px;
	}

	.slash-row.inline-opt {
		gap: 10px;
		min-height: 2.5rem;
		padding: 0.5rem 0.75rem;
	}

	.slash-row.on,
	.slash-row:hover {
		background: var(--fg-4);
		color: var(--fg);
	}

	.style-preview {
		display: block;
		width: 100%;
		font-family: 'Inter', var(--font), system-ui, sans-serif;
		letter-spacing: -0.02em;
		line-height: 1.2;
		color: var(--fg);
		text-align: left;
	}

	.style-preview.h1 {
		font-size: 1.45rem;
		font-weight: 700;
	}

	.style-preview.h2 {
		font-size: 1.2rem;
		font-weight: 700;
	}

	.style-preview.h3 {
		font-size: 1.05rem;
		font-weight: 700;
	}

	.style-preview.p {
		font-size: 0.875rem;
		font-weight: 500;
	}

	.style-preview.quote {
		font-size: 0.875rem;
		font-weight: 500;
		font-style: italic;
		color: var(--fg-66);
		border-left: 2px solid var(--fg-16, var(--fg-8));
		padding-left: 10px;
	}

	.style-sep {
		height: 1px;
		margin: 4px 8px;
		background: var(--fg-8);
	}

	.inline-mark {
		width: 18px;
		text-align: center;
		font-family: 'Inter', var(--font), system-ui, sans-serif;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--fg);
		flex-shrink: 0;
	}

	.inline-mark.italic {
		font-style: italic;
		font-weight: 600;
	}

	.list-ico {
		display: grid;
		place-items: center;
		width: 18px;
		flex-shrink: 0;
		color: var(--fg-66);
		line-height: 0;
	}

	.slash-row.on .list-ico,
	.slash-row:hover .list-ico {
		color: var(--fg);
	}

	.note-editor :global(.tiptap),
	.note-editor :global(.ProseMirror) {
		outline: none;
		min-height: 8rem;
		padding: 0;
		font-family: 'Inter', var(--font), system-ui, sans-serif;
		font-size: 0.9375rem;
		line-height: 1.55;
		color: var(--fg-83);
		caret-color: var(--fg);
		overflow-wrap: anywhere;
		word-break: break-word;
		white-space: pre-wrap;
	}

	.note-editor.readonly :global(.tiptap),
	.note-editor.readonly :global(.ProseMirror) {
		min-height: 0;
		padding: 0;
	}

	.note-editor :global(.ProseMirror p.is-empty::before),
	.note-editor :global(.ProseMirror p.is-editor-empty:first-child::before) {
		content: attr(data-placeholder);
		float: left;
		height: 0;
		pointer-events: none;
		color: var(--fg-33);
	}

	.note-editor :global(.note-prose p) {
		margin: 0 0 0.65em;
	}

	.note-editor :global(.note-prose p:last-child) {
		margin-bottom: 0;
	}

	.note-editor :global(.note-prose h1),
	.note-editor :global(.note-prose h2),
	.note-editor :global(.note-prose h3) {
		margin: 0.85em 0 0.7em;
		font-family: 'Inter', var(--font), system-ui, sans-serif;
		font-weight: 700;
		letter-spacing: -0.02em;
		line-height: 1.25;
		color: var(--fg);
	}

	.note-editor :global(.note-prose > h1:first-child),
	.note-editor :global(.note-prose > h2:first-child),
	.note-editor :global(.note-prose > h3:first-child),
	.note-editor :global(.note-prose > p:first-child) {
		margin-top: 0;
	}

	.note-editor :global(.note-prose h1) {
		font-size: 1.45rem;
	}

	.note-editor :global(.note-prose h2) {
		font-size: 1.2rem;
	}

	.note-editor :global(.note-prose h3) {
		font-size: 1.05rem;
	}

	.note-editor :global(.note-prose ul),
	.note-editor :global(.note-prose ol) {
		margin: 0 0 0.65em;
		padding-left: 1.25rem;
	}

	.note-editor :global(.note-prose ul[data-type='taskList']) {
		list-style: none;
		padding-left: 0;
	}

	.note-editor :global(.note-prose ul[data-type='taskList'] li) {
		display: flex;
		align-items: flex-start;
		gap: 8px;
	}

	.note-editor :global(.note-prose ul[data-type='taskList'] li > label) {
		display: inline-flex;
		margin-top: 0.2em;
		flex-shrink: 0;
	}

	.note-editor :global(.note-prose ul[data-type='taskList'] li > div) {
		flex: 1;
		min-width: 0;
	}

	.note-editor :global(.note-prose code) {
		font-family: 'Inter', var(--font), system-ui, sans-serif;
		font-size: 0.92em;
		padding: 0.1em 0.35em;
		border-radius: 4px;
		background: var(--fg-8);
	}

	.note-editor :global(.note-prose pre) {
		margin: 0 0 0.65em;
		padding: 0.65rem 0.75rem;
		border-radius: 8px;
		background: var(--fg-8);
		overflow-x: auto;
	}

	.note-editor :global(.note-prose pre code) {
		padding: 0;
		background: transparent;
	}

	.note-editor :global(.note-prose blockquote) {
		margin: 0 0 0.65em;
		padding-left: 0.85rem;
		border-left: 2px solid var(--fg-16, var(--fg-8));
		color: var(--fg-66);
	}

	.note-editor :global(.note-prose a) {
		color: var(--link);
		text-decoration: underline;
		text-underline-offset: 2px;
		text-decoration-thickness: 1px;
		cursor: pointer;
	}

	.note-editor :global(.note-prose a:hover) {
		color: var(--link-hover);
	}

	.note-editor :global(.note-prose .editor-img),
	.note-editor :global(.note-prose .editor-video),
	.note-editor :global(.note-prose video) {
		display: block;
		max-width: 100%;
		border-radius: 12px;
		margin: 0.5em 0;
	}

	.note-editor :global(.note-prose .editor-video),
	.note-editor :global(.note-prose video) {
		background: #0a0a0a;
		max-height: min(50vh, 480px);
	}
</style>
