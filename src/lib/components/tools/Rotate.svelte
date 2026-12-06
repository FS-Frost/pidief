<script lang="ts">
	import { onDestroy } from 'svelte';
	import { t } from '../../i18n/index.svelte.ts';
	import { rotatePdf } from '../../pdf/organize.ts';
	import { outName } from '../../browser/files.ts';
	import { closeFiles, openPdfFile, Runner, type PdfFile } from '../../tools/run.svelte.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import FileHeader from '../FileHeader.svelte';
	import PageThumb from '../PageThumb.svelte';
	import Icon from '../Icon.svelte';

	const runner = new Runner();
	let file = $state<PdfFile | null>(null);
	/** Extra rotation per page, in degrees (may grow past 360 so the CSS turn animates the short way). */
	let turns = $state<number[]>([]);

	async function pick(files: File[]) {
		const f = await openPdfFile(files[0], true);
		if (!f) return;
		file = f;
		turns = Array(f.pages).fill(0);
	}

	const turnAll = (d: number) => (turns = turns.map((x) => x + d));
	const turnOne = (i: number, d: number) => (turns[i] += d);
	const changed = $derived(turns.some((x) => x % 360 !== 0));

	function apply() {
		const f = file!;
		void runner.run(async () => ({ name: outName(f.name, t().files.rotated, 'pdf'), bytes: await rotatePdf(f.bytes, turns) }), f.name);
	}

	function restart() {
		runner.reset();
		if (file) closeFiles([file]);
		file = null;
	}
	onDestroy(() => file && closeFiles([file]));
</script>

<ToolShell id="rotate" {runner} hasFiles={!!file} onrestart={restart}>
	{#if !file}
		<FileDrop onfiles={pick} />
	{:else}
		<FileHeader {file} onremove={restart} />
		<div class="card flex flex-wrap items-center gap-2 p-3">
			<p class="flex-1 text-sm text-muted">{t().rotate.hint}</p>
			<button class="btn" onclick={() => turnAll(-90)}><Icon name="rotateLeft" />{t().rotate.allLeft}</button>
			<button class="btn" onclick={() => turnAll(90)}><Icon name="rotate" />{t().rotate.allRight}</button>
			<button class="btn btn-ghost" disabled={!changed} onclick={() => (turns = turns.map(() => 0))}>{t().rotate.reset}</button>
		</div>
		<ul class="mt-4 grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
			{#each { length: file.pages } as _, i (i)}
				<li class="card flex flex-col items-center gap-1 p-2">
					<PageThumb doc={file.doc} index={i} size={140} rotation={turns[i]} />
					<div class="flex items-center gap-1">
						<button class="tb" title={t().rotate.left} aria-label="{t().rotate.left} ({i + 1})" onclick={() => turnOne(i, -90)}><Icon name="rotateLeft" /></button>
						<span class="w-8 text-center text-xs text-muted">{i + 1}</span>
						<button class="tb" title={t().rotate.right} aria-label="{t().rotate.right} ({i + 1})" onclick={() => turnOne(i, 90)}><Icon name="rotate" /></button>
					</div>
				</li>
			{/each}
		</ul>
		<div class="mt-6 flex flex-col items-center gap-2">
			<button class="btn btn-primary btn-lg" disabled={!changed} onclick={apply}><Icon name="rotate" />{t().tools.rotate.action}</button>
			{#if !changed}<p class="help">{t().rotate.nothing}</p>{/if}
		</div>
	{/if}
</ToolShell>
