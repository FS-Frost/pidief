// Reading picked files and naming outputs.
import { PdfError } from '../pdf/load.ts';
import type { ImageInput } from '../pdf/stamp.ts';

export const readBytes = async (file: Blob) => new Uint8Array(await file.arrayBuffer());

/** "report.final.pdf" → "report.final". */
export const stem = (name: string) => name.replace(/\.[^.]+$/, '') || name;

/** "report" + "merged" + "pdf" → "report-merged.pdf". */
export const outName = (base: string, suffix: string, ext: string) => `${stem(base)}-${suffix}.${ext}`;

export const isPdfName = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
export const isImageName = (f: File) => /^image\/(png|jpeg|webp)$/.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name);

/** Warn above this size: pdf-lib and pdf.js keep the whole file (and copies) in memory. */
export const BIG_FILE = 200 * 1024 * 1024;

/** Kind of an image from its first bytes (the extension can lie). */
export function sniffImage(b: Uint8Array): 'png' | 'jpg' | 'webp' | null {
	if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
	if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
	if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
	return null;
}

/**
 * Image file → bytes pdf-lib can embed (PNG or JPEG) and its pixel size. WebP (and anything pdf-lib cannot embed) is
 * turned into PNG through a canvas. EXIF orientation is applied by the browser when decoding.
 */
export async function readImage(file: Blob): Promise<ImageInput> {
	const bytes = await readBytes(file);
	const kind = sniffImage(bytes);
	if (!kind) throw new PdfError('notPdf', 'not an image');
	const bmp = await createImageBitmap(new Blob([bytes as BlobPart]), { imageOrientation: 'from-image' });
	try {
		if (kind === 'webp' || kind === 'jpg') {
			// JPEGs with an EXIF rotation would be embedded sideways: re-encode those through the canvas too.
			if (kind === 'jpg' && !exifRotated(bytes)) return { bytes, kind: 'jpg', width: bmp.width, height: bmp.height };
			const canvas = new OffscreenCanvas(bmp.width, bmp.height);
			canvas.getContext('2d')!.drawImage(bmp, 0, 0);
			const out = await canvas.convertToBlob(kind === 'jpg' ? { type: 'image/jpeg', quality: 0.92 } : { type: 'image/png' });
			return { bytes: await readBytes(out), kind: kind === 'jpg' ? 'jpg' : 'png', width: bmp.width, height: bmp.height };
		}
		return { bytes, kind: 'png', width: bmp.width, height: bmp.height };
	} finally {
		bmp.close();
	}
}

/** True when a JPEG has an EXIF orientation other than 1 (normal). */
export function exifRotated(b: Uint8Array): boolean {
	let i = 2;
	while (i + 4 < b.length && b[i] === 0xff) {
		const marker = b[i + 1];
		const len = (b[i + 2] << 8) | b[i + 3];
		if (marker === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66) {
			const t = i + 10;
			const le = b[t] === 0x49;
			const u16 = (p: number) => (le ? b[p] | (b[p + 1] << 8) : (b[p] << 8) | b[p + 1]);
			const u32 = (p: number) => (le ? b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24) : (b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
			const ifd = t + u32(t + 4);
			const n = u16(ifd);
			for (let k = 0; k < n; k++) {
				const e = ifd + 2 + k * 12;
				if (u16(e) === 0x0112) return u16(e + 8) !== 1;
			}
			return false;
		}
		if (marker === 0xda) break;
		i += 2 + len;
	}
	return false;
}
