// Synthetic PDFs for tests, built with pdf-lib.
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import { zlibSync } from 'fflate';
import { PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';

/** n pages; page i says "Page i+1" and is (200 + i) pt wide so pages can be told apart. */
export async function makePdf(n: number, opts: { rotate?: number[] } = {}): Promise<Uint8Array> {
	const doc = await PDFDocument.create();
	const font = await doc.embedFont(StandardFonts.Helvetica);
	for (let i = 0; i < n; i++) {
		const page = doc.addPage([200 + i, 300]);
		page.drawText(`Page ${i + 1}`, { x: 20, y: 250, size: 14, font });
		if (opts.rotate?.[i]) page.setRotation(degrees(opts.rotate[i]));
	}
	return doc.save();
}

export async function widths(bytes: Uint8Array) {
	const doc = await PDFDocument.load(bytes);
	return doc.getPages().map((p) => p.getWidth());
}

/** A PDF with one page and one 8-bit RGB Flate image XObject of w × h (noise, so it compresses badly). */
export async function pdfWithRawImage(w: number, h: number): Promise<Uint8Array> {
	const doc = await PDFDocument.create();
	const page = doc.addPage([400, 400]);
	const px = new Uint8Array(w * h * 3);
	let s = 7;
	for (let i = 0; i < px.length; i++) px[i] = (s = (s * 1103515245 + 12345) >>> 0) >>> 24;
	const data = zlibSync(px);
	const dict = doc.context.obj({ Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'FlateDecode', Length: data.length });
	const ref = doc.context.register(PDFRawStream.of(dict, data));
	page.node.setXObject(PDFName.of('Im0'), ref);
	const content = doc.context.flateStream(`q 400 0 0 400 0 0 cm /Im0 Do Q`);
	page.node.set(PDFName.of('Contents'), doc.context.register(content));
	void PDFNumber;
	return doc.save();
}

/** Minimal valid 1×1 PNG (red). */
export const PNG_1PX = Uint8Array.from(
	atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='),
	(c) => c.charCodeAt(0)
);
