// Drawing onto pages with pdf-lib: images → PDF, watermark, visual signature (pure; tested).
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { loadPdf, normRotation, savePdf } from './load.ts';
import { displaySize, gridCenter, imagePage, originForCenter, rotatedExtent, tileCenters, uprightAt, type Box, type GridPos, type Orientation, type PageSizeName } from './geometry.ts';

export type ImageKind = 'png' | 'jpg';
export type ImageInput = { bytes: Uint8Array; kind: ImageKind; width: number; height: number };

const embed = (doc: PDFDocument, img: { bytes: Uint8Array; kind: ImageKind }) => (img.kind === 'png' ? doc.embedPng(img.bytes) : doc.embedJpg(img.bytes));

/** One page per image. Margin in points. */
export async function imagesToPdf(images: ImageInput[], size: PageSizeName, orientation: Orientation, margin: number): Promise<Uint8Array> {
	const doc = await PDFDocument.create();
	for (const img of images) {
		const pic = await embed(doc, img);
		const { page, box } = imagePage(img.width, img.height, size, orientation, margin);
		doc.addPage(page).drawImage(pic, box);
	}
	return savePdf(doc);
}

/** Page box as shown by viewers (crop box) and its rotation. */
function frame(page: PDFPage) {
	const box: Box = page.getCropBox();
	const rot = normRotation(page.getRotation().angle);
	return { box, rot, ...displaySize(box.width, box.height, rot) };
}

// ---------- Text in standard fonts ----------

/** Characters a standard (WinAnsi) font can draw. */
export function encodable(font: PDFFont): Set<number> {
	return new Set(font.getCharacterSet());
}

/** Text with characters the font cannot draw replaced by "?", and the list of those characters. */
export function safeText(text: string, chars: Set<number>) {
	const lost = new Set<string>();
	let out = '';
	for (const ch of text.replace(/\r?\n/g, ' ')) {
		if (chars.has(ch.codePointAt(0)!)) out += ch;
		else {
			lost.add(ch);
			out += '?';
		}
	}
	return { text: out, lost: [...lost] };
}

// ---------- Watermark ----------

export type WatermarkOptions = {
	content: { kind: 'text'; text: string; size: number; color: string; bold: boolean } | { kind: 'image'; bytes: Uint8Array; imageKind: ImageKind; /** width as a fraction of the page width */ scale: number };
	opacity: number;
	/** degrees, counter-clockwise */
	angle: number;
	layout: GridPos | 'tile';
	/** 0-based pages; absent = all */
	pages?: number[];
	margin: number;
};

export function hexColor(hex: string) {
	const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
	const n = m ? parseInt(m[1], 16) : 0;
	return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export async function watermarkPdf(bytes: Uint8Array, opts: WatermarkOptions): Promise<{ bytes: Uint8Array; lost: string[] }> {
	const doc = await loadPdf(bytes);
	const c = opts.content;
	let font: PDFFont | null = null;
	let image: PDFImage | null = null;
	let text = '';
	let lost: string[] = [];
	if (c.kind === 'text') {
		font = await doc.embedFont(c.bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica);
		({ text, lost } = safeText(c.text, encodable(font)));
	} else image = await embed(doc, { bytes: c.bytes, kind: c.imageKind });
	const only = opts.pages ? new Set(opts.pages) : null;
	doc.getPages().forEach((page, i) => {
		if (only && !only.has(i)) return;
		const { box, rot, width: pw, height: ph } = frame(page);
		let w: number;
		let h: number;
		if (c.kind === 'text') {
			w = font!.widthOfTextAtSize(text, c.size);
			h = font!.heightAtSize(c.size, { descender: false });
		} else {
			w = pw * c.scale;
			h = (w * image!.height) / image!.width;
		}
		const ext = rotatedExtent(w, h, opts.angle);
		const centers = opts.layout === 'tile' ? tileCenters(pw, ph, ext.width, ext.height, Math.max(ext.width, ext.height) * 0.35) : [gridCenter(opts.layout, pw, ph, ext.width, ext.height, opts.margin)];
		for (const ctr of centers) {
			const o = originForCenter(ctr.x, ctr.y, w, h, opts.angle);
			const at = uprightAt({ x: o.x, y: o.y, width: w, height: h }, box, rot, opts.angle);
			if (c.kind === 'text') page.drawText(text, { x: at.x, y: at.y, size: c.size, font: font!, color: hexColor(c.color), opacity: opts.opacity, rotate: degrees(at.rotate) });
			else page.drawImage(image!, { x: at.x, y: at.y, width: w, height: h, opacity: opts.opacity, rotate: degrees(at.rotate) });
		}
	});
	return { bytes: await savePdf(doc), lost };
}

// ---------- Visual signature ----------

/** Placement as fractions of the displayed page, origin at its top-left (what the UI measures). */
export type Placement = { page: number; x: number; y: number; width: number; height: number };

export async function signPdf(bytes: Uint8Array, png: Uint8Array, placements: Placement[]): Promise<Uint8Array> {
	const doc = await loadPdf(bytes);
	const pic = await doc.embedPng(png);
	const pages = doc.getPages();
	for (const pl of placements) {
		const page = pages[pl.page];
		if (!page) continue;
		const { box, rot, width: pw, height: ph } = frame(page);
		const w = pl.width * pw;
		const h = pl.height * ph;
		// Top-left fractions → bottom-left corner in the display frame (y up).
		const rect = { x: pl.x * pw, y: ph - pl.y * ph - h, width: w, height: h };
		const at = uprightAt(rect, box, rot);
		page.drawImage(pic, { x: at.x, y: at.y, width: w, height: h, rotate: degrees(at.rotate) });
	}
	return savePdf(doc);
}
