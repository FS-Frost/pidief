<script lang="ts">
	// Switches the UI between Spanish and English (the tool page then rewrites its URL to the new slug).
	import { i18n, setLangPref, t } from '../i18n/index.svelte.ts';
</script>

<button class="tb gap-1 px-2 text-xs font-semibold" title={t().lang.switchTo} aria-label={t().lang.switchTo} onclick={() => setLangPref(i18n.locale === 'es' ? 'en' : 'es')}>
	{t().lang.short}
</button>
