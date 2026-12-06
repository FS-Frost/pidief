<script lang="ts" module>
	// Stroke icons, 24×24 viewBox, drawn with currentColor (subset of mai-docs plus the tool icons).
	export const ICONS = {
		merge: 'M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3 M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3 M8 12h8 M13 9l3 3-3 3 M11 9l-3 3 3 3',
		split: 'M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M20 4 8.1 15.9 M14.5 14.5 20 20 M8.1 8.1 12 12',
		rotate: 'M21 12a9 9 0 1 1-3-6.7L21 8 M21 3v5h-5',
		rotateLeft: 'M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5',
		compress: 'M4 14h6v6 M20 10h-6V4 M14 10l7-7 M3 21l7-7',
		word: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M8 12l1.5 6 2.5-5 2.5 5 1.5-6',
		images: 'M4 5h16v14H4z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M20 15l-5-5L5 19',
		imagesToPdf: 'M3 7h11v11H3z M6.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2z M14 15l-3-3-6 6 M17 9h4 M19 7l2 2-2 2 M17 4h4v16h-4',
		signature: 'M3 17c3-3 4-9 6-9s1 7 3 7 3-4 4-4 1 3 2 3 2-1 3-1 M3 21h18',
		watermark: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
		unlock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 7.8-1.2',
		lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4 M12 15v2',
		pdf: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M8.5 13.5h1.5a1.25 1.25 0 0 1 0 2.5H8.5v-2.5zm0 2.5V18 M12.5 13.5V18h.8a1.6 1.6 0 0 0 1.6-1.6v-1.3a1.6 1.6 0 0 0-1.6-1.6z M16.5 18v-4.5h2 M16.5 15.7h1.6',
		file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5',
		upload: 'M12 16V4 M7 9l5-5 5 5 M4 20h16',
		download: 'M12 4v12 M7 11l5 5 5-5 M4 20h16',
		plus: 'M12 5v14 M5 12h14',
		x: 'M6 6l12 12 M18 6 6 18',
		check: 'M5 12l5 5L20 7',
		trash: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12 M9 7V4h6v3',
		chevronUp: 'M6 15l6-6 6 6',
		chevronDown: 'M6 9l6 6 6-6',
		chevronLeft: 'M15 18l-6-6 6-6',
		chevronRight: 'M9 18l6-6-6-6',
		grip: 'M9 6h.01 M15 6h.01 M9 12h.01 M15 12h.01 M9 18h.01 M15 18h.01',
		back: 'M15 18l-6-6 6-6',
		info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16v-4 M12 8h.01',
		alert: 'M12 3 2 20h20z M12 10v4 M12 17h.01',
		shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4',
		wifiOff: 'M3 3l18 18 M8.5 16.5a5 5 0 0 1 7 0 M5 12.5a10 10 0 0 1 5.2-2.8 M19 12.5a10 10 0 0 0-2.3-1.7 M2 8.8a15 15 0 0 1 4.2-2.6 M22 8.8A15 15 0 0 0 10.7 5 M12 20h.01',
		heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z',
		sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
		moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
		monitor: 'M3 4h18v12H3z M8 20h8 M12 16v4',
		globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18',
		install: 'M12 3v12 M7 10l5 5 5-5 M5 21h14',
		eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
		eyeOff: 'M3 3l18 18 M10.6 6.1A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8 M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1 M9.9 9.9a3 3 0 0 0 4.2 4.2',
		pen: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
		textT: 'M5 5h14 M12 5v14 M9 19h6',
		image: 'M4 5h16v14H4z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M20 15l-5-5L5 19',
		grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z'
	} as const;
	export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">
	let { name, size = 18, class: cls = '', stroke = 1.8 }: { name: IconName; size?: number; class?: string; stroke?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0 {cls}">
	<path d={ICONS[name]} />
</svg>
