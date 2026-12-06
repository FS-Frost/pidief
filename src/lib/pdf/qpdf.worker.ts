// qpdf runs here so a big file does not freeze the page. Messages: {id, op, bytes, ...} → {id, result} | {id, error}.
import createModule from '@neslinesli93/qpdf-wasm';
import wasmUrl from '@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url';
import { decrypt, encrypt, inspect, type Permissions, type QpdfFactory } from './qpdf-core.ts';

export type QpdfRequest =
	| { id: number; op: 'inspect'; bytes: Uint8Array }
	| { id: number; op: 'decrypt'; bytes: Uint8Array; password: string }
	| { id: number; op: 'encrypt'; bytes: Uint8Array; user: string; owner: string; perms: Permissions };

const factory = createModule as unknown as QpdfFactory;
// Typed by hand: the "webworker" lib conflicts with the DOM lib the rest of the project uses.
const ctx = self as unknown as { onmessage: ((e: MessageEvent<QpdfRequest>) => void) | null; postMessage(m: unknown): void };

ctx.onmessage = async (e: MessageEvent<QpdfRequest>) => {
	const req = e.data;
	try {
		const result =
			req.op === 'inspect'
				? await inspect(factory, wasmUrl, req.bytes)
				: req.op === 'decrypt'
					? await decrypt(factory, wasmUrl, req.bytes, req.password)
					: await encrypt(factory, wasmUrl, req.bytes, req.user, req.owner, req.perms);
		ctx.postMessage({ id: req.id, result });
	} catch (err) {
		ctx.postMessage({ id: req.id, error: String((err as Error)?.message ?? err) });
	}
};
