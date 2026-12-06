<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import type { LayoutProps } from './$types';
	import Toaster from '#lib/components/Toaster.svelte';
	import UpdateNotice from '#lib/components/UpdateNotice.svelte';
	import AppHeader from '#lib/components/AppHeader.svelte';
	import { initTheme } from '#lib/client/theme.svelte.ts';
	import { initI18n, t } from '#lib/i18n/index.svelte.ts';
	import { registerServiceWorker } from '#lib/client/pwa.ts';
	import { initInstall } from '#lib/client/install.svelte.ts';
	import { toast } from '#lib/client/toast.svelte.ts';

	let { children }: LayoutProps = $props();

	initInstall();

	onMount(() => {
		initTheme();
		initI18n();
		void registerServiceWorker();
		// "Back online" only after an offline notice in this session, never on load.
		let wasOffline = false;
		const offline = () => {
			wasOffline = true;
			toast.info(t().net.offline, { detail: t().net.offlineDetail, key: 'net' });
		};
		const online = () => {
			toast.dismissKey('net');
			if (wasOffline) toast.success(t().net.online, { key: 'net' });
			wasOffline = false;
		};
		addEventListener('offline', offline);
		addEventListener('online', online);
		return () => {
			removeEventListener('offline', offline);
			removeEventListener('online', online);
		};
	});
</script>

<svelte:head>
	<meta name="description" content={t().app.tagline} />
</svelte:head>

<AppHeader />
<main class="mx-auto w-full max-w-6xl px-4 pt-6 pb-16">
	{@render children()}
</main>

<Toaster />
<UpdateNotice />
