<script lang="ts">
	import { onDestroy } from 'svelte';
	import { t } from '../../i18n/index.svelte.ts';
	import { flatPages, parseRanges } from '../../pdf/ranges.ts';
	import { outName, readBytes, stem } from '../../browser/files.ts';
	import { packOutputs, type OutFile } from '../../browser/download.ts';
	import { canvasBlob, renderPage } from '../../browser/pdfjs.ts';
	import { closeFiles, openPdfFile, Runner, type PdfFile } from '../../tools/run.svelte.ts';
	import { rangeMessage } from '../../tools/messages.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import FileHeader from '../FileHeader.svelte';
	import Icon from '../Icon.svelte';

	const DPIS = [72, 150, 300] as const;

	const runner = new Runner();
	let file = $state<PdfFile | null>(null);
	let format = $state<'png' | 'jpg'>('png');
	let quality = $state(85);
	let dpi = $state<(typeof DPIS)[number]>(150);
	let all = $state(true);
	let range = $state('');

	async function pick(files: File[]) {
		file = await openPdfFile(files[0], false);
		range = file ? `1-${file.pages}` : '';
	}

	const check = $derived(file && !all ? parseRanges(range, file.pages) : null);
	const pages = $derived(file ? (all ? Array.from({ length: file.pages }, (_, i) => i) : check?.ok ? flatPages(check.groups) : []) : []);
	const dpiLabel = (n: number) => `${t().toImages.dpi(n)} (${n === 72 ? t().toImages.screen : n === 150 ? t().toImages.standard : t().toImages.print})`;

	function convert() {
		const f = file!;
		const d = t();
		const list = pages;
		void runner.run(async (progress) => {
			const outs: OutFile[] = [];
			const pad = String(f.pages).length;
			for (let k = 0; k < list.length; k++) {
				progress(d.toImages.progress(k + 1, list.length));
				const page = await f.doc.getPage(list[k] + 1);
				const canvas = await renderPage(page, dpi / 72);
				const blob = await canvasBlob(canvas, format === 'png' ? 'image/png' : 'image/jpeg', quality / 100);
				outs.push({ name: `${stem(f.name)}-${String(list[k] + 1).padStart(pad, '0')}.${format}`, bytes: await readBytes(blob) });
				canvas.width = canvas.height = 0;
				page.cleanup();
			}
			return packOutputs(outs, outName(f.name, d.files.images, 'zip'));
		}, f.name);
	}

	function restart() {
		runner.reset();
		if (file) closeFiles([file]);
		file = null;
	}
	onDestroy(() => file && closeFiles([file]));
</script>

<ToolShell id="pdfToImages" {runner} hasFiles={!!file} onrestart={restart}>
	{#if !file}
		<FileDrop onfiles={pick} />
	{:else}
		<FileHeader {file} onremove={restart} />
		<div class="card grid gap-5 p-4 sm:grid-cols-2">
			<div>
				<span class="label">{t().toImages.format}</span>
				<div class="seg">
					<button aria-pressed={format === 'png'} onclick={() => (format = 'png')}>PNG</button>
					<button aria-pressed={format === 'jpg'} onclick={() => (format = 'jpg')}>JPG</button>
				</div>
				{#if format === 'jpg'}
					<label class="mt-3 block text-sm">
						<span class="label">{t().toImages.quality}: {quality} %</span>
						<input type="range" min="40" max="100" step="5" bind:value={quality} class="w-full max-w-xs" />
					</label>
				{/if}
			</div>
			<div>
				<span class="label">{t().toImages.resolution}</span>
				<div class="seg">
					{#each DPIS as n (n)}<button aria-pressed={dpi === n} onclick={() => (dpi = n)}>{dpiLabel(n)}</button>{/each}
				</div>
			</div>
			<div class="sm:col-span-2">
				<span class="label">{t().common.pageRange}</span>
				<div class="flex flex-wrap items-center gap-4 text-sm">
					<label class="flex items-center gap-2"><input type="radio" name="pages" checked={all} onchange={() => (all = true)} />{t().common.allPages}</label>
					<label class="flex items-center gap-2"><input type="radio" name="pages" checked={!all} onchange={() => (all = false)} /><input class="input w-40" bind:value={range} placeholder={t().common.rangeHint} onfocus={() => (all = false)} aria-invalid={check ? !check.ok : false} /></label>
				</div>
				{#if check && !check.ok}<p class="mt-1 text-sm text-bad">{rangeMessage(t(), check.error)}</p>{/if}
			</div>
		</div>
		<div class="mt-6 flex justify-center">
			<button class="btn btn-primary btn-lg" disabled={!pages.length} onclick={convert}><Icon name="images" />{t().tools.pdfToImages.action}</button>
		</div>
	{/if}
</ToolShell>
