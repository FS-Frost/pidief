// pdf.js loaded on demand (browser only). The worker is a Vite asset, so it is precached with the rest of the app
// and every tool works offline. Ported from mai-docs.
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

type PdfJs = typeof import('pdfjs-dist');
let lib: Promise<PdfJs> | null = null;

export function pdfjs(): Promise<PdfJs> {
	return (lib ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([m, w]) => {
		m.GlobalWorkerOptions.workerSrc = w.default;
		return m;
	}));
}

export type PdfDoc = PDFDocumentProxy & { close: () => Promise<void> };

/** Opens a PDF; close() frees the worker side. A password-protected file rejects with name 'PasswordException'. */
export async function openPdf(data: Uint8Array, password?: string): Promise<PdfDoc> {
	const m = await pdfjs();
	// pdf.js transfers the buffer to its worker: give it a copy.
	const task = m.getDocument({ data: data.slice(), password, enableXfa: false });
	const doc = await task.promise;
	return Object.assign(doc, { close: () => task.destroy() });
}

export const isPasswordError = (e: unknown) => (e as { name?: string })?.name === 'PasswordException';

/** Largest canvas side and area browsers accept reliably. */
const MAX_SIDE = 14000;
const MAX_AREA = 120_000_000;

/** Renders a page (with its own rotation plus `extra` degrees) at `scale` (1 = 72 DPI) on a white canvas. */
export async function renderPage(page: PDFPageProxy, scale: number, extra = 0): Promise<HTMLCanvasElement> {
	const rotation = (page.rotate + extra) % 360;
	let vp = page.getViewport({ scale, rotation });
	const shrink = Math.min(1, MAX_SIDE / Math.max(vp.width, vp.height), Math.sqrt(MAX_AREA / (vp.width * vp.height)));
	if (shrink < 1) vp = page.getViewport({ scale: scale * shrink, rotation });
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.floor(vp.width));
	canvas.height = Math.max(1, Math.floor(vp.height));
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = '#fff';
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
	return canvas;
}

export function canvasBlob(canvas: HTMLCanvasElement, type: 'image/png' | 'image/jpeg', quality?: number): Promise<Blob> {
	return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality));
}
