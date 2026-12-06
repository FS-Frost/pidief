// Compression by recompressing embedded images (pure; the image codec is injected so tests run without a DOM).
// Handled images: JPEG (DCTDecode) in gray/RGB, and 8-bit gray/RGB Flate images without predictors. Everything else
// (CMYK, masks, JPX, JBIG2, indexed colors, /Decode arrays…) is left as is. An image is replaced only if the new one
// is smaller. The file is saved with object streams; if the result is not smaller the original is returned.
import { PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef, type PDFObject } from 'pdf-lib';
import { inflateSync, unzlibSync } from 'fflate';
import { loadPdf, savePdf } from './load.ts';

export type Level = 'low' | 'medium';

/** Max image side in px and JPEG quality per level. */
export const LEVELS: Record<Level, { maxSide: number; quality: number }> = {
	low: { maxSide: 2400, quality: 0.82 },
	medium: { maxSide: 1600, quality: 0.65 }
};

export type SourceImage =
	| { kind: 'jpeg'; bytes: Uint8Array; width: number; height: number; gray: boolean }
	| { kind: 'raw'; pixels: Uint8Array; width: number; height: number; gray: boolean };

/** Codec: re-encodes an image as JPEG no larger than maxSide; null = could not. */
export type Encoder = (img: SourceImage, maxSide: number, quality: number) => Promise<{ bytes: Uint8Array; width: number; height: number; gray: boolean } | null>;

export type CompressResult = { bytes: Uint8Array; before: number; after: number; images: number; replaced: number; unchanged: boolean };

const name = (d: PDFDict, key: string) => {
	const v = d.lookup(PDFName.of(key));
	return v instanceof PDFName ? v.asString() : v instanceof PDFArray && v.size() === 1 ? (v.lookup(0) as PDFObject).toString() : undefined;
};
const num = (d: PDFDict, key: string) => {
	const v = d.lookup(PDFName.of(key));
	return v instanceof PDFNumber ? v.asNumber() : undefined;
};

/** Gray or RGB color space, following ICCBased /N; null = other. */
function colorKind(d: PDFDict): 'gray' | 'rgb' | null {
	const cs = d.lookup(PDFName.of('ColorSpace'));
	if (cs instanceof PDFName) return cs.asString() === '/DeviceGray' ? 'gray' : cs.asString() === '/DeviceRGB' ? 'rgb' : null;
	if (cs instanceof PDFArray && cs.size() === 2 && (cs.lookup(0) as PDFObject).toString() === '/ICCBased') {
		const icc = cs.lookup(1);
		const n = icc instanceof PDFRawStream ? num(icc.dict, 'N') : undefined;
		return n === 1 ? 'gray' : n === 3 ? 'rgb' : null;
	}
	return null;
}

/** What the codec gets for an image XObject, or null when it is not one we handle. */
export function sourceOf(stream: PDFRawStream): SourceImage | null {
	const d = stream.dict;
	if (name(d, 'Subtype') !== '/Image') return null;
	if (d.has(PDFName.of('ImageMask')) || d.has(PDFName.of('Decode')) || d.has(PDFName.of('Mask'))) return null;
	const width = num(d, 'Width');
	const height = num(d, 'Height');
	const color = colorKind(d);
	if (!width || !height || !color || num(d, 'BitsPerComponent') !== 8) return null;
	const filter = name(d, 'Filter');
	const gray = color === 'gray';
	if (filter === '/DCTDecode') return { kind: 'jpeg', bytes: stream.contents, width, height, gray };
	if (filter === '/FlateDecode' && !d.has(PDFName.of('DecodeParms'))) {
		let pixels: Uint8Array;
		try {
			pixels = unzlibSync(stream.contents);
		} catch {
			// Some writers omit the zlib header: try raw deflate.
			try {
				pixels = inflateSync(stream.contents);
			} catch {
				return null;
			}
		}
		if (pixels.length < width * height * (gray ? 1 : 3)) return null;
		return { kind: 'raw', pixels, width, height, gray };
	}
	return null;
}

export async function compressPdf(bytes: Uint8Array, level: Level, encode: Encoder, onProgress?: (done: number, total: number) => void): Promise<CompressResult> {
	const doc = await loadPdf(bytes);
	const { maxSide, quality } = LEVELS[level];
	const targets: [PDFRef, PDFRawStream, SourceImage][] = [];
	for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
		if (!(obj instanceof PDFRawStream)) continue;
		const src = sourceOf(obj);
		if (src) targets.push([ref, obj, src]);
	}
	let replaced = 0;
	for (let i = 0; i < targets.length; i++) {
		const [ref, stream, src] = targets[i];
		onProgress?.(i, targets.length);
		const enc = await encode(src, maxSide, quality).catch(() => null);
		if (!enc || enc.bytes.length >= stream.contents.length) continue;
		const dict = stream.dict.clone(doc.context);
		dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
		dict.delete(PDFName.of('DecodeParms'));
		dict.set(PDFName.of('Width'), PDFNumber.of(enc.width));
		dict.set(PDFName.of('Height'), PDFNumber.of(enc.height));
		dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
		dict.set(PDFName.of('ColorSpace'), PDFName.of(enc.gray ? 'DeviceGray' : 'DeviceRGB'));
		dict.set(PDFName.of('Length'), PDFNumber.of(enc.bytes.length));
		doc.context.assign(ref, PDFRawStream.of(dict, enc.bytes));
		replaced++;
	}
	onProgress?.(targets.length, targets.length);
	const out = await savePdf(doc);
	const smaller = out.length < bytes.length;
	return { bytes: smaller ? out : bytes, before: bytes.length, after: smaller ? out.length : bytes.length, images: targets.length, replaced, unchanged: !smaller };
}

/** Target size of an image so that its longest side is at most maxSide (never upscaled). */
export function fitSide(width: number, height: number, maxSide: number) {
	const s = Math.min(1, maxSide / Math.max(width, height));
	return { width: Math.max(1, Math.round(width * s)), height: Math.max(1, Math.round(height * s)) };
}
