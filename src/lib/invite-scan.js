/**
 * Live camera QR decode for invite redeem (WelcomeGate).
 * Prefers BarcodeDetector; falls back to jsQR on a canvas sample.
 */

/** @typedef {{ stop: () => void }} InviteScanSession */

/**
 * @param {HTMLVideoElement} video
 * @returns {Promise<string | null>}
 */
async function detectOnce(video) {
	if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
		try {
			// @ts-expect-error BarcodeDetector is not in all TS libs
			const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
			const codes = await detector.detect(video);
			const raw = codes?.[0]?.rawValue;
			if (raw) return String(raw);
		} catch {
			/* fall through to jsQR */
		}
	}

	const w = video.videoWidth;
	const h = video.videoHeight;
	if (!w || !h) return null;

	const canvas = document.createElement('canvas');
	const maxEdge = 640;
	const scale = Math.min(1, maxEdge / Math.max(w, h));
	canvas.width = Math.max(1, Math.round(w * scale));
	canvas.height = Math.max(1, Math.round(h * scale));
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	if (!ctx) return null;
	ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
	const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

	try {
		const { default: jsQR } = await import('jsqr');
		const result = jsQR(imageData.data, imageData.width, imageData.height, {
			inversionAttempts: 'dontInvert'
		});
		return result?.data ? String(result.data) : null;
	} catch {
		return null;
	}
}

/**
 * Start rear camera preview on `video` and poll for QR payloads.
 * @param {HTMLVideoElement} video
 * @param {{ onCode: (raw: string) => void, onError?: (message: string) => void }} handlers
 * @returns {Promise<InviteScanSession>}
 */
export async function startInviteScan(video, handlers) {
	if (!navigator.mediaDevices?.getUserMedia) {
		handlers.onError?.('Camera unavailable');
		return { stop() {} };
	}

	/** @type {MediaStream | null} */
	let stream = null;
	try {
		stream = await navigator.mediaDevices.getUserMedia({
			audio: false,
			video: {
				facingMode: { ideal: 'environment' },
				width: { ideal: 1280 },
				height: { ideal: 720 }
			}
		});
	} catch {
		handlers.onError?.('Camera blocked');
		return { stop() {} };
	}

	video.srcObject = stream;
	video.setAttribute('playsinline', '');
	video.muted = true;
	try {
		await video.play();
	} catch {
		/* autoplay may need a gesture - preview still attaches */
	}

	let stopped = false;
	let busy = false;
	/** @type {ReturnType<typeof setTimeout> | undefined} */
	let timer;

	const tick = async () => {
		if (stopped) return;
		if (!busy && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
			busy = true;
			try {
				const raw = await detectOnce(video);
				if (!stopped && raw) {
					handlers.onCode(raw);
					return;
				}
			} catch {
				/* keep scanning */
			} finally {
				busy = false;
			}
		}
		timer = setTimeout(() => void tick(), 280);
	};

	timer = setTimeout(() => void tick(), 200);

	return {
		stop() {
			stopped = true;
			if (timer) clearTimeout(timer);
			const tracks = stream?.getTracks?.() || [];
			for (const t of tracks) t.stop();
			stream = null;
			if (video.srcObject) video.srcObject = null;
		}
	};
}
