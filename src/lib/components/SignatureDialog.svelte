<script lang="ts">
	// Signature as a picture (not a certificate signature): drawn with mouse/finger/pen, typed in a script font, or
	// uploaded. Returns a PNG trimmed to the ink (transparent background for drawn and typed ones). From mai-docs.
	import { onMount } from 'svelte';
	import { t } from '../i18n/index.svelte.ts';
	import { readBytes } from '../browser/files.ts';
	import Icon from './Icon.svelte';

	let { oninsert, onclose }: { oninsert: (png: Uint8Array, aspect: number, url: string) => void; onclose: () => void } = $props();

	let mode = $state<'draw' | 'type' | 'upload'>('draw');
	let name = $state('');
	let canvas = $state<HTMLCanvasElement>();
	let empty = $state(true);
	let uploaded = $state<{ url: string; bmp: ImageBitmap } | null>(null);
	let fileInput = $state<HTMLInputElement>();
	const W = 520;
	const H = 180;
	const INK = '#1b2a6b';
	const FONT = `'Segoe Script', 'Brush Script MT', 'Lucida Handwriting', cursive`;
	let last: { x: number; y: number } | null = null;

	onMount(() => {
		clear();
		return () => uploaded && URL.revokeObjectURL(uploaded.url);
	});

	function ctx() {
		const c = canvas!.getContext('2d')!;
		c.lineCap = 'round';
		c.lineJoin = 'round';
		c.lineWidth = 2.6;
		c.strokeStyle = INK;
		return c;
	}
	function clear() {
		if (!canvas) return;
		canvas.width = W * 2;
		canvas.height = H * 2;
		canvas.getContext('2d')!.setTransform(2, 0, 0, 2, 0, 0);
		empty = true;
	}
	const pos = (e: PointerEvent) => {
		const r = canvas!.getBoundingClientRect();
		return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
	};
	function down(e: PointerEvent) {
		canvas!.setPointerCapture(e.pointerId);
		last = pos(e);
	}
	function move(e: PointerEvent) {
		if (!last) return;
		const p = pos(e);
		const c = ctx();
		c.beginPath();
		c.moveTo(last.x, last.y);
		c.lineTo(p.x, p.y);
		c.stroke();
		last = p;
		empty = false;
	}

	/** Canvas trimmed to its non-transparent pixels. */
	function trimmed(src: HTMLCanvasElement): HTMLCanvasElement {
		const c = src.getContext('2d')!;
		const { data, width, height } = c.getImageData(0, 0, src.width, src.height);
		let x1 = width,
			y1 = height,
			x2 = 0,
			y2 = 0;
		for (let y = 0; y < height; y++)
			for (let x = 0; x < width; x++)
				if (data[(y * width + x) * 4 + 3] > 8) {
					if (x < x1) x1 = x;
					if (x > x2) x2 = x;
					if (y < y1) y1 = y;
					if (y > y2) y2 = y;
				}
		if (x2 < x1) return src;
		const pad = 8;
		const out = document.createElement('canvas');
		out.width = x2 - x1 + pad * 2;
		out.height = y2 - y1 + pad * 2;
		out.getContext('2d')!.drawImage(src, x1 - pad, y1 - pad, out.width, out.height, 0, 0, out.width, out.height);
		return out;
	}

	async function onUpload(file: File | undefined) {
		if (!file) return;
		try {
			const bmp = await createImageBitmap(file);
			if (uploaded) URL.revokeObjectURL(uploaded.url);
			uploaded = { url: URL.createObjectURL(file), bmp };
		} catch {
			uploaded = null;
		}
	}

	async function insert() {
		let src: HTMLCanvasElement;
		if (mode === 'type') {
			src = document.createElement('canvas');
			src.width = W * 2;
			src.height = H * 2;
			const c = src.getContext('2d')!;
			c.font = `italic 96px ${FONT}`;
			c.fillStyle = INK;
			c.textBaseline = 'middle';
			c.fillText(name.trim(), 24, H);
			src = trimmed(src);
		} else if (mode === 'upload' && uploaded) {
			// Large photos are scaled down: a signature does not need more than ~1600 px.
			const s = Math.min(1, 1600 / Math.max(uploaded.bmp.width, uploaded.bmp.height));
			src = document.createElement('canvas');
			src.width = Math.round(uploaded.bmp.width * s);
			src.height = Math.round(uploaded.bmp.height * s);
			src.getContext('2d')!.drawImage(uploaded.bmp, 0, 0, src.width, src.height);
		} else src = trimmed(canvas!);
		const blob = await new Promise<Blob | null>((r) => src.toBlob(r, 'image/png'));
		if (blob) oninsert(await readBytes(blob), src.width / src.height, URL.createObjectURL(blob));
	}

	const canInsert = $derived(mode === 'draw' ? !empty : mode === 'type' ? !!name.trim() : !!uploaded);
	const MODES = $derived([
		['draw', t().sign.draw],
		['type', t().sign.type],
		['upload', t().sign.upload]
	] as const);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onclose()} />

<div class="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
	<div class="w-full max-w-xl rounded-xl border border-line bg-surface p-4 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="sign-title">
		<div class="mb-3 flex items-center gap-2">
			<h2 id="sign-title" class="flex-1 font-semibold">{t().sign.title}</h2>
			<button class="tb" aria-label={t().common.close} onclick={onclose}><Icon name="x" /></button>
		</div>
		<div class="seg mb-3" role="tablist">
			{#each MODES as [m, label] (m)}
				<button role="tab" aria-selected={mode === m} class={mode === m ? "bg-surface text-fg shadow-sm" : ""} onclick={() => (mode = m)}>{label}</button>
			{/each}
		</div>
		<!-- The canvas stays mounted (hidden) so a drawing survives switching tabs. -->
		<div class:hidden={mode !== 'draw'}>
			<p class="mb-2 text-xs text-muted">{t().sign.drawHint}</p>
			<canvas bind:this={canvas} class="w-full touch-none rounded-lg border border-dashed border-line bg-white" style="aspect-ratio:{W}/{H}" onpointerdown={down} onpointermove={move} onpointerup={() => (last = null)} onpointercancel={() => (last = null)}></canvas>
			<button class="btn mt-2 !py-1" onclick={clear}>{t().sign.clear}</button>
		</div>
		{#if mode === 'type'}
			<input class="input w-full" placeholder={t().sign.name} aria-label={t().sign.name} bind:value={name} />
			<p class="mt-3 truncate rounded-lg border border-dashed border-line bg-white px-4 py-3 text-4xl" style="font-family:{FONT};font-style:italic;color:{INK}">{name || ' '}</p>
		{:else if mode === 'upload'}
			<p class="mb-2 text-xs text-muted">{t().sign.uploadHint}</p>
			<div class="grid min-h-32 place-items-center rounded-lg border border-dashed border-line bg-white p-3">
				{#if uploaded}<img src={uploaded.url} alt="" class="max-h-40 object-contain" />{/if}
			</div>
			<button class="btn mt-2" onclick={() => fileInput?.click()}><Icon name="upload" />{t().sign.upload}</button>
			<input bind:this={fileInput} type="file" accept="image/png,image/jpeg,image/webp" class="hidden" onchange={(e) => onUpload(e.currentTarget.files?.[0])} />
		{/if}
		<div class="mt-4 flex justify-end gap-2">
			<button class="btn" onclick={onclose}>{t().common.cancel}</button>
			<button class="btn btn-primary" disabled={!canInsert} onclick={insert}>{t().sign.use}</button>
		</div>
	</div>
</div>
