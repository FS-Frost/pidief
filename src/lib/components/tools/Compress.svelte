<script lang="ts">
	import { onDestroy } from 'svelte';
	import { formatBytes, t } from '../../i18n/index.svelte.ts';
	import { compressPdf } from '../../pdf/compress.ts';
	import { outName } from '../../browser/files.ts';
	import { canvasEncoder, rasterizePdf } from '../../browser/codec.ts';
	import { closeFiles, openPdfFile, Runner, type PdfFile } from '../../tools/run.svelte.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import FileHeader from '../FileHeader.svelte';
	import Icon from '../Icon.svelte';

	type Level = 'low' | 'medium' | 'high';
	const LEVELS: Level[] = ['low', 'medium', 'high'];

	const runner = new Runner();
	let file = $state<PdfFile | null>(null);
	let level = $state<Level>('medium');

	async function pick(files: File[]) {
		file = await openPdfFile(files[0], true);
	}

	const pct = (before: number, after: number) => Math.max(0, Math.round((1 - after / before) * 100));

	function compress() {
		const f = file!;
		const d = t();
		void runner.run(async (progress) => {
			let bytes: Uint8Array;
			if (level === 'high') {
				const raster = await rasterizePdf(f.bytes, (i, n) => progress(d.compress.pageProgress(i, n)));
				bytes = raster.length < f.bytes.length ? raster : f.bytes;
			} else {
				const r = await compressPdf(f.bytes, level, canvasEncoder, (i, n) => n && progress(d.compress.progress(Math.min(i + 1, n), n)));
				bytes = r.bytes;
			}
			if (bytes === f.bytes) runner.warn = `${d.compress.unchanged} ${level === 'high' ? '' : d.compress.unchangedHint}`.trim();
			else runner.note = d.compress.result(formatBytes(f.bytes.length), formatBytes(bytes.length), pct(f.bytes.length, bytes.length));
			return { name: outName(f.name, d.files.compressed, 'pdf'), bytes };
		}, f.name);
	}

	function restart() {
		runner.reset();
		if (file) closeFiles([file]);
		file = null;
	}
	onDestroy(() => file && closeFiles([file]));

	const help = (l: Level) => (l === 'low' ? t().compress.lowHelp : l === 'medium' ? t().compress.mediumHelp : t().compress.highHelp);
	const name = (l: Level) => (l === 'low' ? t().compress.low : l === 'medium' ? t().compress.medium : t().compress.high);
</script>

<ToolShell id="compress" {runner} hasFiles={!!file} onrestart={restart}>
	{#if !file}
		<FileDrop onfiles={pick} />
	{:else}
		<FileHeader {file} onremove={restart} />
		<fieldset class="grid gap-3 sm:grid-cols-3">
			<legend class="label">{t().compress.level}</legend>
			{#each LEVELS as l (l)}
				<label class="card flex cursor-pointer gap-3 p-4 transition {level === l ? 'border-accent ring-2 ring-accent' : 'hover:border-accent/50'}">
					<input type="radio" name="level" value={l} bind:group={level} class="mt-0.5" />
					<span>
						<span class="block font-medium">{name(l)}</span>
						<span class="mt-0.5 block text-sm text-muted">{help(l)}</span>
					</span>
				</label>
			{/each}
		</fieldset>
		<div class="mt-6 flex justify-center">
			<button class="btn btn-primary btn-lg" onclick={compress}><Icon name="compress" />{t().tools.compress.action}</button>
		</div>
	{/if}
</ToolShell>
