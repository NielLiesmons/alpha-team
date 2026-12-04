/**
 * Chat list feed keep-alive - AppShell owns one warm ChatChannelPanel so mobile
 * section switches do not destroy / remount the full feed DOM.
 */
export const chatKeepAlive = $state({
	/** AppShell has claimed the general feed panel. */
	owned: false,
	/** Panel is mounted (may be visually hidden). */
	mounted: false
});

export function claimChatKeepAlive() {
	chatKeepAlive.owned = true;
}

export function markChatKeepAliveMounted(mounted = true) {
	chatKeepAlive.mounted = Boolean(mounted);
}
