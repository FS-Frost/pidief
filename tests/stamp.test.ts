import { describe, expect, test } from 'bun:test';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { displaySize, displayToUser, gridCenter, imagePage, originForCenter, rotatedExtent, tileCenters, uprightAt } from '../src/lib/pdf/geometry.ts';
import { encodable, imagesToPdf, safeText, signPdf, watermarkPdf } from '../src/lib/pdf/stamp.ts';
import { makePdf, PNG_1PX } from './helpers.ts';

const box = { x: 0, y: 0, width: 200, height: 300 };
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe('geometry', () => {
	test('display size swaps for 90/270', () => {
		expect(displaySize(200, 300, 90)).toEqual({ width: 300, height: 200 });
		expect(displaySize(200, 300, 180)).toEqual({ width: 200, height: 300 });
	});
	test('display corners map to the matching user corners', () => {
		// Display origin (bottom-left as shown) for each rotation.
		expect(displayToUser(0, 0, box, 0)).toEqual({ x: 0, y: 0 });
		expect(displayToUser(0, 0, box, 90)).toEqual({ x: 200, y: 0 });
		expect(displayToUser(0, 0, box, 180)).toEqual({ x: 200, y: 300 });
		expect(displayToUser(0, 0, box, 270)).toEqual({ x: 0, y: 300 });
		// Opposite display corner → opposite user corner.
		expect(displayToUser(300, 200, box, 90)).toEqual({ x: 0, y: 300 });
		expect(displayToUser(300, 200, box, 270)).toEqual({ x: 200, y: 0 });
	});
	test('box origin offset', () => {
		expect(displayToUser(10, 20, { x: 5, y: 7, width: 100, height: 100 }, 0)).toEqual({ x: 15, y: 27 });
	});
	test('upright rotation adds page rotation', () => {
		expect(uprightAt({ x: 0, y: 0, width: 10, height: 5 }, box, 90, 45).rotate).toBe(135);
	});
	test('origin for center', () => {
		const o = originForCenter(50, 50, 20, 10, 0);
		expect(o).toEqual({ x: 40, y: 45 });
		const r = originForCenter(50, 50, 20, 10, 90);
		near(r.x, 55);
		near(r.y, 40);
	});
	test('rotated extent', () => {
		const e = rotatedExtent(20, 10, 90);
		near(e.width, 10);
		near(e.height, 20);
	});
	test('grid and tiles', () => {
		expect(gridCenter('mc', 200, 300, 20, 10, 30)).toEqual({ x: 100, y: 150 });
		expect(gridCenter('tl', 200, 300, 20, 10, 30)).toEqual({ x: 40, y: 265 });
		expect(gridCenter('br', 200, 300, 20, 10, 30)).toEqual({ x: 160, y: 35 });
		const t = tileCenters(200, 300, 50, 20, 10);
		expect(t.length).toBeGreaterThan(10);
		expect(t.every((p) => p.x >= 0 && p.y >= 0)).toBe(true);
	});
	test('image page layout', () => {
		const fit = imagePage(400, 200, 'fit', 'auto', 10);
		expect(fit.page).toEqual([320, 170]);
		expect(fit.box).toEqual({ x: 10, y: 10, width: 300, height: 150 });
		const a4 = imagePage(400, 200, 'a4', 'auto', 0);
		expect(a4.page[0]).toBeGreaterThan(a4.page[1]); // landscape for a wide image
		near(a4.box.width, 841.89);
		const portrait = imagePage(400, 200, 'letter', 'portrait', 36);
		expect(portrait.page).toEqual([612, 792]);
		near(portrait.box.width, 540);
		near(portrait.box.x, 36);
	});
});

describe('stamp', () => {
	test('images → pdf: one page per image', async () => {
		const out = await imagesToPdf(
			[
				{ bytes: PNG_1PX, kind: 'png', width: 100, height: 50 },
				{ bytes: PNG_1PX, kind: 'png', width: 50, height: 100 }
			],
			'a4',
			'auto',
			20
		);
		const doc = await PDFDocument.load(out);
		expect(doc.getPageCount()).toBe(2);
		expect(doc.getPage(0).getWidth()).toBeGreaterThan(doc.getPage(0).getHeight());
		expect(doc.getPage(1).getWidth()).toBeLessThan(doc.getPage(1).getHeight());
	});
	test('safe text replaces non-WinAnsi characters', async () => {
		const doc = await PDFDocument.create();
		const font = await doc.embedFont(StandardFonts.Helvetica);
		const r = safeText('Año ✓ 中', encodable(font));
		expect(r.text).toBe('Año ? ?');
		expect(r.lost).toEqual(['✓', '中']);
	});
	test('watermark text on selected pages, rotated pages included', async () => {
		const src = await makePdf(3, { rotate: [0, 90, 0] });
		const { bytes, lost } = await watermarkPdf(src, {
			content: { kind: 'text', text: 'CONFIDENCIAL ✓', size: 30, color: '#ff0000', bold: true },
			opacity: 0.3,
			angle: 45,
			layout: 'mc',
			pages: [0, 1],
			margin: 20
		});
		expect(lost).toEqual(['✓']);
		const doc = await PDFDocument.load(bytes);
		expect(doc.getPageCount()).toBe(3);
		const sizes = doc.getPages().map((p) => p.node.Contents()?.toString().length ?? 0);
		expect(sizes.length).toBe(3);
		expect(bytes.length).toBeGreaterThan(src.length);
	});
	test('watermark image tiled', async () => {
		const src = await makePdf(1);
		const { bytes } = await watermarkPdf(src, { content: { kind: 'image', bytes: PNG_1PX, imageKind: 'png', scale: 0.2 }, opacity: 0.5, angle: 0, layout: 'tile', margin: 0 });
		expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
	});
	test('sign places the picture on the chosen pages', async () => {
		const src = await makePdf(2, { rotate: [0, 270] });
		const out = await signPdf(src, PNG_1PX, [
			{ page: 0, x: 0.5, y: 0.8, width: 0.3, height: 0.1 },
			{ page: 1, x: 0.1, y: 0.1, width: 0.3, height: 0.1 },
			{ page: 9, x: 0, y: 0, width: 0.1, height: 0.1 }
		]);
		const doc = await PDFDocument.load(out);
		expect(doc.getPageCount()).toBe(2);
		expect(out.length).toBeGreaterThan(src.length);
	});
});
