// pdf.js → PageInput for PDF → Word: text items in the display frame (y up) and images with their boxes.
import type { PDFPageProxy } from 'pdfjs-dist';
import type { PageImage, PageInput, TextItem } from '../pdf/to-word.ts';
import { pdfjs, type PdfDoc } from './pdfjs.ts';
import { readBytes } from './files.ts';

type Matrix = [number, number, number, number, number, number];
const mul = (m: Matrix, n: Matrix): Matrix => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const apply = (m: Matrix, x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

type ImgObj = { width: number; height: number; data?: Uint8ClampedArray | Uint8Array; kind?: number; bitmap?: ImageBitmap };

function objGet(page: PDFPageProxy, id: string): Promise<ImgObj | null> {
	const store = id.startsWith('g_') ? page.commonObjs : page.objs;
	return new Promise((resolve) => {
		try {
			store.get(id, (o: unknown) => resolve((o as ImgObj) ?? null));
		} catch {
			resolve(null);
		}
		setTimeout(() => resolve(null), 5000);
	});
}

/** pdf.js decoded image → PNG bytes. kind 1 = 1 bit gray, 2 = RGB, 3 = RGBA. */
async function toPng(img: ImgObj): Promise<Uint8Array | null> {
	const { width, height } = img;
	if (!width || !height) return null;
	const canvas = new OffscreenCanvas(width, height);
	const ctx = canvas.getContext('2d')!;
	if (img.bitmap) ctx.drawImage(img.bitmap, 0, 0);
	else if (img.data) {
		const out = new ImageData(width, height);
		const d = img.data;
		const o = out.data;
		if (img.kind === 3) o.set(d.subarray(0, o.length));
		else if (img.kind === 2) for (let i = 0, j = 0; j < o.length; i += 3, j += 4) (o[j] = d[i]), (o[j + 1] = d[i + 1]), (o[j + 2] = d[i + 2]), (o[j + 3] = 255);
		else if (img.kind === 1) {
			const rowBytes = (width + 7) >> 3;
			for (let y = 0; y < height; y++)
				for (let x = 0; x < width; x++) {
					const v = (d[y * rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1 ? 255 : 0;
					const j = (y * width + x) * 4;
					o[j] = o[j + 1] = o[j + 2] = v;
					o[j + 3] = 255;
				}
		} else return null;
		ctx.putImageData(out, 0, 0);
	} else return null;
	return readBytes(await canvas.convertToBlob({ type: 'image/png' }));
}

const MIN_IMAGE_PT = 12;
const MAX_IMAGES_PER_PAGE = 40;

export async function extractPage(page: PDFPageProxy): Promise<PageInput> {
	const m = await pdfjs();
	const vp = page.getViewport({ scale: 1, rotation: page.rotate });
	const vt = vp.transform as Matrix;
	// Display frame: viewport pixels at scale 1, flipped so that y goes up.
	const toDisplay = (x: number, y: number) => {
		const [px, py] = apply(vt, x, y);
		return { x: px, y: vp.height - py };
	};

	const ops = await page.getOperatorList();
	const images: PageImage[] = [];
	const stack: Matrix[] = [];
	let ctm: Matrix = [1, 0, 0, 1, 0, 0];
	const O = m.OPS;
	for (let i = 0; i < ops.fnArray.length && images.length < MAX_IMAGES_PER_PAGE; i++) {
		const fn = ops.fnArray[i];
		const args = ops.argsArray[i] as unknown[];
		if (fn === O.save) stack.push(ctm);
		else if (fn === O.restore) ctm = stack.pop() ?? ctm;
		else if (fn === O.transform) ctm = mul(ctm, args as Matrix);
		else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject) {
			const corners = [toDisplay(...(apply(ctm, 0, 0) as [number, number])), toDisplay(...(apply(ctm, 1, 0) as [number, number])), toDisplay(...(apply(ctm, 0, 1) as [number, number])), toDisplay(...(apply(ctm, 1, 1) as [number, number]))];
			const xs = corners.map((c) => c.x);
			const ys = corners.map((c) => c.y);
			const box = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
			if (box.width < MIN_IMAGE_PT || box.height < MIN_IMAGE_PT) continue;
			const obj = fn === O.paintInlineImageXObject ? (args[0] as ImgObj) : await objGet(page, args[0] as string);
			const png = obj ? await toPng(obj).catch(() => null) : null;
			if (png) images.push({ png, ...box });
		}
	}

	const content = await page.getTextContent();
	const items: TextItem[] = [];
	for (const it of content.items) {
		if (!('str' in it) || !it.str) continue;
		const tr = it.transform as Matrix;
		const p = toDisplay(tr[4], tr[5]);
		const size = Math.hypot(tr[2], tr[3]) || Math.hypot(tr[0], tr[1]);
		let font = it.fontName;
		try {
			if (page.commonObjs.has(it.fontName)) font = (page.commonObjs.get(it.fontName) as { name?: string })?.name ?? font;
		} catch {
			/* font not loaded: no style */
		}
		items.push({ str: it.str, x: p.x, y: p.y, width: it.width, size, font });
	}
	return { width: vp.width, height: vp.height, items, images };
}

export async function extractAll(doc: PdfDoc, onProgress?: (i: number, n: number) => void): Promise<PageInput[]> {
	const pages: PageInput[] = [];
	for (let i = 1; i <= doc.numPages; i++) {
		onProgress?.(i, doc.numPages);
		const page = await doc.getPage(i);
		pages.push(await extractPage(page));
		page.cleanup();
	}
	return pages;
}
