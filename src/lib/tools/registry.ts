// Every tool and info page with one URL slug per language (pure; tested).
// Both slugs open the same page; the page rewrites the URL to the slug of the active language.
import type { Locale } from '../i18n/detect.ts';

export const TOOL_IDS = ['merge', 'split', 'rotate', 'compress', 'pdfToWord', 'pdfToImages', 'imagesToPdf', 'sign', 'watermark', 'unlock', 'protect'] as const;
export type ToolId = (typeof TOOL_IDS)[number];

export const PAGE_IDS = [...TOOL_IDS, 'about'] as const;
export type PageId = (typeof PAGE_IDS)[number];

export type Category = 'organize' | 'optimize' | 'convert' | 'edit' | 'security';

export const SLUGS: Record<PageId, Record<Locale, string>> = {
	merge: { en: 'merge', es: 'unir' },
	split: { en: 'split', es: 'separar' },
	rotate: { en: 'rotate', es: 'rotar' },
	compress: { en: 'compress', es: 'comprimir' },
	pdfToWord: { en: 'pdf-to-word', es: 'pdf-a-word' },
	pdfToImages: { en: 'pdf-to-images', es: 'pdf-a-imagenes' },
	imagesToPdf: { en: 'images-to-pdf', es: 'imagenes-a-pdf' },
	sign: { en: 'sign', es: 'firmar' },
	watermark: { en: 'watermark', es: 'marca-de-agua' },
	unlock: { en: 'unlock', es: 'desbloquear' },
	protect: { en: 'protect', es: 'proteger' },
	about: { en: 'about', es: 'acerca-de' }
};

export const CATEGORY: Record<ToolId, Category> = {
	merge: 'organize',
	split: 'organize',
	rotate: 'organize',
	compress: 'optimize',
	pdfToWord: 'convert',
	pdfToImages: 'convert',
	imagesToPdf: 'convert',
	sign: 'edit',
	watermark: 'edit',
	unlock: 'security',
	protect: 'security'
};

export const CATEGORIES: Category[] = ['organize', 'optimize', 'convert', 'edit', 'security'];

const BY_SLUG = new Map<string, { id: PageId; locale: Locale }>();
for (const id of PAGE_IDS) for (const locale of ['en', 'es'] as const) BY_SLUG.set(SLUGS[id][locale], { id, locale });

/** Page for a slug in either language (case-insensitive), or null. */
export function fromSlug(slug: string): { id: PageId; locale: Locale } | null {
	return BY_SLUG.get(slug.toLowerCase()) ?? null;
}

/** App-absolute path of a page in a language: '/unir'. */
export function pathOf(id: PageId, locale: Locale) {
	return `/${SLUGS[id][locale]}`;
}

export const isTool = (id: PageId): id is ToolId => id !== 'about';
