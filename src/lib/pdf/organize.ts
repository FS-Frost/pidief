// Merge, split, extract and rotate with pdf-lib (pure; tested).
import { PDFDocument, degrees } from 'pdf-lib';
import { loadPdf, normRotation, savePdf } from './load.ts';

export type MergeInput = { bytes: Uint8Array; /** 0-based pages to take, in order; absent = all. */ pages?: number[] };

/** One PDF with the given pages of every input, in order. */
export async function mergePdfs(inputs: MergeInput[]): Promise<Uint8Array> {
	const out = await PDFDocument.create();
	for (const input of inputs) {
		const src = await loadPdf(input.bytes);
		const pages = input.pages ?? src.getPageIndices();
		for (const p of await out.copyPages(src, pages)) out.addPage(p);
	}
	return savePdf(out);
}

/** One PDF per group of 0-based pages. */
export async function splitPdf(bytes: Uint8Array, groups: number[][]): Promise<Uint8Array[]> {
	const src = await loadPdf(bytes);
	const outs: Uint8Array[] = [];
	for (const g of groups) {
		const out = await PDFDocument.create();
		for (const p of await out.copyPages(src, g)) out.addPage(p);
		outs.push(await savePdf(out));
	}
	return outs;
}

/** Number of pages (pdf-lib; for files that are not encrypted). */
export async function pageCount(bytes: Uint8Array) {
	return (await loadPdf(bytes)).getPageCount();
}

/** Adds `delta[i]` degrees (multiple of 90, clockwise like viewers) to page i. Missing entries = no change. */
export async function rotatePdf(bytes: Uint8Array, delta: number[]): Promise<Uint8Array> {
	const doc = await loadPdf(bytes);
	doc.getPages().forEach((page, i) => {
		const d = delta[i] ?? 0;
		if (d % 360) page.setRotation(degrees(normRotation(page.getRotation().angle + d)));
	});
	return savePdf(doc);
}
