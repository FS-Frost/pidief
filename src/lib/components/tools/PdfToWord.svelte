<script lang="ts">
	import { onDestroy } from 'svelte';
	import { t } from '../../i18n/index.svelte.ts';
	import { blocksToDocx, toBlocks } from '../../pdf/to-word.ts';
	import { stem } from '../../browser/files.ts';
	import { extractAll } from '../../browser/extract.ts';
	import { closeFiles, openPdfFile, Runner, type PdfFile } from '../../tools/run.svelte.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import FileHeader from '../FileHeader.svelte';
	import Icon from '../Icon.svelte';

	const runner = new Runner();
	let file = $state<PdfFile | null>(null);

	async function pick(files: File[]) {
		// pdf.js only: restriction-only encrypted files convert fine.
		file = await openPdfFile(files[0], false);
	}

	function convert() {
		const f = file!;
		const d = t();
		void runner.run(async (progress) => {
			const pages = await extractAll(f.doc, (i, n) => progress(d.toWord.progress(i, n)));
			if (!pages.some((p) => p.items.some((it) => it.str.trim()))) runner.warn = d.toWord.noText;
			const bytes = await blocksToDocx(toBlocks(pages), stem(f.name));
			return { name: `${stem(f.name)}.docx`, bytes };
		}, f.name);
	}

	function restart() {
		runner.reset();
		if (file) closeFiles([file]);
		file = null;
	}
	onDestroy(() => file && closeFiles([file]));
</script>

<ToolShell id="pdfToWord" {runner} hasFiles={!!file} onrestart={restart}>
	{#if !file}
		<FileDrop onfiles={pick} />
	{:else}
		<FileHeader {file} onremove={restart} />
		<p class="card flex gap-2 p-4 text-sm text-muted"><Icon name="info" class="mt-0.5 text-info" />{t().toWord.note}</p>
		<div class="mt-6 flex justify-center">
			<button class="btn btn-primary btn-lg" onclick={convert}><Icon name="word" />{t().tools.pdfToWord.action}</button>
		</div>
	{/if}
</ToolShell>
