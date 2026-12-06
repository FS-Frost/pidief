<script lang="ts">
	import { onDestroy } from 'svelte';
	import { formatBytes, t } from '../../i18n/index.svelte.ts';
	import { imagesToPdf, type ImageInput } from '../../pdf/stamp.ts';
	import { MM, type Orientation, type PageSizeName } from '../../pdf/geometry.ts';
	import { readImage, stem } from '../../browser/files.ts';
	import { reportError, Runner } from '../../tools/run.svelte.ts';
	import { toast } from '../../client/toast.svelte.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import Reorder from '../Reorder.svelte';
	import Icon from '../Icon.svelte';

	type Item = ImageInput & { id: number; name: string; size: number; url: string };
	const MARGINS = { none: 0, small: 10 * MM, big: 25 * MM } as const;

	const runner = new Runner();
	let items = $state<Item[]>([]);
	let size = $state<PageSizeName>('a4');
	let orientation = $state<Orientation>('auto');
	let margin = $state<keyof typeof MARGINS>('small');
	let ids = 1;

	async function add(files: File[]) {
		for (const f of files) {
			try {
				const img = await readImage(f);
				items = [...items, { ...img, id: ids++, name: f.name, size: f.size, url: URL.createObjectURL(f) }];
			} catch (e) {
				if ((e as Error)?.message === 'not an image') toast.error(t().errors.image(f.name));
				else reportError(e, f.name);
			}
		}
	}

	function remove(it: Item) {
		URL.revokeObjectURL(it.url);
		items = items.filter((x) => x.id !== it.id);
	}

	function create() {
		const list = items;
		void runner.run(async () => ({ name: `${stem(list[0].name)}${list.length > 1 ? `-${t().files.fromImages}` : ''}.pdf`, bytes: await imagesToPdf(list, size, orientation, MARGINS[margin]) }));
	}

	function restart() {
		runner.reset();
		for (const it of items) URL.revokeObjectURL(it.url);
		items = [];
	}
	onDestroy(() => items.forEach((it) => URL.revokeObjectURL(it.url)));
</script>

<ToolShell id="imagesToPdf" {runner} hasFiles={items.length > 0} onrestart={restart}>
	{#if !items.length}
		<FileDrop kind="images" multiple onfiles={add} />
	{:else}
		<div class="card mb-4 grid gap-4 p-4 sm:grid-cols-3">
			<div>
				<span class="label">{t().fromImages.pageSize}</span>
				<div class="seg">
					<button aria-pressed={size === 'a4'} onclick={() => (size = 'a4')}>{t().fromImages.a4}</button>
					<button aria-pressed={size === 'letter'} onclick={() => (size = 'letter')}>{t().fromImages.letter}</button>
					<button aria-pressed={size === 'fit'} onclick={() => (size = 'fit')}>{t().fromImages.fit}</button>
				</div>
			</div>
			<div>
				<span class="label">{t().fromImages.orientation}</span>
				<div class="seg">
					{#each ['auto', 'portrait', 'landscape'] as const as o (o)}
						<button aria-pressed={orientation === o} disabled={size === 'fit'} onclick={() => (orientation = o)}>{t().fromImages[o]}</button>
					{/each}
				</div>
			</div>
			<div>
				<span class="label">{t().fromImages.margin}</span>
				<div class="seg">
					{#each ['none', 'small', 'big'] as const as m (m)}
						<button aria-pressed={margin === m} onclick={() => (margin = m)}>{t().fromImages[m]}</button>
					{/each}
				</div>
			</div>
		</div>
		<p class="mb-3 text-sm text-muted">{t().fromImages.hint}</p>
		<Reorder bind:items onremove={remove}>
			{#snippet row(it)}
				<img src={it.url} alt="" class="size-14 rounded bg-white object-contain ring-1 ring-line" />
				<div class="min-w-0 flex-1">
					<p class="truncate font-medium">{it.name}</p>
					<p class="text-xs text-muted">{it.width} × {it.height} px · {formatBytes(it.size)}</p>
				</div>
			{/snippet}
		</Reorder>
		<div class="mt-3"><FileDrop kind="images" multiple compact onfiles={add} /></div>
		<div class="mt-6 flex justify-center">
			<button class="btn btn-primary btn-lg" onclick={create}><Icon name="imagesToPdf" />{t().tools.imagesToPdf.action}</button>
		</div>
	{/if}
</ToolShell>
