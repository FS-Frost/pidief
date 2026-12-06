<script lang="ts">
	import { version } from '$app/env';
	import { t } from '../i18n/index.svelte.ts';
	import { install, promptInstall } from '../client/install.svelte.ts';
	import Icon from './Icon.svelte';
</script>

<article class="mx-auto max-w-2xl">
	<h1 class="text-2xl font-bold tracking-tight">{t().about.title}</h1>
	<p class="mt-2 text-muted">{t().about.intro}</p>

	<section class="card mt-6 flex gap-3 p-5">
		<Icon name="shield" size={24} class="text-ok" />
		<div>
			<h2 class="font-semibold">{t().about.privacyTitle}</h2>
			<p class="mt-1 text-sm text-muted">{t().about.privacy}</p>
		</div>
	</section>

	<section class="mt-6">
		<h2 class="font-semibold">{t().about.installTitle}</h2>
		<p class="mt-1 text-sm text-muted">{t().about.install}</p>
		{#if install.available}<button class="btn btn-primary mt-3" onclick={() => promptInstall()}><Icon name="install" />{t().about.installButton}</button>{/if}
	</section>

	<section class="mt-6">
		<h2 class="font-semibold">{t().about.limitsTitle}</h2>
		<ul class="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
			{#each t().about.limits as l (l)}<li>{l}</li>{/each}
		</ul>
	</section>

	<section class="mt-6">
		<h2 class="font-semibold">{t().about.browsersTitle}</h2>
		<p class="mt-1 text-sm text-muted">{t().about.browsers}</p>
	</section>

	<section class="mt-6">
		<h2 class="font-semibold">{t().about.openSourceTitle}</h2>
		<p class="mt-1 text-sm text-muted">{t().about.openSource}</p>
		<p class="mt-3 text-xs text-faint">{t().about.version(version)}</p>
	</section>
</article>
