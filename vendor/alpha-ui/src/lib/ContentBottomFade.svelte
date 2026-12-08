<script>
	/**
	 * Bottom content edge fade — dissolves scroll content into the page /
	 * modal edge. CSS lives in `@alpha/ui` `content-edge-fade.css` (via
	 * tokens). Host: `position: relative`; place beside the scroller.
	 * Override `--content-edge-fade` / `--comments-fab-clearance` on a parent.
	 */
	/** @type {{ class?: string }} */
	let { class: className = '' } = $props();
</script>

<div class="alpha-content-bottom-fade {className}" aria-hidden="true"></div>
