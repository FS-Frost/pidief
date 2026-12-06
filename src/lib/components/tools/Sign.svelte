<script lang="ts">
	// Visual signature: create it once, then place it (move/resize) on any pages. Placements are fractions of the
	// displayed page (top-left origin), the same frame signPdf expects.
	import { onDestroy } from 'svelte';
	import { t } from '../../i18n/index.svelte.ts';
	import { signPdf, type Placement } from '../../pdf/stamp.ts';
	import { outName } from '../../browser/files.ts';
	import { thumb, type Thumb } from '../../browser/thumbs.ts';
	import { closeFiles, openPdfFile, Runner, type PdfFile } from '../../tools/run.svelte.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import FileHeader from '../FileHeader.svelte';
	import SignatureDialog from '../SignatureDialog.svelte';
	import Icon from '../Icon.svelte';

	type Placed = Placement & { id: number };

	const runner = new Runner();
	let file = $state<PdfFile | null>(null);
	let sig = $state<{ png: Uint8Array; aspect: number; url: string } | null>(null);
	let dialog = $state(false);
	let current = $state(0);
	let view = $state<Thumb | null>(null);
	let placed = $state<Placed[]>([]);
	let surface = $state<HTMLDivElement>();
	let ids = 1;

	async function pick(files: File[]) {
		file = await openPdfFile(files[0], true);
		current = 0;
		placed = [];
	}

	$effect(() => {
		const f = file;
		const i = current;
		view = null;
		if (f) void thumb(f.doc, i, 900).then((v) => f === file && i === current && (view = v));
	});

	function addHere() {
		if (!sig || !view) return;
		const w = 0.3;
		const h = Math.min(0.5, (w * view.width) / sig.aspect / view.height);
		placed = [...placed, { id: ids++, page: current, x: 0.6, y: 0.8 - h, width: w, height: h }];
	}

	// ---------- Drag to move, corner to resize (aspect kept) ----------
	let drag: { id: number; kind: 'move' | 'size'; x0: number; y0: number; start: Placed } | null = null;

	function down(e: PointerEvent, p: Placed, kind: 'move' | 'size') {
		e.preventDefault();
		e.stopPropagation();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		drag = { id: p.id, kind, x0: e.clientX, y0: e.clientY, start: { ...p } };
	}
	function move(e: PointerEvent) {
		if (!drag || !surface) return;
		const r = surface.getBoundingClientRect();
		const dx = (e.clientX - drag.x0) / r.width;
		const dy = (e.clientY - drag.y0) / r.height;
		const s = drag.start;
		const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
		let next: Placed;
		if (drag.kind === 'move') next = { ...s, x: clamp(s.x + dx, 0, 1 - s.width), y: clamp(s.y + dy, 0, 1 - s.height) };
		else {
			const width = clamp(s.width + dx, 0.04, 1 - s.x);
			const height = (s.height * width) / s.width;
			if (s.y + height > 1) return;
			next = { ...s, width, height };
		}
		placed = placed.map((p) => (p.id === next.id ? next : p));
	}
	const up = () => (drag = null);

	function nudge(e: KeyboardEvent, p: Placed) {
		const step = e.shiftKey ? 0.05 : 0.01;
		const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
		if (e.key === 'Delete' || e.key === 'Backspace') placed = placed.filter((x) => x.id !== p.id);
		if (!d) return;
		e.preventDefault();
		placed = placed.map((x) => (x.id === p.id ? { ...x, x: Math.min(Math.max(x.x + d[0], 0), 1 - x.width), y: Math.min(Math.max(x.y + d[1], 0), 1 - x.height) } : x));
	}

	function apply() {
		const f = file!;
		const s = sig!;
		void runner.run(async () => ({ name: outName(f.name, t().files.signed, 'pdf'), bytes: await signPdf(f.bytes, s.png, placed) }), f.name);
	}

	function restart() {
		runner.reset();
		if (file) closeFiles([file]);
		file = null;
		placed = [];
	}
	onDestroy(() => {
		if (file) closeFiles([file]);
		if (sig) URL.revokeObjectURL(sig.url);
	});

	const here = $derived(placed.filter((p) => p.page === current));
</script>

<ToolShell id="sign" {runner} hasFiles={!!file} onrestart={restart}>
	{#if !file}
		<FileDrop onfiles={pick} />
	{:else}
		<FileHeader {file} onremove={restart} />
		<div class="card mb-4 flex flex-wrap items-center gap-3 p-3">
			{#if sig}
				<img src={sig.url} alt={t().sign.title} class="h-10 max-w-40 rounded bg-white object-contain px-2 ring-1 ring-line" />
				<button class="btn" onclick={() => (dialog = true)}><Icon name="pen" />{t().sign.change}</button>
				<button class="btn btn-primary" disabled={!view} onclick={addHere}><Icon name="plus" />{t().sign.addHere}</button>
			{:else}
				<button class="btn btn-primary" onclick={() => (dialog = true)}><Icon name="pen" />{t().sign.create}</button>
			{/if}
			<span class="ml-auto text-sm text-muted">{placed.length ? t().sign.placed(placed.length) : ''}</span>
		</div>

		<div class="mb-2 flex items-center justify-center gap-2">
			<button class="tb" aria-label={t().common.prev} disabled={current === 0} onclick={() => current--}><Icon name="chevronLeft" /></button>
			<span class="text-sm">{t().common.pageOf(current + 1, file.pages)}</span>
			<button class="tb" aria-label={t().common.next} disabled={current >= file.pages - 1} onclick={() => current++}><Icon name="chevronRight" /></button>
		</div>
		{#if sig && placed.length}<p class="mb-2 text-center text-xs text-muted">{t().sign.placeHint}</p>{/if}

		<div class="flex justify-center rounded-xl bg-surface-2 p-3 sm:p-6">
			{#if view}
				<div bind:this={surface} class="relative w-full max-w-2xl touch-none bg-white shadow-lg select-none" role="application" style="aspect-ratio:{view.width}/{view.height}" onpointermove={move} onpointerup={up} onpointercancel={up}>
					<img src={view.url} alt={t().common.pageOf(current + 1, file.pages)} class="absolute inset-0 size-full" draggable="false" />
					{#each here as p (p.id)}
						<div
							class="group absolute cursor-move outline-2 outline-accent outline-dashed focus:outline-solid"
							style="left:{p.x * 100}%;top:{p.y * 100}%;width:{p.width * 100}%;height:{p.height * 100}%"
							role="button"
							tabindex="0"
							aria-label={t().sign.title}
							onpointerdown={(e) => down(e, p, 'move')}
							onkeydown={(e) => nudge(e, p)}
						>
							<img src={sig?.url} alt="" class="size-full" draggable="false" />
							<button class="absolute -top-3 -right-3 grid size-6 place-items-center rounded-full bg-bad text-white shadow" aria-label={t().sign.removeOne} onpointerdown={(e) => e.stopPropagation()} onclick={() => (placed = placed.filter((x) => x.id !== p.id))}><Icon name="x" size={14} /></button>
							<span class="absolute -right-2 -bottom-2 size-4 cursor-nwse-resize rounded-sm border-2 border-white bg-accent shadow" role="presentation" onpointerdown={(e) => down(e, p, 'size')}></span>
						</div>
					{/each}
				</div>
			{:else}
				<div class="aspect-[3/4] w-full max-w-2xl animate-pulse bg-surface"></div>
			{/if}
		</div>

		<p class="mt-3 text-center text-xs text-muted">{t().sign.visualNote}</p>
		<div class="mt-4 flex flex-col items-center gap-2">
			<button class="btn btn-primary btn-lg" disabled={!sig || !placed.length} onclick={apply}><Icon name="signature" />{t().tools.sign.action}</button>
			{#if sig && !placed.length}<p class="help">{t().sign.nonePlaced}</p>{/if}
		</div>
	{/if}
</ToolShell>

{#if dialog}
	<SignatureDialog
		onclose={() => (dialog = false)}
		oninsert={(png, aspect, url) => {
			if (sig) URL.revokeObjectURL(sig.url);
			sig = { png, aspect, url };
			dialog = false;
			// A new signature keeps the placed widths and takes its own proportions.
			const v = view;
			if (v) placed = placed.map((p) => ({ ...p, height: Math.min(1 - p.y, (p.width * v.width) / aspect / v.height) }));
			if (!placed.some((p) => p.page === current)) addHere();
		}}
	/>
{/if}
