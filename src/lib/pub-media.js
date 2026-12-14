/**
 * Publication media helpers — upload for durable URLs, rewrite relative site paths.
 */
import { compressImageFile, isCompressibleImage } from '$lib/compress-image.js';
import { uploadMediaDataUrl } from '$lib/mail-api.js';
import { activeWebsite } from '$lib/sections.js';
import { isVideoSrc } from '$lib/tiptap-video.js';

/**
 * Read a File as a data URL.
 * @param {Blob} file
 * @returns {Promise<string>}
 */
function readAsDataUrl(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result || ''));
		reader.onerror = () => reject(reader.error || new Error('read failed'));
		reader.readAsDataURL(file);
	});
}

/**
 * Compress (images) → data URL → API media → public https URL.
 * Falls back to the data URL if upload fails so the editor still shows media.
 * @param {File} file
 * @returns {Promise<{ src: string, video: boolean }>}
 */
export async function persistEditorMedia(file) {
	const video = String(file.type || '').startsWith('video/') || isVideoSrc(file.name);
	let blob = file;
	if (!video && isCompressibleImage(file)) {
		try {
			blob = await compressImageFile(file, { maxEdge: 2000, quality: 0.85 });
		} catch {
			blob = file;
		}
	}
	const dataUrl = await readAsDataUrl(blob);
	try {
		const uploaded = await uploadMediaDataUrl(dataUrl);
		const src = String(uploaded?.url || '').trim();
		if (src) return { src, video };
	} catch (e) {
		console.warn('[pub-media] upload failed — keeping data URL for now', e);
	}
	return { src: dataUrl, video };
}

/**
 * Make `/media/...` paths absolute against the public site so TipTap can load them on team.*.
 * @param {string} mdOrHtml
 */
export function absolutizeSiteMedia(mdOrHtml) {
	const raw = String(mdOrHtml || '');
	if (!raw) return raw;
	const origin = String(activeWebsite()?.siteUrl || '').replace(/\/$/, '');
	if (!origin) return raw;
	return raw.replace(
		/(!\[[^\]]*]\()(\/media\/[^)\s]+)(\))/g,
		(_, a, path, c) => `${a}${origin}${path}${c}`
	).replace(
		/(src=["'])(\/media\/[^"']+)(["'])/gi,
		(_, a, path, c) => `${a}${origin}${path}${c}`
	);
}
