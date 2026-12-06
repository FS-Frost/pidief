// Page geometry shared by watermark, signature and images → PDF (pure; tested).
//
// "Display" frame = the page as a viewer shows it (after /Rotate), origin at its bottom-left, y up, in points.
// "User" frame = PDF user space of the unrotated page (where pdf-lib draws).
// Viewers turn the page clockwise by /Rotate, so to look upright, content is drawn turned counter-clockwise by the
// same angle (pdf-lib `rotate` is counter-clockwise).

export type Rotation = 0 | 90 | 180 | 270;
export type Box = { x: number; y: number; width: number; height: number };

/** Displayed size of a page whose unrotated box is w × h. */
export function displaySize(w: number, h: number, rot: Rotation) {
	return rot === 90 || rot === 270 ? { width: h, height: w } : { width: w, height: h };
}

/** Display point → user point. `box` = the page's media/crop box in user space. */
export function displayToUser(dx: number, dy: number, box: Box, rot: Rotation) {
	const { x, y, width: W, height: H } = box;
	switch (rot) {
		case 90:
			return { x: x + W - dy, y: y + dx };
		case 180:
			return { x: x + W - dx, y: y + H - dy };
		case 270:
			return { x: x + dy, y: y + H - dx };
		default:
			return { x: x + dx, y: y + dy };
	}
}

/**
 * Where to draw something so it looks upright at `rect` (display frame, origin = its bottom-left corner):
 * the user-space anchor (its own bottom-left) and the counter-clockwise rotation, in degrees, for pdf-lib.
 */
export function uprightAt(rect: Box, box: Box, rot: Rotation, angle = 0) {
	const p = displayToUser(rect.x, rect.y, box, rot);
	return { x: p.x, y: p.y, width: rect.width, height: rect.height, rotate: rot + angle };
}

/**
 * Bottom-left corner (display frame) of a w × h item turned `angle` degrees counter-clockwise around its own
 * bottom-left so that its center lands on (cx, cy).
 */
export function originForCenter(cx: number, cy: number, w: number, h: number, angle: number) {
	const a = (angle * Math.PI) / 180;
	const hx = w / 2;
	const hy = h / 2;
	return { x: cx - (hx * Math.cos(a) - hy * Math.sin(a)), y: cy - (hx * Math.sin(a) + hy * Math.cos(a)) };
}

/** Bounding box size of a w × h rectangle turned by `angle` degrees. */
export function rotatedExtent(w: number, h: number, angle: number) {
	const a = (angle * Math.PI) / 180;
	const c = Math.abs(Math.cos(a));
	const s = Math.abs(Math.sin(a));
	return { width: w * c + h * s, height: w * s + h * c };
}

export type GridPos = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br';
export const GRID: GridPos[] = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];

/** Center of an item whose bounding box is bw × bh placed at a 3×3 grid position on a pw × ph page with a margin. */
export function gridCenter(pos: GridPos, pw: number, ph: number, bw: number, bh: number, margin: number) {
	const col = pos[1] === 'l' ? 0 : pos[1] === 'c' ? 1 : 2;
	const row = pos[0] === 't' ? 0 : pos[0] === 'm' ? 1 : 2;
	const cx = col === 0 ? margin + bw / 2 : col === 1 ? pw / 2 : pw - margin - bw / 2;
	const cy = row === 0 ? ph - margin - bh / 2 : row === 1 ? ph / 2 : margin + bh / 2;
	return { x: cx, y: cy };
}

/** Centers of a tiled pattern of bw × bh boxes with a gap, covering the page (offset rows like a brick wall). */
export function tileCenters(pw: number, ph: number, bw: number, bh: number, gap: number) {
	const sx = Math.max(bw + gap, 24);
	const sy = Math.max(bh + gap, 24);
	const out: { x: number; y: number }[] = [];
	let row = 0;
	for (let y = sy / 2; y < ph + sy / 2; y += sy, row++) for (let x = row % 2 ? 0 : sx / 2; x < pw + sx / 2; x += sx) out.push({ x, y });
	return out;
}

export const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792] } as const;
export type PageSizeName = keyof typeof PAGE_SIZES | 'fit';
export type Orientation = 'auto' | 'portrait' | 'landscape';

/**
 * Images → PDF page layout: page size and the image box (points). `fit` = page of the image size (1 px = 0.75 pt,
 * i.e. 96 DPI) plus margins. `auto` orientation follows the image's shape.
 */
export function imagePage(imgW: number, imgH: number, size: PageSizeName, orientation: Orientation, margin: number) {
	if (size === 'fit') {
		const w = imgW * 0.75;
		const h = imgH * 0.75;
		return { page: [w + margin * 2, h + margin * 2] as [number, number], box: { x: margin, y: margin, width: w, height: h } };
	}
	let [pw, ph]: number[] = [...PAGE_SIZES[size]];
	const landscape = orientation === 'landscape' || (orientation === 'auto' && imgW > imgH);
	if (landscape) [pw, ph] = [ph, pw];
	const aw = Math.max(1, pw - margin * 2);
	const ah = Math.max(1, ph - margin * 2);
	const s = Math.min(aw / imgW, ah / imgH);
	const w = imgW * s;
	const h = imgH * s;
	return { page: [pw, ph] as [number, number], box: { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h } };
}

export const MM = 72 / 25.4;
