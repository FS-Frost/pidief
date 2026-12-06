// Page range text ("1-3, 5, 8-") → groups of 0-based page indexes (pure; tested).
// Forms: "n", "a-b", "a-" (to the last page), "-b" (from the first). Separators: comma or semicolon.

export type RangeError = { kind: 'empty' } | { kind: 'syntax'; part: string } | { kind: 'outOfRange'; part: string; max: number } | { kind: 'reversed'; part: string };

export type RangeResult = { ok: true; groups: number[][] } | { ok: false; error: RangeError };

export function parseRanges(text: string, pageCount: number): RangeResult {
	const parts = text
		.split(/[,;]/)
		.map((p) => p.trim())
		.filter(Boolean);
	if (!parts.length) return { ok: false, error: { kind: 'empty' } };
	const groups: number[][] = [];
	for (const part of parts) {
		const m = /^(\d*)\s*(-?)\s*(\d*)$/.exec(part);
		if (!m || (!m[1] && !m[3]) || (!m[2] && !m[1])) return { ok: false, error: { kind: 'syntax', part } };
		const a = m[1] ? Number(m[1]) : 1;
		const b = m[2] ? (m[3] ? Number(m[3]) : pageCount) : a;
		if (a < 1 || b < 1 || a > pageCount || b > pageCount) return { ok: false, error: { kind: 'outOfRange', part, max: pageCount } };
		if (b < a) return { ok: false, error: { kind: 'reversed', part } };
		const g: number[] = [];
		for (let i = a; i <= b; i++) g.push(i - 1);
		groups.push(g);
	}
	return { ok: true, groups };
}

/** All pages of the groups, in order and without repeats (a range used as a page filter). */
export function flatPages(groups: number[][]): number[] {
	return [...new Set(groups.flat())];
}

/** Pages as a short text: [0,1,2,4] → "1-3, 5". */
export function formatPages(pages: number[]): string {
	const s = [...new Set(pages)].sort((a, b) => a - b);
	const out: string[] = [];
	for (let i = 0; i < s.length; ) {
		let j = i;
		while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
		out.push(j > i ? `${s[i] + 1}-${s[j] + 1}` : `${s[i] + 1}`);
		i = j + 1;
	}
	return out.join(', ');
}
