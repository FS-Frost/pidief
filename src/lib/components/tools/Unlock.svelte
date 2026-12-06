<script lang="ts">
	// Unlock: restriction-only files are decrypted without a password; files that need one to open ask for it.
	import { t } from '../../i18n/index.svelte.ts';
	import { looksLikePdf, PdfError } from '../../pdf/load.ts';
	import type { Protection } from '../../pdf/qpdf-core.ts';
	import { outName, readBytes } from '../../browser/files.ts';
	import { qpdfDecrypt, qpdfInspect } from '../../browser/qpdf.ts';
	import { reportError, Runner } from '../../tools/run.svelte.ts';
	import ToolShell from '../ToolShell.svelte';
	import FileDrop from '../FileDrop.svelte';
	import FileHeader from '../FileHeader.svelte';
	import Icon from '../Icon.svelte';

	const runner = new Runner();
	let file = $state<{ name: string; size: number; bytes: Uint8Array } | null>(null);
	let status = $state<Protection | 'checking' | null>(null);
	let password = $state('');
	let show = $state(false);
	let wrong = $state(false);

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

	function unlock() {
		const f = file!;
		wrong = false;
		void runner.run(async () => {
			const r = await qpdfDecrypt(f.bytes, status === 'user' ? password : '');
			if (r.ok) return { name: outName(f.name, t().files.unlocked, 'pdf'), bytes: r.bytes };
			if (r.error === 'password') wrong = true;
			else if (r.error === 'notEncrypted') status = 'none';
			else status = 'invalid';
			return null;
		}, f.name);
	}

	function restart() {
		runner.reset();
		file = null;
		status = null;
		password = '';
		wrong = false;
	}
</script>

<ToolShell id="unlock" {runner} hasFiles={!!file} onrestart={restart}>
	{#if !file}
		<FileDrop onfiles={pick} />
		<p class="mt-3 text-center text-xs text-muted">{t().unlock.note}</p>
	{:else}
		<FileHeader {file} onremove={restart} />
		<div class="card p-4">
			{#if status === 'checking'}
				<p class="flex items-center gap-2 text-sm text-muted"><span class="size-4 animate-spin rounded-full border-2 border-accent border-t-transparent"></span>{t().unlock.checking}</p>
			{:else if status === 'none'}
				<p class="flex gap-2 text-sm"><Icon name="info" class="text-info" />{t().unlock.notEncrypted}</p>
			{:else if status === 'invalid'}
				<p class="flex gap-2 text-sm text-bad"><Icon name="alert" />{t().unlock.invalid}</p>
			{:else if status === 'owner'}
				<p class="flex gap-2 text-sm"><Icon name="lock" class="text-security" />{t().unlock.restrictions}</p>
			{:else if status === 'user'}
				<p class="mb-3 flex gap-2 text-sm"><Icon name="lock" class="text-security" />{t().unlock.needsPassword}</p>
				<form
					class="flex flex-wrap items-end gap-2"
					onsubmit={(e) => {
						e.preventDefault();
						if (password) unlock();
					}}
				>
					<label class="min-w-56 flex-1">
						<span class="label">{t().unlock.password}</span>
						<span class="relative block">
							<!-- svelte-ignore a11y_autofocus -->
							<input class="input w-full pr-9" type={show ? 'text' : 'password'} autocomplete="off" autofocus bind:value={password} aria-invalid={wrong} oninput={() => (wrong = false)} />
							<button type="button" class="tb absolute top-0.5 right-0.5 !h-7" aria-label={show ? t().common.hide : t().common.show} onclick={() => (show = !show)}><Icon name={show ? 'eyeOff' : 'eye'} size={16} /></button>
						</span>
					</label>
				</form>
				{#if wrong}<p class="mt-2 text-sm text-bad">{t().unlock.wrongPassword}</p>{/if}
			{/if}
		</div>
		<div class="mt-6 flex justify-center">
			<button class="btn btn-primary btn-lg" disabled={!(status === 'owner' || (status === 'user' && password))} onclick={unlock}><Icon name="unlock" />{t().tools.unlock.action}</button>
		</div>
	{/if}
</ToolShell>
