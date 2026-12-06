// qpdf client: one lazy Worker (created on first use, so the WASM is only fetched by unlock/protect).
import type { DecryptResult, EncryptResult, Permissions, Protection } from '../pdf/qpdf-core.ts';
import type { QpdfRequest } from '../pdf/qpdf.worker.ts';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

function getWorker() {
	if (worker) return worker;
	worker = new Worker(new URL('../pdf/qpdf.worker.ts', import.meta.url), { type: 'module' });
	worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
		const p = pending.get(e.data.id);
		pending.delete(e.data.id);
		if (!p) return;
		if (e.data.error !== undefined) p.reject(new Error(e.data.error));
		else p.resolve(e.data.result);
	};
	worker.onerror = (e) => {
		for (const p of pending.values()) p.reject(new Error(e.message || 'qpdf worker failed'));
		pending.clear();
		worker?.terminate();
		worker = null;
	};
	return worker;
}

type Omit2<T> = T extends unknown ? Omit<T, 'id'> : never;

function call<T>(req: Omit2<QpdfRequest>): Promise<T> {
	const id = nextId++;
	return new Promise<T>((resolve, reject) => {
		pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
		// A copy: the caller keeps its bytes (they may be needed again, e.g. after a wrong password).
		const bytes = req.bytes.slice();
		getWorker().postMessage({ ...req, bytes, id }, [bytes.buffer]);
	});
}

export const qpdfInspect = (bytes: Uint8Array) => call<Protection>({ op: 'inspect', bytes });
export const qpdfDecrypt = (bytes: Uint8Array, password: string) => call<DecryptResult>({ op: 'decrypt', bytes, password });
export const qpdfEncrypt = (bytes: Uint8Array, user: string, owner: string, perms: Permissions) => call<EncryptResult>({ op: 'encrypt', bytes, user, owner, perms });
