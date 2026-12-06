import { describe, expect, test } from 'bun:test';
import { fileURLToPath } from 'node:url';
import createModule from '@neslinesli93/qpdf-wasm';
import { PDFDocument } from 'pdf-lib';
import { ALL_ALLOWED, decrypt, encrypt, inspect, type QpdfFactory } from '../src/lib/pdf/qpdf-core.ts';
import { loadPdf, PdfError } from '../src/lib/pdf/load.ts';
import { makePdf } from './helpers.ts';

const factory = createModule as unknown as QpdfFactory;
const wasm = fileURLToPath(import.meta.resolve('@neslinesli93/qpdf-wasm/dist/qpdf.wasm'));

describe('qpdf', () => {
	test('protect, inspect, unlock with password', async () => {
		const src = await makePdf(2);
		expect(await inspect(factory, wasm, src)).toBe('none');
		const enc = await encrypt(factory, wasm, src, 'abc', 'owner', ALL_ALLOWED);
		if (!enc.ok) throw new Error(enc.error);
		expect(await inspect(factory, wasm, enc.bytes)).toBe('user');
		const err = await loadPdf(enc.bytes).catch((e) => e);
		expect(err).toBeInstanceOf(PdfError);
		expect((err as PdfError).kind).toBe('encrypted');
		expect(await decrypt(factory, wasm, enc.bytes, 'wrong')).toEqual({ ok: false, error: 'password' });
		expect(await decrypt(factory, wasm, enc.bytes)).toEqual({ ok: false, error: 'password' });
		const dec = await decrypt(factory, wasm, enc.bytes, 'abc');
		if (!dec.ok) throw new Error(dec.error);
		expect((await PDFDocument.load(dec.bytes)).getPageCount()).toBe(2);
		expect(await inspect(factory, wasm, dec.bytes)).toBe('none');
	});
	test('restrictions only: unlocked without a password', async () => {
		const src = await makePdf(1);
		const enc = await encrypt(factory, wasm, src, '', 'owner', { print: 'none', modify: false, extract: false });
		if (!enc.ok) throw new Error(enc.error);
		expect(await inspect(factory, wasm, enc.bytes)).toBe('owner');
		const dec = await decrypt(factory, wasm, enc.bytes);
		expect(dec.ok).toBe(true);
	});
	test('errors', async () => {
		const src = await makePdf(1);
		expect(await decrypt(factory, wasm, src)).toEqual({ ok: false, error: 'notEncrypted' });
		expect(await encrypt(factory, wasm, src, '', '', ALL_ALLOWED)).toEqual({ ok: false, error: 'empty' });
		const enc = await encrypt(factory, wasm, src, 'a', '', ALL_ALLOWED);
		if (!enc.ok) throw new Error(enc.error);
		expect(await encrypt(factory, wasm, enc.bytes, 'b', '', ALL_ALLOWED)).toEqual({ ok: false, error: 'encrypted' });
		expect(await inspect(factory, wasm, new TextEncoder().encode('not a pdf at all'))).toBe('invalid');
	});
});
