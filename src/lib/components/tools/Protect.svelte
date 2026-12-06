<script lang="ts">
	// Protect: AES-256 with an open password, optional owner password and permissions (qpdf in a Worker).
	import { t } from '../../i18n/index.svelte.ts';
	import { looksLikePdf, PdfError } from '../../pdf/load.ts';
	import type { Permissions, Protection } from '../../pdf/qpdf-core.ts';
	import { outName, readBytes } from '../../browser/files.ts';
	import { qpdfEncrypt, qpdfInspect } from '../../browser/qpdf.ts';
	import { reportError, Runner } from '../../tools/run.svelte.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import FileHeader from '../FileHeader.svelte';
	import Icon from '../Icon.svelte';

	const runner = new Runner();
	let file = $state<{ name: string; size: number; bytes: Uint8Array } | null>(null);
	let status = $state<Protection | 'checking' | null>(null);
	let pw = $state('');
	let pw2 = $state('');
	let owner = $state('');
	let show = $state(false);
	let advanced = $state(false);
	let print = $state<Permissions['print']>('full');
	let modify = $state(true);
	let extract = $state(true);

	async function pick(files: File[]) {
		const f = files[0];
		try {
			const bytes = await readBytes(f);
			if (!looksLikePdf(bytes)) throw new PdfError('notPdf');
			file = { name: f.name, size: f.size, bytes };
			status = 'checking';
			status = await qpdfInspect(bytes);
		} catch (e) {
			reportError(e, f.name);
			file = null;
			status = null;
		}
	}

	const mismatch = $derived(!!pw2 && pw !== pw2);
	const canApply = $derived(status === 'none' && !!pw && pw === pw2);

	function protect() {
		const f = file!;
		void runner.run(async () => {
			const r = await qpdfEncrypt(f.bytes, pw, owner, { print, modify, extract });
			if (r.ok) return { name: outName(f.name, t().files.protected, 'pdf'), bytes: r.bytes };
			status = r.error === 'encrypted' ? 'user' : 'invalid';
			return null;
		}, f.name);
	}

	function restart() {
		runner.reset();
		file = null;
		status = null;
		pw = pw2 = owner = '';
	}
</script>

<ToolShell id="protect" {runner} hasFiles={!!file} onrestart={restart}>
	{#if !file}
		<FileDrop onfiles={pick} />
	{:else}
		<FileHeader {file} onremove={restart} />
		{#if status === 'checking'}
			<p class="card flex items-center gap-2 p-4 text-sm text-muted"><span class="size-4 animate-spin rounded-full border-2 border-accent border-t-transparent"></span>{t().unlock.checking}</p>
		{:else if status === 'owner' || status === 'user'}
			<p class="card flex gap-2 p-4 text-sm"><Icon name="lock" class="text-security" />{t().protect.already}</p>
		{:else if status === 'invalid'}
			<p class="card flex gap-2 p-4 text-sm text-bad"><Icon name="alert" />{t().unlock.invalid}</p>
		{:else}
			<form
				class="card grid gap-4 p-4"
				onsubmit={(e) => {
					e.preventDefault();
					if (canApply) protect();
				}}
			>
				<div class="grid gap-4 sm:grid-cols-2">
					<label>
						<span class="label">{t().protect.password}</span>
						<input class="input w-full" type={show ? 'text' : 'password'} autocomplete="new-password" bind:value={pw} />
					</label>
					<label>
						<span class="label">{t().protect.confirm}</span>
						<input class="input w-full" type={show ? 'text' : 'password'} autocomplete="new-password" bind:value={pw2} aria-invalid={mismatch} />
						{#if mismatch}<span class="mt-1 block text-sm text-bad">{t().protect.mismatch}</span>{/if}
					</label>
				</div>
				<label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={show} />{t().protect.show}</label>
				<details bind:open={advanced} class="rounded-lg border border-line p-3">
					<summary class="cursor-pointer text-sm font-medium">{t().protect.advanced}</summary>
					<div class="mt-3 grid gap-4">
						<label>
							<span class="label">{t().protect.owner}</span>
							<input class="input w-full max-w-sm" type={show ? 'text' : 'password'} autocomplete="new-password" bind:value={owner} />
							<span class="help mt-1 block">{t().protect.ownerHelp}</span>
						</label>
						<label>
							<span class="label">{t().protect.print}</span>
							<select class="select" bind:value={print}>
								<option value="full">{t().protect.printFull}</option>
								<option value="low">{t().protect.printLow}</option>
								<option value="none">{t().protect.printNone}</option>
							</select>
						</label>
						<label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={modify} />{t().protect.modify}</label>
						<label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={extract} />{t().protect.extract}</label>
					</div>
				</details>
				<p class="help flex gap-1.5"><Icon name="shield" size={14} class="text-ok" />{t().protect.note}</p>
				<button type="submit" class="hidden" aria-hidden="true" tabindex="-1"></button>
			</form>
			<div class="mt-6 flex flex-col items-center gap-2">
				<button class="btn btn-primary btn-lg" disabled={!canApply} onclick={protect}><Icon name="lock" />{t().tools.protect.action}</button>
				{#if !pw}<p class="help">{t().protect.empty}</p>{/if}
			</div>
		{/if}
	{/if}
</ToolShell>
