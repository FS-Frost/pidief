<script lang="ts">
	// Drop zone + file picker. `compact` = a smaller "add more" zone under a list.
	import { t } from '../i18n/index.svelte.ts';
	import { isImageName, isPdfName } from '../browser/files.ts';
	import { toast } from '../client/toast.svelte.ts';
	import Icon from './Icon.svelte';

	let { kind = 'pdf', multiple = false, compact = false, onfiles }: { kind?: 'pdf' | 'images'; multiple?: boolean; compact?: boolean; onfiles: (files: File[]) => void } = $props();

	let input = $state<HTMLInputElement>();
	let over = $state(false);
	let depth = 0;

	const accept = $derived(kind === 'pdf' ? 'application/pdf,.pdf' : 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp');

	function take(list: FileList | null | undefined) {
		const all = [...(list ?? [])];
		const ok = all.filter((f) => (kind === 'pdf' ? isPdfName(f) : isImageName(f)));
		for (const f of all) if (!ok.includes(f)) toast.error(kind === 'pdf' ? t().errors.notPdf(f.name) : t().errors.image(f.name));
		if (!ok.length) return;
		if (!multiple && ok.length > 1) toast.info(t().errors.oneFile);
		onfiles(multiple ? ok : ok.slice(0, 1));
	}

	const title = $derived(kind === 'images' ? t().drop.images : multiple ? t().drop.pdfs : t().drop.pdf);
	const button = $derived(compact ? t().drop.addMore : kind === 'images' ? t().drop.chooseImages : multiple ? t().drop.choosePdfs : t().drop.choosePdf);
</script>

<div
	role="region"
	aria-label={title}
	class="rounded-xl border-2 border-dashed text-center transition-colors {over ? 'border-accent bg-accent-soft' : 'border-line bg-surface'} {compact ? 'px-4 py-4' : 'px-6 py-12 sm:py-16'}"
	ondragenter={(e) => {
		e.preventDefault();
		depth++;
		over = true;
	}}
	ondragover={(e) => {
		e.preventDefault();
		if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
	}}
	ondragleave={() => {
		depth = Math.max(0, depth - 1);
		if (!depth) over = false;
	}}
	ondrop={(e) => {
		e.preventDefault();
		depth = 0;
		over = false;
		take(e.dataTransfer?.files);
	}}
>
	{#if compact}
		<button class="btn" onclick={() => input?.click()}><Icon name="plus" />{button}</button>
	{:else}
		<div class="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-accent-soft text-accent"><Icon name={kind === 'images' ? 'image' : 'upload'} size={28} /></div>
		<p class="text-lg font-medium">{over ? t().drop.release : title}</p>
		<p class="my-3 text-sm text-muted">{t().drop.or}</p>
		<button class="btn btn-primary btn-lg" onclick={() => input?.click()}>{button}</button>
		<p class="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted"><Icon name="shield" size={14} class="text-ok" />{t().drop.private}</p>
	{/if}
	<input
		bind:this={input}
		type="file"
		class="hidden"
		{accept}
		{multiple}
		onchange={(e) => {
			take(e.currentTarget.files);
			e.currentTarget.value = '';
		}}
	/>
</div>
