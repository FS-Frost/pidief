// Per-tool presentation: icon and category color class (UI only).
import type { IconName } from '../components/Icon.svelte';
import { CATEGORY, type ToolId } from './registry.ts';

export const TOOL_ICON: Record<ToolId, IconName> = {
	merge: 'merge',
	split: 'split',
	rotate: 'rotate',
	compress: 'compress',
	pdfToWord: 'word',
	pdfToImages: 'images',
	imagesToPdf: 'imagesToPdf',
	sign: 'signature',
	watermark: 'watermark',
	unlock: 'unlock',
	protect: 'lock'
};

/** Text color class of the tool's category (classes written in full so Tailwind finds them). */
const COLOR = { organize: 'text-organize', optimize: 'text-optimize', convert: 'text-convert', edit: 'text-edit', security: 'text-security' } as const;
export const toolColor = (id: ToolId) => COLOR[CATEGORY[id]];
