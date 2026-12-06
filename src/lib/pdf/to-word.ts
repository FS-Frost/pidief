// PDF → Word: text items of each page (from pdf.js) → paragraphs and headings → .docx (pure; tested).
// Flowing text, not layout: lines are grouped by baseline, paragraphs by vertical gaps and size changes, headings by
// font size relative to the body size. Bold/italic come from the font name. Images are placed by position.
import { AlignmentType, Document, HeadingLevel, ImageRun, PageBreak, Packer, Paragraph, TextRun } from 'docx';

/** A text item in the display frame (y up, baseline), points. */
export type TextItem = { str: string; x: number; y: number; width: number; size: number; font: string };
export type PageImage = { png: Uint8Array; x: number; y: number; width: number; height: number };
export type PageInput = { width: number; height: number; items: TextItem[]; images: PageImage[] };

export type Run = { text: string; bold: boolean; italic: boolean };
export type Block = { type: 'p' | 'h1' | 'h2' | 'h3'; runs: Run[]; center: boolean } | { type: 'img'; png: Uint8Array; width: number; height: number } | { type: 'pageBreak' };

export const isBold = (font: string) => /bold|black|heavy|semibold|demi/i.test(font);
export const isItalic = (font: string) => /italic|oblique/i.test(font);

type Line = { y: number; size: number; x0: number; x1: number; runs: Run[]; text: string };

const pushRun = (runs: Run[], r: Run) => {
	const last = runs[runs.length - 1];
	if (last && last.bold === r.bold && last.italic === r.italic) last.text += r.text;
	else if (r.text) runs.push({ ...r });
};

/** Items → lines (top to bottom), joining words with a space when the horizontal gap is wide enough. */
export function toLines(items: TextItem[]): Line[] {
	const sorted = items.filter((i) => i.str.length && i.size > 0).sort((a, b) => b.y - a.y || a.x - b.x);
	const groups: TextItem[][] = [];
	for (const it of sorted) {
		const g = groups[groups.length - 1];
		if (g && Math.abs(g[0].y - it.y) <= Math.max(g[0].size, it.size) * 0.45) g.push(it);
		else groups.push([it]);
	}
	return groups.map((g) => {
		g.sort((a, b) => a.x - b.x);
		const runs: Run[] = [];
		let prevEnd: number | null = null;
		let text = '';
		for (const it of g) {
			let s = it.str;
			if (prevEnd !== null && it.x - prevEnd > it.size * 0.2 && !/\s$/.test(text) && !/^\s/.test(s)) s = ' ' + s;
			text += s;
			pushRun(runs, { text: s, bold: isBold(it.font), italic: isItalic(it.font) });
			prevEnd = it.x + it.width;
		}
		const size = Math.max(...g.map((i) => i.size));
		return { y: g[0].y, size, x0: g[0].x, x1: g[g.length - 1].x + g[g.length - 1].width, runs, text };
	});
}

/** Most common font size, weighted by characters (the body text size). */
export function bodySize(pages: PageInput[]): number {
	const count = new Map<number, number>();
	for (const p of pages) for (const it of p.items) count.set(Math.round(it.size), (count.get(Math.round(it.size)) ?? 0) + it.str.trim().length);
	let best = 11;
	let n = -1;
	for (const [s, c] of count) if (c > n) [best, n] = [s, c];
	return best;
}

const BULLET = /^\s*([•·▪◦‣\-–*]|\d{1,3}[.)]|[a-z][.)])\s/i;

export function headingOf(size: number, body: number, chars: number): 'p' | 'h1' | 'h2' | 'h3' {
	if (chars > 200) return 'p';
	const r = size / body;
	return r >= 1.6 ? 'h1' : r >= 1.3 ? 'h2' : r >= 1.12 ? 'h3' : 'p';
}

/** Lines of one page → paragraph blocks (with their top y, for ordering with images). */
export function toParagraphs(lines: Line[], body: number, pageWidth: number): { y: number; block: Block }[] {
	const out: { y: number; block: Block & { type: 'p' | 'h1' | 'h2' | 'h3' }; size: number; last: Line }[] = [];
	for (const ln of lines) {
		const cur = out[out.length - 1];
		const gap = cur ? cur.last.y - ln.y : Infinity;
		const join = cur && gap <= Math.max(cur.last.size, ln.size) * 1.65 && Math.abs(cur.size - ln.size) < 1.5 && !BULLET.test(ln.text);
		if (join) {
			const runs = cur.block.runs;
			const last = runs[runs.length - 1];
			// Hyphenated word at the end of the line, continued in lowercase: join without the hyphen.
			if (last && /[a-záéíóúñü]-$/i.test(last.text) && /^[a-záéíóúñü]/.test(ln.text)) last.text = last.text.slice(0, -1);
			else if (last && !/\s$/.test(last.text)) pushRun(runs, { text: ' ', bold: last.bold, italic: last.italic });
			for (const r of ln.runs) pushRun(runs, r);
			cur.last = ln;
		} else {
			const center = Math.abs((ln.x0 + ln.x1) / 2 - pageWidth / 2) < pageWidth * 0.04 && ln.x0 > pageWidth * 0.2;
			out.push({ y: ln.y + ln.size, block: { type: 'p', runs: ln.runs.map((r) => ({ ...r })), center }, size: ln.size, last: ln });
		}
	}
	for (const o of out) {
		const chars = o.block.runs.reduce((n, r) => n + r.text.length, 0);
		o.block.type = headingOf(o.size, body, chars);
		for (const r of o.block.runs) r.text = r.text.replace(/\s+/g, ' ');
		const first = o.block.runs[0];
		if (first) first.text = first.text.trimStart();
		const lastRun = o.block.runs[o.block.runs.length - 1];
		if (lastRun) lastRun.text = lastRun.text.trimEnd();
	}
	return out.filter((o) => o.block.runs.some((r) => r.text.trim())).map((o) => ({ y: o.y, block: o.block }));
}

/** All pages → blocks in reading order, a page break between pages. */
export function toBlocks(pages: PageInput[]): Block[] {
	const body = bodySize(pages);
	const blocks: Block[] = [];
	pages.forEach((p, i) => {
		if (i > 0) blocks.push({ type: 'pageBreak' });
		const items: { y: number; block: Block }[] = [
			...toParagraphs(toLines(p.items), body, p.width),
			...p.images.map((im) => ({ y: im.y + im.height, block: { type: 'img' as const, png: im.png, width: im.width, height: im.height } }))
		];
		items.sort((a, b) => b.y - a.y);
		for (const it of items) blocks.push(it.block);
	});
	return blocks;
}

const HEADING = { h1: HeadingLevel.HEADING_1, h2: HeadingLevel.HEADING_2, h3: HeadingLevel.HEADING_3 } as const;
/** Max picture width: 6.5 in at 96 px/in. */
const MAX_IMG_PX = 624;

export async function blocksToDocx(blocks: Block[], title: string): Promise<Uint8Array> {
	const children: Paragraph[] = [];
	for (const b of blocks) {
		if (b.type === 'pageBreak') children.push(new Paragraph({ children: [new PageBreak()] }));
		else if (b.type === 'img') {
			let w = (b.width * 96) / 72;
			let h = (b.height * 96) / 72;
			if (w > MAX_IMG_PX) [w, h] = [MAX_IMG_PX, (h * MAX_IMG_PX) / w];
			children.push(new Paragraph({ children: [new ImageRun({ type: 'png', data: b.png, transformation: { width: Math.round(w), height: Math.round(h) } })] }));
		} else {
			const runs = b.runs.map((r) => new TextRun({ text: r.text, bold: r.bold || undefined, italics: r.italic || undefined }));
			children.push(new Paragraph({ children: runs, heading: b.type === 'p' ? undefined : HEADING[b.type], alignment: b.center ? AlignmentType.CENTER : undefined }));
		}
	}
	const doc = new Document({ creator: 'Pidief', title, sections: [{ children }] });
	return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
}
