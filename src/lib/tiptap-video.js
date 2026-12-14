import { Node, mergeAttributes } from '@tiptap/core';

/**
 * Block video for publication editors (WYSIWYG).
 * Persists as markdown `![](url.mp4)` via htmlToMarkdown.
 */
export const Video = Node.create({
	name: 'video',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			src: { default: null },
			poster: { default: null },
			controls: { default: true }
		};
	},

	parseHTML() {
		return [{ tag: 'video[src]' }];
	},

	renderHTML({ HTMLAttributes }) {
		return [
			'video',
			mergeAttributes(HTMLAttributes, {
				class: 'editor-video',
				controls: 'true',
				playsinline: 'true',
				preload: 'metadata'
			})
		];
	},

	addCommands() {
		return {
			setVideo:
				(attrs) =>
				({ commands }) =>
					commands.insertContent({
						type: this.name,
						attrs
					})
		};
	}
});

/** @param {string} src */
export function isVideoSrc(src) {
	const s = String(src || '');
	return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(s) || s.startsWith('data:video/');
}
