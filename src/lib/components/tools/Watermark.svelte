<script lang="ts">
	// Watermark: text or image, 3×3 position or tiled. The preview is the real output for the first page (the page is
	// extracted once, watermarked on every change after a short pause, and rendered with pdf.js).
	import { onDestroy } from 'svelte';
	import { t } from '../../i18n/index.svelte.ts';
	import { watermarkPdf, type WatermarkOptions } from '../../pdf/stamp.ts';
	import { GRID, MM, type GridPos } from '../../pdf/geometry.ts';
	import { splitPdf } from '../../pdf/organize.ts';
	import { flatPages, parseRanges } from '../../pdf/ranges.ts';
	import { outName, readImage } from '../../browser/files.ts';
	import { canvasBlob, openPdf, renderPage } from '../../browser/pdfjs.ts';
	import { closeFiles, openPdfFile, Runner, type PdfFile } from '../../tools/run.svelte.ts';
	import { rangeMessage } from '../../tools/messages.ts';
	import { toast } from '../../client/toast.svelte.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import FileHeader from '../FileHeader.svelte';
	import Icon from '../Icon.svelte';

	const runner = new Runner();
	let file = $state<PdfFile | null>(null);
	let kind = $state<'text' | 'image'>('text');
	let text = $state(t().watermark.defaultText);
	let size = $state(48);
	let color = $state('#d6334a');
	let bold = $state(true);
	let image = $state<{ bytes: Uint8Array; kind: 'png' | 'jpg'; url: string } | null>(null);
	let scale = $state(40);
	let opacity = $state(30);
	let angle = $state(45);
	let layout = $state<GridPos | 'tile'>('mc');
	let all = $state(true);
	let range = $state('');
	let imgInput = $state<HTMLInputElement>();

	let firstPage: Uint8Array | null = null;
	let preview = $state<string | null>(null);
	let lost = $state<string[]>([]);

	async function pick(files: File[]) {
		const f = await openPdfFile(files[0], true);
		if (!f) return;
		file = f;
		range = `1-${f.pages}`;
		firstPage = (await splitPdf(f.bytes, [[0]]))[0];
		refresh();
	}

	async function pickImage(f: File | undefined) {
		if (!f) return;
		try {
			const img = await readImage(f);
			if (image) URL.revokeObjectURL(image.url);
			image = { bytes: img.bytes, kind: img.kind, url: URL.createObjectURL(f) };
		} catch {
			toast.error(t().errors.image(f.name));
		}
	}

	const check = $derived(file && !all ? parseRanges(range, file.pages) : null);
	const ready = $derived(kind === 'text' ? !!text.trim() : !!image);

	function options(pages?: number[]): WatermarkOptions {
		return {
			content: kind === 'text' ? { kind: 'text', text, size, color, bold } : { kind: 'image', bytes: image!.bytes, imageKind: image!.kind, scale: scale / 100 },
			opacity: opacity / 100,
			angle,
			layout,
			pages,
			margin: 15 * MM
		};
	}

	// ---------- Live preview ----------
	let timer: ReturnType<typeof setTimeout> | undefined;
	let seq = 0;
	function refresh() {
		clearTimeout(timer);
		timer = setTimeout(async () => {
			if (!firstPage || !ready) return;
			const my = ++seq;
			try {
				const out = await watermarkPdf(firstPage, options());
				const doc = await openPdf(out.bytes);
				try {
					const page = await doc.getPage(1);
					const vp = page.getViewport({ scale: 1, rotation: page.rotate });
					const canvas = await renderPage(page, 900 / Math.max(vp.width, vp.height));
					const url = URL.createObjectURL(await canvasBlob(canvas, 'image/png'));
					if (my !== seq) return URL.revokeObjectURL(url);
					if (preview) URL.revokeObjectURL(preview);
					preview = url;
					lost = out.lost;
				} finally {
					await doc.close();
				}
			} catch (e) {
				console.error('[pidief] preview', e);
			}
		}, 250);
	}
	$effect(() => {
		// Every option the preview depends on.
		void [kind, text, size, color, bold, image, scale, opacity, angle, layout];
		refresh();
	});

	function apply() {
		const f = file!;
		const pages = all ? undefined : check?.ok ? flatPages(check.groups) : undefined;
		void runner.run(async () => {
			const out = await watermarkPdf(f.bytes, options(pages));
			if (out.lost.length) runner.warn = t().watermark.lost(out.lost.join(' '));
			return { name: outName(f.name, t().files.watermarked, 'pdf'), bytes: out.bytes };
		}, f.name);
	}

	function restart() {
		runner.reset();
		if (file) closeFiles([file]);
		file = null;
		firstPage = null;
	}
	onDestroy(() => {
		clearTimeout(timer);
		if (file) closeFiles([file]);
		if (preview) URL.revokeObjectURL(preview);
		if (image) URL.revokeObjectURL(image.url);
	});
</script>

<ToolShell id="watermark" {runner} hasFiles={!!file} onrestart={restart}>
	{#if !file}
		<FileDrop onfiles={pick} />
	{:else}
		<FileHeader {file} onremove={restart} />
		<div class="grid gap-4 md:grid-cols-[1fr_minmax(0,22rem)]">
			<div class="card flex flex-col gap-4 p-4">
				<div class="seg" role="group" aria-label={t().watermark.kind}>
					<button aria-pressed={kind === 'text'} onclick={() => (kind = 'text')}><Icon name="textT" size={16} class="mr-1 inline" />{t().watermark.text}</button>
					<button aria-pressed={kind === 'image'} onclick={() => (kind = 'image')}><Icon name="image" size={16} class="mr-1 inline" />{t().watermark.image}</button>
				</div>
				{#if kind === 'text'}
					<label>
						<span class="label">{t().watermark.textValue}</span>
						<input class="input w-full" bind:value={text} aria-invalid={!text.trim()} />
					</label>
					<div class="flex flex-wrap items-end gap-4">
						<label class="min-w-40 flex-1"><span class="label">{t().watermark.size}: {size} pt</span><input type="range" min="8" max="160" bind:value={size} class="w-full" /></label>
						<label><span class="label">{t().watermark.color}</span><input type="color" bind:value={color} class="h-8 w-14 cursor-pointer rounded border border-line bg-surface" /></label>
						<label class="flex items-center gap-2 pb-1.5 text-sm"><input type="checkbox" bind:checked={bold} />{t().watermark.bold}</label>
					</div>
				{:else}
					<div class="flex items-center gap-3">
						{#if image}<img src={image.url} alt="" class="h-14 max-w-32 rounded bg-white object-contain ring-1 ring-line" />{/if}
						<button class="btn" onclick={() => imgInput?.click()}><Icon name="upload" />{t().watermark.chooseImage}</button>
						<input bind:this={imgInput} type="file" accept="image/png,image/jpeg,image/webp" class="hidden" onchange={(e) => pickImage(e.currentTarget.files?.[0])} />
					</div>
					<label><span class="label">{t().watermark.imageSize}: {scale} %</span><input type="range" min="5" max="100" bind:value={scale} class="w-full" /></label>
				{/if}
				<div class="grid gap-4 sm:grid-cols-2">
					<label><span class="label">{t().watermark.opacity}: {opacity} %</span><input type="range" min="5" max="100" bind:value={opacity} class="w-full" /></label>
					<label><span class="label">{t().watermark.angle}: {angle}°</span><input type="range" min="-90" max="90" step="5" bind:value={angle} class="w-full" /></label>
				</div>
				<div>
					<span class="label">{t().watermark.position}</span>
					<div class="flex flex-wrap items-center gap-4">
						<div class="grid w-fit grid-cols-3 gap-1 rounded-lg border border-line p-1" role="radiogroup" aria-label={t().watermark.position}>
							{#each GRID as g (g)}
								<button class="size-8 rounded {layout === g ? 'bg-accent' : 'bg-surface-2 hover:bg-line'}" role="radio" aria-checked={layout === g} aria-label={t().watermark.positions[g]} title={t().watermark.positions[g]} onclick={() => (layout = g)}></button>
							{/each}
						</div>
						<label class="flex items-center gap-2 text-sm"><input type="checkbox" checked={layout === 'tile'} onchange={(e) => (layout = e.currentTarget.checked ? 'tile' : 'mc')} />{t().watermark.tile}</label>
					</div>
				</div>
				<div>
					<span class="label">{t().watermark.pages}</span>
					<div class="flex flex-wrap items-center gap-4 text-sm">
						<label class="flex items-center gap-2"><input type="radio" name="wm-pages" checked={all} onchange={() => (all = true)} />{t().common.allPages}</label>
						<label class="flex items-center gap-2"><input type="radio" name="wm-pages" checked={!all} onchange={() => (all = false)} /><input class="input w-40" bind:value={range} placeholder={t().common.rangeHint} onfocus={() => (all = false)} aria-invalid={check ? !check.ok : false} /></label>
					</div>
					{#if check && !check.ok}<p class="mt-1 text-sm text-bad">{rangeMessage(t(), check.error)}</p>{/if}
				</div>
			</div>
			<div>
				<p class="label">{t().watermark.preview}</p>
				<div class="grid min-h-64 place-items-center rounded-xl bg-surface-2 p-3">
					{#if preview && ready}<img src={preview} alt={t().watermark.preview} class="max-h-[28rem] bg-white shadow-lg" />{:else}<div class="aspect-[3/4] w-48 animate-pulse bg-surface"></div>{/if}
				</div>
				{#if lost.length && kind === 'text'}<p class="mt-2 text-xs text-warn">{t().watermark.lost(lost.join(' '))}</p>{/if}
			</div>
		</div>
		<div class="mt-6 flex flex-col items-center gap-2">
			<button class="btn btn-primary btn-lg" disabled={!ready || (check ? !check.ok : false)} onclick={apply}><Icon name="watermark" />{t().tools.watermark.action}</button>
			{#if !ready}<p class="help">{kind === 'text' ? t().watermark.needText : t().watermark.needImage}</p>{/if}
		</div>
	{/if}
</ToolShell>
