<script lang="ts">
	let { size = 28 }: { size?: number } = $props();
</script>

<!-- Same drawing as static/icons/icon.svg -->
<svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
	<rect width="64" height="64" rx="14" fill="#d6334a" />
	<path d="M17 10h20l11 11v32a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z" fill="#fff" />
	<path d="M37 10v11h11" fill="#f7b7c1" />
	<path d="M21 32h14M21 39h20M21 46h12" stroke="#d6334a" stroke-width="3" stroke-linecap="round" />
</svg>
