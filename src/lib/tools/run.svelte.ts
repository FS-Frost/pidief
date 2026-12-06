// Shared tool plumbing: picked PDF files, processing state, results and error messages.
import { goto } from '../client/nav.ts';
import { toast } from '../client/toast.svelte.ts';
import { work } from '../client/busy.svelte.ts';
import { i18n, t } from '../i18n/index.svelte.ts';
import { loadPdf, looksLikePdf, PdfError } from '../pdf/load.ts';
import { BIG_FILE, readBytes } from '../browser/files.ts';
import { isPasswordError, openPdf, type PdfDoc } from '../browser/pdfjs.ts';
import type { OutFile } from '../browser/download.ts';
import { pathOf } from './registry.ts';

export type PdfFile = { id: number; name: string; size: number; bytes: Uint8Array; pages: number; doc: PdfDoc };

let ids = 1;

/** Error toast for a file. Encrypted files get a button to the unlock tool. */
export function reportError(e: unknown, name = '') {
	console.error('[pidief]', e);
	const kind = e instanceof PdfError ? e.kind : isPasswordError(e) ? 'encrypted' : null;
	const label = name || 'PDF';
	if (kind === 'encrypted')
		toast.error(t().errors.encrypted(label), {
			detail: t().errors.encryptedDetail,
			actions: [{ label: t().errors.goUnlock, run: () => void goto(pathOf('unlock', i18n.locale)) }]
		});
	else if (kind === 'notPdf') toast.error(t().errors.notPdf(label));
	else if (kind === 'invalid') toast.error(t().errors.invalid(label));
	else toast.error(t().errors.failed, { detail: String((e as Error)?.message ?? e) });
}

/**
 * Reads a picked PDF and opens it with pdf.js (thumbnails, page count). With `editable`, it must also open with
 * pdf-lib: encrypted files (even restriction-only ones) are refused with the unlock hint.
 */
export async function openPdfFile(file: File, editable: boolean): Promise<PdfFile | null> {
	try {
		if (file.size > BIG_FILE) toast.warn(t().errors.tooBig(file.name));
		const bytes = await readBytes(file);
		if (!looksLikePdf(bytes)) throw new PdfError('notPdf');
		if (editable) await loadPdf(bytes);
		const doc = await openPdf(bytes);
		return { id: ids++, name: file.name, size: file.size, bytes, pages: doc.numPages, doc };
	} catch (e) {
		reportError(e, file.name);
		return null;
	}
}

export function closeFiles(files: PdfFile[]) {
	for (const f of files) void f.doc.close();
}

/** Processing state of a tool page. `run` reports progress text and keeps the result. */
export class Runner {
	busy = $state(false);
	progress = $state('');
	result = $state<OutFile | null>(null);
	/** Extra line under the result (e.g. compression figures). */
	note = $state('');
	warn = $state('');

	async run(fn: (progress: (text: string) => void) => Promise<OutFile | null>, name = '') {
		if (this.busy) return;
		this.busy = true;
		work.busy = true;
		this.progress = t().common.processing;
		this.note = '';
		this.warn = '';
		try {
			// Let the progress text paint before heavy synchronous work starts.
			await new Promise((r) => setTimeout(r, 30));
			const out = await fn((text) => (this.progress = text));
			if (out) this.result = out;
		} catch (e) {
			reportError(e, name);
		} finally {
			this.busy = false;
			work.busy = false;
			this.progress = '';
		}
	}

	reset() {
		this.result = null;
		this.note = '';
		this.warn = '';
	}
}
