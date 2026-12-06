<script lang="ts">
	import { onDestroy } from 'svelte';
	import { formatBytes, t } from '../../i18n/index.svelte.ts';
	import { mergePdfs } from '../../pdf/organize.ts';
	import { parseRanges } from '../../pdf/ranges.ts';
	import { outName } from '../../browser/files.ts';
	import { closeFiles, openPdfFile, Runner, type PdfFile } from '../../tools/run.svelte.ts';
	import { rangeMessage } from '../../tools/messages.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import Reorder from '../Reorder.svelte';
	import PageThumb from '../PageThumb.svelte';
	import Icon from '../Icon.svelte';

	type Item = PdfFile & { range: string };

	const runner = new Runner();
	let items = $state<Item[]>([]);
	let loading = $state(false);

	async function add(files: File[]) {
		loading = true;
		for (const f of files) {
			const pf = await openPdfFile(f, true);
			if (pf) items = [...items, { ...pf, range: '' }];
		}
		loading = false;
	}

	function remove(it: Item) {
		items = items.filter((x) => x.id !== it.id);
		closeFiles([it]);
	}

	const checks = $derived(items.map((it) => (it.range.trim() ? parseRanges(it.range, it.pages) : null)));
	const valid = $derived(checks.every((c) => !c || c.ok));
	const enough = $derived(items.length >= 2 || (items.length === 1 && !!items[0].range.trim()));

	function merge() {
		void runner.run(async () => {
			const inputs = items.map((it, i) => {
				const c = checks[i];
				return { bytes: it.bytes, pages: c && c.ok ? c.groups.flat() : undefined };
			});
			return { name: outName(items[0].name, t().files.merged, 'pdf'), bytes: await mergePdfs(inputs) };
		});
	}

	function restart() {
		runner.reset();
		closeFiles(items);
		items = [];
	}

	onDestroy(() => closeFiles(items));
</script>

<ToolShell id="merge" {runner} hasFiles={items.length > 0} onrestart={restart}>
	{#if !items.length}
		<FileDrop multiple onfiles={add} />
	{:else}
		<p class="mb-3 text-sm text-muted">{t().merge.hint}</p>
		<Reorder bind:items onremove={remove}>
			{#snippet row(it, i)}
				<PageThumb doc={it.doc} index={0} size={56} />
				<div class="min-w-0 flex-1">
					<p class="truncate font-medium">{it.name}</p>
					<p class="text-xs text-muted">{t().common.pages(it.pages)} · {formatBytes(it.size)}</p>
				</div>
				<label class="hidden items-center gap-1.5 text-sm sm:flex">
					<span class="text-muted">{t().common.pageRange}</span>
					<input
						class="input w-32"
						placeholder={t().common.allPages}
						bind:value={items[i].range}
						aria-invalid={checks[i] ? !checks[i]!.ok : false}
						title={checks[i] && !checks[i]!.ok ? rangeMessage(t(), checks[i]!.error) : t().common.rangeHint}
					/>
				</label>
			{/snippet}
		</Reorder>
		{#each checks as c, i (items[i]?.id)}
			{#if c && !c.ok}<p class="mt-2 text-sm text-bad">{items[i].name}: {rangeMessage(t(), c.error)}</p>{/if}
		{/each}
		<div class="mt-3"><FileDrop multiple compact onfiles={add} /></div>
		<div class="mt-6 flex flex-col items-center gap-2">
			<button class="btn btn-primary btn-lg" disabled={!enough || !valid || loading} onclick={merge}><Icon name="merge" />{t().tools.merge.action}</button>
			{#if !enough}<p class="help">{t().merge.needTwo}</p>{/if}
		</div>
	{/if}
</ToolShell>
