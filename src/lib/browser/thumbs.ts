// Page thumbnails (PNG object URLs) cached per open document. Rendered without the extra rotation: the UI turns
// the picture with CSS, so rotating a page does not render it again.
import { canvasBlob, renderPage, type PdfDoc } from './pdfjs.ts';

export type Thumb = { url: string; width: number; height: number };

const cache = new WeakMap<PdfDoc, Map<string, Promise<Thumb>>>();

/** Thumbnail of page `index` (0-based) whose longest side is `size` css px (rendered at 2× for sharpness). */
export function thumb(doc: PdfDoc, index: number, size = 160): Promise<Thumb> {
	let m = cache.get(doc);
	if (!m) cache.set(doc, (m = new Map()));
	const key = `${index}:${size}`;
	let p = m.get(key);
	if (!p) {
		p = (async () => {
			const page = await doc.getPage(index + 1);
			const vp = page.getViewport({ scale: 1, rotation: page.rotate });
			const scale = (size * 2) / Math.max(vp.width, vp.height);
			const canvas = await renderPage(page, scale);
			const blob = await canvasBlob(canvas, 'image/png');
			return { url: URL.createObjectURL(blob), width: vp.width, height: vp.height };
		})();
		m.set(key, p);
	}
	return p;
}

/** Size of a w × h picture turned by `rot` degrees, fitted in a box (css px). */
export function fitRotated(w: number, h: number, rot: number, boxW: number, boxH: number) {
	const odd = Math.abs(rot / 90) % 2 === 1;
	const [rw, rh] = odd ? [h, w] : [w, h];
	const s = Math.min(boxW / rw, boxH / rh);
	// CSS size of the unrotated element (the transform turns it into the fitted box).
	return { width: w * s, height: h * s };
}
