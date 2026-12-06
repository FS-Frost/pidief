<script lang="ts" generics="T extends { id: number }">
	// Reorderable list: drag a row (mouse) or use the arrow buttons (keyboard, touch).
	import type { Snippet } from 'svelte';
	import { flip } from 'svelte/animate';
	import { t } from '../i18n/index.svelte.ts';
	import Icon from './Icon.svelte';

	let { items = $bindable(), row, onremove }: { items: T[]; row: Snippet<[T, number]>; onremove: (item: T) => void } = $props();

	let dragging = $state<number | null>(null);
	let target = $state<number | null>(null);

	function move(from: number, to: number) {
		if (to < 0 || to >= items.length || from === to) return;
		const next = [...items];
		const [it] = next.splice(from, 1);
		next.splice(to, 0, it);
		items = next;
	}
</script>

<ul class="flex flex-col gap-2">
	{#each items as item, i (item.id)}
		<li
			animate:flip={{ duration: 160 }}
			class="card flex items-center gap-3 p-2 pr-3 {target === i && dragging !== i ? 'ring-2 ring-accent' : ''} {dragging === i ? 'opacity-50' : ''}"
			draggable="true"
			ondragstart={(e) => {
				dragging = i;
				e.dataTransfer?.setData('text/plain', String(i));
				if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
			}}
			ondragover={(e) => {
				if (dragging === null) return;
				e.preventDefault();
				target = i;
			}}
			ondrop={(e) => {
				if (dragging === null) return;
				e.preventDefault();
				move(dragging, i);
				dragging = target = null;
			}}
			ondragend={() => (dragging = target = null)}
		>
			<span class="cursor-grab text-faint" aria-hidden="true"><Icon name="grip" /></span>
			<div class="flex min-w-0 flex-1 items-center gap-3">{@render row(item, i)}</div>
			<div class="flex shrink-0 items-center">
				<button class="tb" title={t().common.moveUp} aria-label={t().common.moveUp} disabled={i === 0} onclick={() => move(i, i - 1)}><Icon name="chevronUp" /></button>
				<button class="tb" title={t().common.moveDown} aria-label={t().common.moveDown} disabled={i === items.length - 1} onclick={() => move(i, i + 1)}><Icon name="chevronDown" /></button>
				<button class="tb text-bad" title={t().common.remove} aria-label={t().common.remove} onclick={() => onremove(item)}><Icon name="x" /></button>
			</div>
		</li>
	{/each}
</ul>
