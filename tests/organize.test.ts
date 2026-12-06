import { describe, expect, test } from 'bun:test';
import { PDFDocument } from 'pdf-lib';
import { flatPages, formatPages, parseRanges } from '../src/lib/pdf/ranges.ts';
import { mergePdfs, rotatePdf, splitPdf } from '../src/lib/pdf/organize.ts';
import { loadPdf, looksLikePdf, normRotation, PdfError } from '../src/lib/pdf/load.ts';
import { makePdf, widths } from './helpers.ts';

describe('ranges', () => {
	test('forms', () => {
		expect(parseRanges('1-3, 5, 8-', 10)).toEqual({ ok: true, groups: [[0, 1, 2], [4], [7, 8, 9]] });
		expect(parseRanges('-2; 4', 5)).toEqual({ ok: true, groups: [[0, 1], [3]] });
		expect(parseRanges(' 2 - 2 ', 3)).toEqual({ ok: true, groups: [[1]] });
	});
	test('errors', () => {
		expect(parseRanges('  ', 3)).toEqual({ ok: false, error: { kind: 'empty' } });
		expect(parseRanges('a', 3)).toEqual({ ok: false, error: { kind: 'syntax', part: 'a' } });
		expect(parseRanges('-', 3)).toEqual({ ok: false, error: { kind: 'syntax', part: '-' } });
		expect(parseRanges('4', 3)).toEqual({ ok: false, error: { kind: 'outOfRange', part: '4', max: 3 } });
		expect(parseRanges('0', 3)).toEqual({ ok: false, error: { kind: 'outOfRange', part: '0', max: 3 } });
		expect(parseRanges('3-1', 3)).toEqual({ ok: false, error: { kind: 'reversed', part: '3-1' } });
	});
	test('flat and format', () => {
		expect(flatPages([[0, 1], [1, 2]])).toEqual([0, 1, 2]);
		expect(formatPages([4, 0, 1, 2, 7])).toBe('1-3, 5, 8');
		expect(formatPages([])).toBe('');
	});
});

describe('load', () => {
	test('not a pdf', async () => {
		expect(looksLikePdf(new TextEncoder().encode('hello'))).toBe(false);
		await expect(loadPdf(new TextEncoder().encode('hello'))).rejects.toBeInstanceOf(PdfError);
	});
	test('broken pdf', async () => {
		const err = await loadPdf(new TextEncoder().encode('%PDF-1.7 garbage')).catch((e) => e);
		expect(err).toBeInstanceOf(PdfError);
	});
	test('normRotation', () => {
		expect([0, 90, 180, 270, 360, -90, 450].map(normRotation)).toEqual([0, 90, 180, 270, 0, 270, 90]);
	});
});

describe('organize', () => {
	test('merge with page selection and order', async () => {
		const a = await makePdf(3);
		const b = await makePdf(2);
		const out = await mergePdfs([{ bytes: b, pages: [1] }, { bytes: a }]);
		expect(await widths(out)).toEqual([201, 200, 201, 202]);
	});
	test('split into ranges', async () => {
		const a = await makePdf(5);
		const parts = await splitPdf(a, [[0, 1], [4], [2, 3]]);
		expect(parts.length).toBe(3);
		expect(await widths(parts[0])).toEqual([200, 201]);
		expect(await widths(parts[1])).toEqual([204]);
		expect(await widths(parts[2])).toEqual([202, 203]);
	});
	test('rotate adds to existing rotation', async () => {
		const a = await makePdf(3, { rotate: [0, 90, 0] });
		const out = await rotatePdf(a, [90, 270, 0]);
		const doc = await PDFDocument.load(out);
		expect(doc.getPages().map((p) => p.getRotation().angle)).toEqual([90, 0, 0]);
	});
});
