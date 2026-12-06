import { describe, expect, test } from 'bun:test';
import en from '../src/lib/i18n/en.ts';
import es from '../src/lib/i18n/es.ts';
import { detect, readPref, resolveLocale } from '../src/lib/i18n/detect.ts';
import { fromSlug, pathOf, PAGE_IDS, SLUGS, TOOL_IDS, CATEGORY } from '../src/lib/tools/registry.ts';

/** Every leaf (string, function, array) by path. */
function leaves(o: unknown, path = ''): Map<string, unknown> {
	const out = new Map<string, unknown>();
	if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) for (const [p, x] of leaves(v, path ? `${path}.${k}` : k)) out.set(p, x);
	else out.set(path, o);
	return out;
}

describe('i18n', () => {
	test('same keys and kinds, nothing empty', () => {
		const a = leaves(en);
		const b = leaves(es);
		expect([...b.keys()].sort()).toEqual([...a.keys()].sort());
		for (const [k, v] of a) {
			expect(typeof b.get(k)).toBe(typeof v);
			if (typeof v === 'string') expect((b.get(k) as string).trim().length, k).toBeGreaterThan(0);
			if (Array.isArray(v)) expect((b.get(k) as unknown[]).length, k).toBe(v.length);
		}
	});
	test('every tool has its texts', () => {
		for (const id of TOOL_IDS) {
			expect(en.tools[id].name).toBeTruthy();
			expect(es.tools[id].action).toBeTruthy();
		}
	});
	test('detect', () => {
		expect(detect(['es-CL', 'en'])).toBe('es');
		expect(detect(['en-US', 'fr'])).toBe('en');
		expect(detect(['ES'])).toBe('es');
		expect(readPref({ getItem: () => 'es' })).toBe('es');
		expect(readPref({ getItem: () => 'xx' })).toBe('system');
		expect(readPref(null)).toBe('system');
		expect(resolveLocale('system', ['es'])).toBe('es');
		expect(resolveLocale('en', ['es'])).toBe('en');
	});
});

describe('registry', () => {
	test('slugs are unique across both languages and URL-safe', () => {
		const all = PAGE_IDS.flatMap((id) => [SLUGS[id].en, SLUGS[id].es]);
		const distinct = new Set(PAGE_IDS.flatMap((id) => [...new Set([SLUGS[id].en, SLUGS[id].es])]));
		expect(distinct.size).toBe(new Set(all).size);
		for (const s of all) expect(s).toMatch(/^[a-z0-9-]+$/);
	});
	test('both slugs resolve to the same page', () => {
		expect(fromSlug('merge')).toEqual({ id: 'merge', locale: 'en' });
		expect(fromSlug('unir')).toEqual({ id: 'merge', locale: 'es' });
		expect(fromSlug('PDF-A-WORD')).toEqual({ id: 'pdfToWord', locale: 'es' });
		expect(fromSlug('acerca-de')?.id).toBe('about');
		expect(fromSlug('nope')).toBeNull();
		expect(pathOf('watermark', 'es')).toBe('/marca-de-agua');
		expect(pathOf('watermark', 'en')).toBe('/watermark');
	});
	test('every tool has a category', () => {
		for (const id of TOOL_IDS) expect(CATEGORY[id]).toBeTruthy();
	});
});
