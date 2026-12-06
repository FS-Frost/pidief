// Browser image codec for compression (canvas JPEG) and the "strong" level (pages rasterized to JPEG).
import { PDFDocument } from 'pdf-lib';
import { fitSide, type Encoder, type SourceImage } from '../pdf/compress.ts';
import { savePdf } from '../pdf/load.ts';
import { canvasBlob, openPdf, renderPage } from './pdfjs.ts';
import { readBytes } from './files.ts';

async function bitmapOf(img: SourceImage): Promise<ImageBitmap> {
	if (img.kind === 'jpeg') return createImageBitmap(new Blob([img.bytes as BlobPart], { type: 'image/jpeg' }));
	const { width, height, pixels, gray } = img;
	const rgba = new Uint8ClampedArray(width * height * 4);
	for (let i = 0, j = 0; i < width * height; i++, j += 4) {
		const s = gray ? i : i * 3;
		rgba[j] = pixels[s];
		rgba[j + 1] = pixels[gray ? s : s + 1];
		rgba[j + 2] = pixels[gray ? s : s + 2];
		rgba[j + 3] = 255;
	}
	return createImageBitmap(new ImageData(rgba, width, height));
}

export const canvasEncoder: Encoder = async (img, maxSide, quality) => {
	const bmp = await bitmapOf(img);
	try {
		const { width, height } = fitSide(bmp.width, bmp.height, maxSide);
		const canvas = new OffscreenCanvas(width, height);
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#fff';
		ctx.fillRect(0, 0, width, height);
		ctx.drawImage(bmp, 0, 0, width, height);
		const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
		return { bytes: await readBytes(blob), width, height, gray: false };
	} finally {
		bmp.close();
	}
};

/** Every page → a JPEG at ~110 DPI on a page of the same displayed size. Text is lost (the UI warns). */
export async function rasterizePdf(bytes: Uint8Array, onProgress?: (i: number, n: number) => void): Promise<Uint8Array> {
	const src = await openPdf(bytes);
	try {
		const out = await PDFDocument.create();
		for (let i = 1; i <= src.numPages; i++) {
			onProgress?.(i, src.numPages);
			const page = await src.getPage(i);
			const vp = page.getViewport({ scale: 1, rotation: page.rotate });
			const canvas = await renderPage(page, 110 / 72);
			const jpg = await out.embedJpg(await readBytes(await canvasBlob(canvas, 'image/jpeg', 0.6)));
			out.addPage([vp.width, vp.height]).drawImage(jpg, { x: 0, y: 0, width: vp.width, height: vp.height });
			page.cleanup();
		}
		return await savePdf(out);
	} finally {
		await src.close();
	}
}
