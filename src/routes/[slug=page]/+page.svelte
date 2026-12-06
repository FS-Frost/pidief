<script lang="ts">
	// Every tool and the about page, under a slug in either language. The URL follows the UI language: '/merge'
	// opened in Spanish becomes '/unir' (replaceState, no reload), and changes again when the language changes.
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import { routePath } from '#lib/client/base.ts';
	import { goto } from '#lib/client/nav.ts';
	import { i18n, t } from '#lib/i18n/index.svelte.ts';
	import { fromSlug, pathOf, type PageId } from '#lib/tools/registry.ts';

	const LOADERS: Record<PageId, () => Promise<{ default: Component }>> = {
		merge: () => import('#lib/components/tools/Merge.svelte'),
		split: () => import('#lib/components/tools/Split.svelte'),
		rotate: () => import('#lib/components/tools/Rotate.svelte'),
		compress: () => import('#lib/components/tools/Compress.svelte'),
		pdfToWord: () => import('#lib/components/tools/PdfToWord.svelte'),
		pdfToImages: () => import('#lib/components/tools/PdfToImages.svelte'),
		imagesToPdf: () => import('#lib/components/tools/ImagesToPdf.svelte'),
		sign: () => import('#lib/components/tools/Sign.svelte'),
		watermark: () => import('#lib/components/tools/Watermark.svelte'),
		unlock: () => import('#lib/components/tools/Unlock.svelte'),
		protect: () => import('#lib/components/tools/Protect.svelte'),
		about: () => import('#lib/components/About.svelte')
	};

	const id = $derived(fromSlug(page.params.slug ?? '')?.id ?? 'about');
	const title = $derived(id === 'about' ? t().about.title : t().tools[id].name);

	$effect(() => {
		const want = pathOf(id, i18n.locale);
		if (routePath(page.url.pathname) !== want) void goto(want + page.url.search + page.url.hash, { replace: true, reset: false });
	});
</script>

<svelte:head>
	<title>{title} · {t().app.name}</title>
</svelte:head>

{#key id}
	{#await LOADERS[id]() then mod}
		<mod.default />
	{/await}
{/key}
