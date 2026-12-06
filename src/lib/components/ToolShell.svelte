<script lang="ts">
	// Tool page frame: title, description, content, and the result panel when there is one.
	import type { Snippet } from 'svelte';
	import { t } from '../i18n/index.svelte.ts';
	import { formatBytes } from '../i18n/index.svelte.ts';
	import { saveBytes } from '../browser/download.ts';
	import type { ToolId } from '../tools/registry.ts';
	import { TOOL_ICON, toolColor } from '../tools/ui.ts';
	import type { Runner } from '../tools/run.svelte.ts';
	import Icon from './Icon.svelte';

	let { id, runner, hasFiles = false, onrestart, children }: { id: ToolId; runner: Runner; hasFiles?: boolean; onrestart: () => void; children: Snippet } = $props();

	const r = $derived(runner.result);
</script>

<div class="mx-auto max-w-4xl" data-has-files={hasFiles || undefined}>
	<header class="mb-6 flex items-start gap-3">
		<span class="grid size-12 shrink-0 place-items-center rounded-xl bg-surface ring-1 ring-line {toolColor(id)}"><Icon name={TOOL_ICON[id]} size={26} /></span>
		<div>
			<h1 class="text-2xl font-bold tracking-tight">{t().tools[id].name}</h1>
			<p class="text-muted">{t().tools[id].desc}</p>
		</div>
	</header>

	{#if r}
		<section class="card mx-auto max-w-xl p-6 text-center" aria-live="polite">
			<div class="mx-auto mb-3 grid size-14 place-items-center rounded-full bg-ok/15 text-ok"><Icon name="check" size={30} /></div>
			<h2 class="text-xl font-semibold">{t().result.ready}</h2>
			<p class="mt-1 text-sm break-all text-muted">{r.name} · {formatBytes(r.bytes.length)}</p>
			{#if runner.note}<p class="mt-2 text-sm font-medium">{runner.note}</p>{/if}
			{#if runner.warn}<p class="mt-3 rounded-lg bg-warn/10 px-3 py-2 text-left text-sm text-warn">{runner.warn}</p>{/if}
			<button class="btn btn-primary btn-lg mt-5" onclick={() => saveBytes(r.name, r.bytes)}><Icon name="download" />{t().common.download}</button>
			<div class="mt-4 flex justify-center gap-2">
				<button class="btn btn-ghost" onclick={() => runner.reset()}><Icon name="back" />{t().result.edit}</button>
				<button class="btn btn-ghost" onclick={onrestart}><Icon name="plus" />{t().common.startOver}</button>
			</div>
		</section>
	{:else}
		{@render children()}
	{/if}

	{#if runner.busy}
		<div class="fixed inset-0 z-40 grid place-items-center bg-black/30 p-4" role="alertdialog" aria-busy="true" aria-label={runner.progress}>
			<div class="card flex items-center gap-3 px-5 py-4 shadow-xl">
				<span class="size-5 animate-spin rounded-full border-2 border-accent border-t-transparent"></span>
				<span class="text-sm">{runner.progress}</span>
			</div>
		</div>
	{/if}
</div>
