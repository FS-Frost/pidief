<script lang="ts">
	// One page thumbnail, rendered when it scrolls into view, turned by `rotation` extra degrees.
	import { onMount } from 'svelte';
	import { fitRotated, thumb, type Thumb } from '../browser/thumbs.ts';
	import type { PdfDoc } from '../browser/pdfjs.ts';

	let { doc, index, size = 140, rotation = 0 }: { doc: PdfDoc; index: number; size?: number; rotation?: number } = $props();

	let el = $state<HTMLDivElement>();
	let data = $state<Thumb | null>(null);
	let failed = $state(false);

	onMount(() => {
		const io = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				io.disconnect();
				thumb(doc, index, size).then(
					(t) => (data = t),
					() => (failed = true)
				);
			},
			{ rootMargin: '300px' }
		);
		if (el) io.observe(el);
		return () => io.disconnect();
	});

	const box = $derived(data ? fitRotated(data.width, data.height, rotation, size, size) : null);
</script>

<div bind:this={el} class="grid place-items-center overflow-hidden" style="width:{size}px;height:{size}px">
	{#if data && box}
		<img src={data.url} alt="" draggable="false" class="bg-white shadow ring-1 ring-black/10 transition-transform duration-200" style="width:{box.width}px;height:{box.height}px;max-width:none;transform:rotate({rotation}deg)" />
	{:else}
		<div class="rounded bg-surface-2 {failed ? '' : 'animate-pulse'}" style="width:{size * 0.72}px;height:{size}px"></div>
	{/if}
</div>
