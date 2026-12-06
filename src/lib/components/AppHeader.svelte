<script lang="ts">
	import { page } from '$app/state';
	import { routePath, withBase } from '../client/base.ts';
	import { i18n, t } from '../i18n/index.svelte.ts';
	import { fromSlug, pathOf } from '../tools/registry.ts';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';
	import ThemeToggle from './ThemeToggle.svelte';
	import LangToggle from './LangToggle.svelte';

	const path = $derived(routePath(page.url.pathname));
	const onAbout = $derived(fromSlug(path.slice(1))?.id === 'about');
</script>

<header class="sticky top-0 z-30 border-b border-line bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur">
	<div class="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
		<a href={withBase('/')} class="flex items-center gap-2 font-semibold text-fg">
			<Logo size={28} />
			<span class="text-[1.05rem]">{t().app.name}</span>
		</a>
		<nav class="ml-auto flex items-center gap-1">
			<a href={withBase('/')} class="tb gap-1.5 px-2.5 {path === '/' ? 'bg-accent-soft text-accent' : ''}" aria-current={path === '/' ? 'page' : undefined}>
				<Icon name="grid" />
				<span class="hidden sm:inline">{t().nav.tools}</span>
			</a>
			<a href={withBase(pathOf('about', i18n.locale))} class="tb gap-1.5 px-2.5 {onAbout ? 'bg-accent-soft text-accent' : ''}" aria-current={onAbout ? 'page' : undefined}>
				<Icon name="info" />
				<span class="hidden sm:inline">{t().nav.about}</span>
			</a>
			<LangToggle />
			<ThemeToggle />
		</nav>
	</div>
</header>
