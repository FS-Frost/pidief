<script lang="ts">
	// The single picked file: name, size, pages (when known) and a button to remove it.
	import { formatBytes, t } from '../i18n/index.svelte.ts';
	import Icon from './Icon.svelte';

	let { file, onremove }: { file: { name: string; size: number; pages?: number }; onremove: () => void } = $props();
</script>

<div class="card mb-4 flex items-center gap-3 p-3">
	<span class="grid size-10 place-items-center rounded-lg bg-accent-soft text-accent"><Icon name="pdf" size={22} /></span>
	<div class="min-w-0 flex-1">
		<p class="truncate font-medium">{file.name}</p>
		<p class="text-xs text-muted">{file.pages ? `${t().common.pages(file.pages)} · ` : ''}{formatBytes(file.size)}</p>
	</div>
	<button class="tb text-bad" title={t().common.remove} aria-label={t().common.remove} onclick={onremove}><Icon name="x" /></button>
</div>
