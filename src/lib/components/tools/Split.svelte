<script lang="ts">
	import { onDestroy } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { t } from '../../i18n/index.svelte.ts';
	import { splitPdf } from '../../pdf/organize.ts';
	import { formatPages, parseRanges } from '../../pdf/ranges.ts';
	import { outName, stem } from '../../browser/files.ts';
	import { packOutputs } from '../../browser/download.ts';
	import { closeFiles, openPdfFile, Runner, type PdfFile } from '../../tools/run.svelte.ts';
	import { rangeMessage } from '../../tools/messages.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import FileHeader from '../FileHeader.svelte';
	import PageThumb from '../PageThumb.svelte';
	import Icon from '../Icon.svelte';

	const runner = new Runner();
	let file = $state<PdfFile | null>(null);
	let mode = $state<'ranges' | 'each' | 'extract'>('ranges');
	let ranges = $state('');
	const picked = new SvelteSet<number>();

	async function pick(files: File[]) {
		const f = await openPdfFile(files[0], true);
		if (!f) return;
		file = f;
		ranges = f.pages > 1 ? `1-${Math.ceil(f.pages / 2)}, ${Math.ceil(f.pages / 2) + 1}-${f.pages}` : '1';
		picked.clear();
	}

	const check = $derived(file && mode === 'ranges' ? parseRanges(ranges, file.pages) : null);
	const groups = $derived.by(() => {
		if (!file) return [];
		if (mode === 'each') return Array.from({ length: file.pages }, (_, i) => [i]);
		if (mode === 'extract') return picked.size ? [[...picked].sort((a, b) => a - b)] : [];
		return check?.ok ? check.groups : [];
	});

	function split() {
		const f = file!;
		void runner.run(async () => {
			const outs = await splitPdf(f.bytes, groups);
			const files = outs.map((bytes, i) => ({ name: `${stem(f.name)}-${groups[i].length === 1 ? `${t().files.page}-${groups[i][0] + 1}` : formatPages(groups[i]).replace(/, /g, '_')}.pdf`, bytes }));
			return packOutputs(files, outName(f.name, t().files.split, 'zip'));
		}, f.name);
	}

	function restart() {
		runner.reset();
		if (file) closeFiles([file]);
		file = null;
	}
	onDestroy(() => file && closeFiles([file]));

	function toggle(i: number) {
		if (picked.has(i)) picked.delete(i);
		else picked.add(i);
	}
</script>

<ToolShell id="split" {runner} hasFiles={!!file} onrestart={restart}>
	{#if !file}
		<FileDrop onfiles={pick} />
	{:else}
		<FileHeader {file} onremove={restart} />
		<div class="card p-4">
			<div class="seg mb-3" role="group" aria-label={t().split.mode}>
				<button aria-pressed={mode === 'ranges'} onclick={() => (mode = 'ranges')}>{t().split.ranges}</button>
				<button aria-pressed={mode === 'each'} onclick={() => (mode = 'each')}>{t().split.each}</button>
				<button aria-pressed={mode === 'extract'} onclick={() => (mode = 'extract')}>{t().split.extract}</button>
			</div>
			{#if mode === 'ranges'}
				<label class="label" for="ranges">{t().split.ranges}</label>
				<input id="ranges" class="input w-full max-w-md" bind:value={ranges} placeholder={t().common.rangeHint} aria-invalid={check ? !check.ok : false} />
				<p class="help mt-1">{t().split.rangesHelp}</p>
				{#if check && !check.ok}<p class="mt-1 text-sm text-bad">{rangeMessage(t(), check.error)}</p>{/if}
			{:else if mode === 'each'}
				<p class="text-sm text-muted">{t().split.eachHelp(file.pages)}</p>
			{:else}
				<div class="flex flex-wrap items-center gap-2">
					<p class="flex-1 text-sm text-muted">{t().split.extractHelp}</p>
					<span class="text-sm font-medium">{t().split.selected(picked.size)}</span>
					<button class="btn !py-1" onclick={() => Array.from({ length: file!.pages }, (_, i) => picked.add(i))}>{t().common.selectAll}</button>
					<button class="btn !py-1" onclick={() => picked.clear()}>{t().common.selectNone}</button>
				</div>
			{/if}
		</div>

		{#if mode === 'extract'}
			<ul class="mt-4 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
				{#each { length: file.pages } as _, i (i)}
					<li>
						<button class="card relative flex w-full flex-col items-center gap-1 p-2 transition {picked.has(i) ? 'border-accent ring-2 ring-accent' : 'hover:border-accent/50'}" aria-pressed={picked.has(i)} onclick={() => toggle(i)}>
							<PageThumb doc={file.doc} index={i} size={130} />
							<span class="text-xs text-muted">{i + 1}</span>
							<input type="checkbox" class="pointer-events-none absolute top-2 left-2" checked={picked.has(i)} tabindex="-1" aria-hidden="true" />
						</button>
					</li>
				{/each}
			</ul>
		{/if}

		<div class="mt-6 flex flex-col items-center gap-2">
			<button class="btn btn-primary btn-lg" disabled={!groups.length} onclick={split}><Icon name="split" />{t().tools.split.action}</button>
			{#if mode === 'extract' && !picked.size}<p class="help">{t().split.noneSelected}</p>{/if}
		</div>
	{/if}
</ToolShell>
