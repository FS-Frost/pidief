import { describe, expect, test } from 'bun:test';
import { unzipSync, strFromU8 } from 'fflate';
import { PDFDocument, PDFRawStream, PDFName } from 'pdf-lib';
import { compressPdf, fitSide, sourceOf, type Encoder } from '../src/lib/pdf/compress.ts';
import { blocksToDocx, bodySize, headingOf, isBold, isItalic, toBlocks, toLines, toParagraphs, type TextItem } from '../src/lib/pdf/to-word.ts';
import { makePdf, pdfWithRawImage, PNG_1PX } from './helpers.ts';

const it = (str: string, x: number, y: number, size = 11, font = 'Helvetica'): TextItem => ({ str, x, y, width: str.length * size * 0.5, size, font });

describe('pdf → word layout', () => {
	test('font styles', () => {
		expect(isBold('ABCDEF+Arial-BoldMT')).toBe(true);
		expect(isItalic('Times-Italic')).toBe(true);
		expect(isBold('Helvetica')).toBe(false);
	});
	test('lines group by baseline and add spaces at gaps', () => {
		const lines = toLines([it('world', 60, 700), it('Hello', 20, 700.5), it('Next', 20, 680)]);
		expect(lines.map((l) => l.text)).toEqual(['Hello world', 'Next']);
	});
	test('paragraphs, hyphen join and bullets', () => {
		const lines = toLines([it('This is a para-', 20, 700), it('graph that goes on.', 20, 687), it('Second paragraph.', 20, 650), it('• item one', 20, 637)]);
		const ps = toParagraphs(lines, 11, 600).map((p) => (p.block.type === 'img' || p.block.type === 'pageBreak' ? '' : p.block.runs.map((r) => r.text).join('')));
		expect(ps).toEqual(['This is a paragraph that goes on.', 'Second paragraph.', '• item one']);
	});
	test('headings by relative size', () => {
		expect(headingOf(20, 11, 10)).toBe('h1');
		expect(headingOf(15, 11, 10)).toBe('h2');
		expect(headingOf(12.5, 11, 10)).toBe('h3');
		expect(headingOf(11, 11, 10)).toBe('p');
		expect(headingOf(20, 11, 500)).toBe('p');
	});
	test('body size by characters', () => {
		expect(bodySize([{ width: 600, height: 800, images: [], items: [it('Title', 0, 0, 24), it('lots of body text here', 0, 0, 11)] }])).toBe(11);
	});
	test('blocks with images and page breaks', () => {
		const blocks = toBlocks([
			{ width: 600, height: 800, items: [it('Big Title', 20, 750, 22), it('Body text.', 20, 600)], images: [{ png: PNG_1PX, x: 20, y: 650, width: 100, height: 50 }] },
			{ width: 600, height: 800, items: [it('More.', 20, 700)], images: [] }
		]);
		expect(blocks.map((b) => b.type)).toEqual(['h1', 'img', 'p', 'pageBreak', 'p']);
	});
	test('docx contains the text and the picture', async () => {
		const blocks = toBlocks([{ width: 600, height: 800, items: [it('Título', 20, 750, 22, 'Arial-Bold'), it('Cuerpo con ñ.', 20, 600)], images: [{ png: PNG_1PX, x: 20, y: 650, width: 100, height: 50 }] }]);
		const docx = await blocksToDocx(blocks, 'test');
		const files = unzipSync(docx);
		const xml = strFromU8(files['word/document.xml']);
		expect(xml).toContain('Título');
		expect(xml).toContain('Cuerpo con ñ.');
		expect(xml).toContain('Heading1');
		expect(Object.keys(files).some((k) => k.startsWith('word/media/'))).toBe(true);
	});
});

describe('compress', () => {
	test('fitSide never upscales', () => {
		expect(fitSide(4000, 2000, 1600)).toEqual({ width: 1600, height: 800 });
		expect(fitSide(100, 50, 1600)).toEqual({ width: 100, height: 50 });
	});
	test('finds flate RGB images and replaces them when smaller', async () => {
		const src = await pdfWithRawImage(300, 200);
		const seen: string[] = [];
		const fake: Encoder = async (img, maxSide) => {
			seen.push(`${img.kind}:${img.width}x${img.height}:${maxSide}`);
			return { bytes: new Uint8Array(100), width: 150, height: 100, gray: false };
		};
		const r = await compressPdf(src, 'medium', fake);
		expect(seen).toEqual(['raw:300x200:1600']);
		expect(r.images).toBe(1);
		expect(r.replaced).toBe(1);
		expect(r.unchanged).toBe(false);
		expect(r.after).toBeLessThan(r.before);
		const doc = await PDFDocument.load(r.bytes);
		const imgs = doc.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && sourceOf(o) !== null);
		expect(imgs.length).toBe(1);
		const d = (imgs[0][1] as PDFRawStream).dict;
		expect(d.get(PDFName.of('Filter'))?.toString()).toBe('/DCTDecode');
		expect(d.get(PDFName.of('Width'))?.toString()).toBe('150');
	});
	test('keeps the original when nothing gets smaller', async () => {
		const src = await makePdf(2);
		const r = await compressPdf(src, 'low', async () => null);
		expect(r.images).toBe(0);
		expect(r.bytes).toBe(src);
		expect(r.unchanged).toBe(true);
	});
	test('a bigger re-encode is not used', async () => {
		const src = await pdfWithRawImage(20, 20);
		const r = await compressPdf(src, 'low', async () => ({ bytes: new Uint8Array(1_000_000), width: 20, height: 20, gray: false }));
		expect(r.replaced).toBe(0);
	});
});
