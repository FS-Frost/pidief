// qpdf (WASM) runner and the unlock/protect operations on top of it. No DOM: runs in a Worker and in Bun tests.
// The emscripten build prints to console.log/console.error directly, so both are captured around callMain.
// A fresh module instance per run (qpdf keeps global state between runs).

type QpdfInstance = { callMain(args: string[]): number; FS: { writeFile(p: string, d: Uint8Array): void; readFile(p: string): Uint8Array } };
export type QpdfFactory = (opts: { locateFile: () => string }) => Promise<QpdfInstance>;

export type QpdfRun = { code: number; out: string; err: string; output: Uint8Array | null };

const IN = '/in.pdf';
const OUT = '/out.pdf';

export async function runQpdf(factory: QpdfFactory, wasmUrl: string, args: string[], input: Uint8Array): Promise<QpdfRun> {
	const out: string[] = [];
	const err: string[] = [];
	const { log, error, warn } = console;
	// Under Node/Bun the emscripten runtime sets process.exitCode to qpdf's status (2 on expected errors such as
	// "not encrypted"), which would fail the test run: keep the previous value.
	const proc = (globalThis as { process?: { exitCode?: number | string } }).process;
	const prevExit = proc?.exitCode;
	// Patched before the module is created: it binds console.log/error when it starts.
	console.log = (...a: unknown[]) => void out.push(a.join(' '));
	console.error = console.warn = (...a: unknown[]) => void err.push(a.join(' '));
	let code: number;
	let q: QpdfInstance | null = null;
	try {
		q = await factory({ locateFile: () => wasmUrl });
		q.FS.writeFile(IN, input);
		code = q.callMain(args.map((a) => (a === '@in' ? IN : a === '@out' ? OUT : a)));
	} catch (e) {
		const status = (e as { status?: number })?.status;
		if (typeof status !== 'number') throw e;
		code = status;
	} finally {
		Object.assign(console, { log, error, warn });
		// Bun ignores `exitCode = undefined`: restore 0 when nothing was set before.
		if (proc) proc.exitCode = prevExit ?? 0;
	}
	let output: Uint8Array | null = null;
	if (q && args.includes('@out') && (code === 0 || code === 3)) {
		try {
			output = q.FS.readFile(OUT);
		} catch {
			output = null;
		}
	}
	return { code, out: out.join('\n'), err: err.join('\n'), output };
}

/** none = not encrypted; owner = encrypted but opens without a password (restrictions only); user = needs a password. */
export type Protection = 'none' | 'owner' | 'user' | 'invalid';

export async function inspect(factory: QpdfFactory, wasm: string, bytes: Uint8Array): Promise<Protection> {
	const r = await runQpdf(factory, wasm, ['--is-encrypted', '@in'], bytes);
	if (r.code === 0) return 'owner';
	if (/invalid password/i.test(r.err)) return 'user';
	return r.err.trim() ? 'invalid' : 'none';
}

export type DecryptResult = { ok: true; bytes: Uint8Array } | { ok: false; error: 'password' | 'invalid' | 'notEncrypted' };

/** Removes the encryption: with the open password when the file has one; owner-only restrictions need none. */
export async function decrypt(factory: QpdfFactory, wasm: string, bytes: Uint8Array, password = ''): Promise<DecryptResult> {
	const state = await inspect(factory, wasm, bytes);
	if (state === 'none') return { ok: false, error: 'notEncrypted' };
	if (state === 'invalid') return { ok: false, error: 'invalid' };
	const args = password ? [`--password=${password}`, '--decrypt', '@in', '@out'] : ['--decrypt', '@in', '@out'];
	const r = await runQpdf(factory, wasm, args, bytes);
	if (r.output) return { ok: true, bytes: r.output };
	return { ok: false, error: /invalid password/i.test(r.err) ? 'password' : 'invalid' };
}

export type Permissions = { print: 'full' | 'low' | 'none'; modify: boolean; extract: boolean };
export const ALL_ALLOWED: Permissions = { print: 'full', modify: true, extract: true };

export type EncryptResult = { ok: true; bytes: Uint8Array } | { ok: false; error: 'encrypted' | 'invalid' | 'empty' };

/**
 * AES-256. `user` = password to open (may be empty: only restrictions); `owner` = password for full rights
 * (empty → same as `user`). At least one of them is required.
 */
export async function encrypt(factory: QpdfFactory, wasm: string, bytes: Uint8Array, user: string, owner: string, perms: Permissions): Promise<EncryptResult> {
	if (!user && !owner) return { ok: false, error: 'empty' };
	const state = await inspect(factory, wasm, bytes);
	if (state === 'owner' || state === 'user') return { ok: false, error: 'encrypted' };
	if (state === 'invalid') return { ok: false, error: 'invalid' };
	const args = ['--encrypt', user, owner || user, '256', `--print=${perms.print}`, `--modify=${perms.modify ? 'all' : 'none'}`, `--extract=${perms.extract ? 'y' : 'n'}`, '--', '@in', '@out'];
	const r = await runQpdf(factory, wasm, args, bytes);
	return r.output ? { ok: true, bytes: r.output } : { ok: false, error: 'invalid' };
}
