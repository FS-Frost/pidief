<script lang="ts">
	// Home: every tool, grouped by category.
	import { withBase } from '#lib/client/base.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { i18n, t } from '#lib/i18n/index.svelte.ts';
	import { CATEGORIES, CATEGORY, TOOL_IDS, pathOf } from '#lib/tools/registry.ts';
	import { TOOL_ICON, toolColor } from '#lib/tools/ui.ts';
</script>

<svelte:head>
	<title>{t().app.name} — {t().home.title}</title>
</svelte:head>

<section class="mx-auto max-w-3xl py-6 text-center sm:py-10">
	<h1 class="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{t().home.title}</h1>
	<p class="mt-3 text-base text-pretty text-muted sm:text-lg">{t().home.subtitle}</p>
	<ul class="mt-5 flex flex-wrap justify-center gap-2 text-sm">
		<li class="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-muted ring-1 ring-line"><Icon name="shield" size={16} class="text-ok" />{t().home.private}</li>
		<li class="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-muted ring-1 ring-line"><Icon name="wifiOff" size={16} class="text-info" />{t().home.offline}</li>
		<li class="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-muted ring-1 ring-line"><Icon name="heart" size={16} class="text-accent" />{t().home.free}</li>
	</ul>
</section>

{#each CATEGORIES as cat (cat)}
	<section class="mt-8">
		<h2 class="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">{t().categories[cat]}</h2>
		<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each TOOL_IDS.filter((id) => CATEGORY[id] === cat) as id (id)}
				<li>
					<a href={withBase(pathOf(id, i18n.locale))} class="card flex h-full items-start gap-3 p-4 transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md">
						<span class="grid size-11 shrink-0 place-items-center rounded-lg bg-surface-2 {toolColor(id)}"><Icon name={TOOL_ICON[id]} size={24} /></span>
						<span>
							<span class="block font-semibold text-fg">{t().tools[id].name}</span>
							<span class="mt-0.5 block text-sm text-muted">{t().tools[id].desc}</span>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/each}
