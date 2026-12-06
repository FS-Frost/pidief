// Loading PDFs with pdf-lib, with errors the UI can name (pure; tested).
import { PDFDocument } from 'pdf-lib';

export type PdfErrorKind = 'encrypted' | 'invalid' | 'notPdf';

export class PdfError extends Error {
	constructor(
		public kind: PdfErrorKind,
		message: string = kind
	) {
		super(message);
		this.name = 'PdfError';
	}
}

/** True when the bytes start like a PDF (some files have junk before the header: look in the first 1 KB). */
export function looksLikePdf(bytes: Uint8Array) {
	const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
	return head.includes('%PDF-');
}

/** Opens a PDF for editing. Encrypted files are refused (pdf-lib would write them broken): unlock them first. */
export async function loadPdf(bytes: Uint8Array): Promise<PDFDocument> {
	if (!looksLikePdf(bytes)) throw new PdfError('notPdf');
	let doc: PDFDocument;
	let pages: number;
	try {
		doc = await PDFDocument.load(bytes, { updateMetadata: false });
		// pdf-lib accepts some broken files as an empty document (or one without a page tree).
		pages = doc.getPageCount();
	} catch (e) {
		const msg = String((e as Error)?.message ?? e);
		if (/encrypted/i.test(msg)) throw new PdfError('encrypted', msg);
		throw new PdfError('invalid', msg);
	}
	if (pages === 0) throw new PdfError('invalid', 'no pages');
	return doc;
}

/** Saves with object streams (smaller) and the producer set to Pidief. */
export function savePdf(doc: PDFDocument): Promise<Uint8Array> {
	doc.setProducer('Pidief');
	return doc.save({ useObjectStreams: true });
}

/** Page rotation normalized to 0 | 90 | 180 | 270. */
export function normRotation(deg: number): 0 | 90 | 180 | 270 {
	return ((((Math.round(deg / 90) * 90) % 360) + 360) % 360) as 0 | 90 | 180 | 270;
}
