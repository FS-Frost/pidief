// Downloads: one file as is, several in a .zip (stored, not deflated: PDFs and images are already compressed).
import { zipSync } from 'fflate';

export type OutFile = { name: string; bytes: Uint8Array };

export const MIME = {
	pdf: 'application/pdf',
	docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	zip: 'application/zip',
	png: 'image/png',
	jpg: 'image/jpeg'
} as const;

export function mimeOf(name: string) {
	const ext = name.split('.').pop()?.toLowerCase() as keyof typeof MIME;
	return MIME[ext] ?? 'application/octet-stream';
}

export function saveBytes(name: string, bytes: Uint8Array) {
	const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeOf(name) }));
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Files with unique names in a zip. */
export function zipFiles(files: OutFile[]): Uint8Array {
	const used = new Set<string>();
	const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
	for (const f of files) {
		let name = f.name;
		for (let i = 2; used.has(name.toLowerCase()); i++) name = f.name.replace(/(\.[^.]+)?$/, ` (${i})$1`);
		used.add(name.toLowerCase());
		entries[name] = [f.bytes, { level: 0 }];
	}
	return zipSync(entries);
}

/** A single output, or a zip named `zipName` when there are several. */
export function packOutputs(files: OutFile[], zipName: string): OutFile {
	return files.length === 1 ? files[0] : { name: zipName, bytes: zipFiles(files) };
}
