# CLAUDE.md

Pidief: a set of PDF tools (merge, split, compress, PDF → Word, PDF → images, images → PDF, sign, watermark, rotate, unlock, protect) as an offline-first **static PWA on GitHub Pages**. Everything runs in the browser; files never leave the device. No backend, no accounts. UI in Spanish and English.

Status: all 11 tools implemented (2026-12-06), checked in headless Edge on the prod build (29/29 e2e checks, offline included). Deployed 2026-12-06: https://fs-frost.github.io/pidief/ (repo FS-Frost/pidief, Pages from `gh-pages`); the same e2e passes on the live site.

## Commands

- `bun run dev` — Vite dev server (port 5174, so it can run next to mai-docs on 5173).
- `bun run check` — svelte-check; keep 0 errors / 0 warnings.
- `bun test` — pure logic in `tests/`: `organize.test.ts` (ranges, load errors, merge/split/rotate), `stamp.test.ts` (geometry frames, images → PDF, watermark, signature), `convert.test.ts` (PDF → Word layout + docx, compression with a fake codec), `qpdf.test.ts` (real qpdf WASM in Bun: protect, inspect, unlock, errors), `i18n.test.ts` (dictionary parity, slugs). Synthetic PDFs in `tests/helpers.ts`. Svelte rune files (`*.svelte.ts`) can't be imported from Bun tests.
- `bun run build` — static site in `build/`. For Pages: `MSYS_NO_PATHCONV=1 BASE_PATH=/pidief bun run build`.
- UI checks: headless Edge over CDP on `bun run preview` (scripts are local, not in the repo). Icon PNGs (`static/icons/*.png`, `static/apple-touch-icon.png`) are rendered from the SVGs that way (transparent background); regenerate them if the SVGs change.

## Code map

- `lib/tools/registry.ts` — tool ids, categories, slugs per language (`SLUGS`, `fromSlug`, `pathOf`). `lib/tools/ui.ts` — icon and category color per tool. `lib/tools/run.svelte.ts` — `Runner` (busy/progress/result/note/warn), `openPdfFile` (pdf.js doc for thumbnails; `editable` also requires pdf-lib to open it, so encrypted files are refused with the unlock hint), `reportError` (toasts by `PdfError.kind`; encrypted → button to the unlock tool). `lib/tools/messages.ts` — range error text.
- Routing: `src/params.ts` (Kit 3 = one file exporting `params = defineParams({...})`; matcher `page` accepts any slug in either language) and `routes/[slug=page]/+page.svelte` (lazy-loads the tool component; an `$effect` rewrites the URL to the active language's slug with `goto(..., { replace: true, reset: false })` — Kit 3 option names).
- `lib/pdf/` (pure, tested): `load.ts` (`loadPdf` → `PdfError` encrypted/invalid/notPdf; pdf-lib accepts some junk as an empty doc, so 0 pages = invalid; `savePdf` = object streams), `ranges.ts`, `organize.ts`, `geometry.ts` (display frame ↔ user space by `/Rotate`, grid/tile layout, image page layout), `stamp.ts` (images → PDF, watermark, signature; standard-font text is WinAnsi-filtered by `safeText`), `compress.ts` (image XObjects re-encoded through an injected `Encoder`), `to-word.ts` (items → lines → paragraphs/headings → docx), `qpdf-core.ts` (qpdf runner + `inspect`/`decrypt`/`encrypt`), `qpdf.worker.ts`.
- `lib/browser/` (DOM only): `pdfjs.ts` (lazy pdf.js, `renderPage` with canvas size caps), `thumbs.ts` (thumbnail cache per doc; rotation is CSS), `files.ts` (read, names, image sniffing, WebP/EXIF-rotated JPEG → canvas re-encode), `codec.ts` (canvas JPEG encoder, `rasterizePdf` for "strong"), `extract.ts` (pdf.js text items + images with a CTM tracker over the operator list), `qpdf.ts` (lazy Worker client), `download.ts` (`saveBytes`, stored zip).
- `lib/components/`: `ToolShell` (header, result panel with Download / Change options / Start over, busy overlay; `data-has-files` makes the update notice offer instead of reloading), `FileDrop`, `FileHeader`, `Reorder` (drag + arrow buttons), `PageThumb` (lazy via IntersectionObserver), `SignatureDialog` (draw/type/upload), `tools/*.svelte` (one per tool), `About.svelte`.
- Copied from mai-docs with `mai` → `pidief` keys: `lib/client/{base,nav,pwa,pwa-core,theme,toast,version,install}`, `Toaster`, `ThemeToggle`, `UpdateNotice` (reload guard = `work.busy` or picked files instead of editor routes), i18n `index.svelte.ts`/`detect.ts`, `service-worker.ts`.

## Invariants / gotchas

- qpdf-wasm (`@neslinesli93/qpdf-wasm` 0.3.1, ISC, qpdf 12.2) prints through `console.log/error` bound **when the module is created**: patch console before calling the factory, restore after. New instance per run. Exit codes: 0 ok, 2 error, 3 warnings (output usable). `--is-encrypted`: 0 = encrypted and opens (restrictions only); a file that needs a password fails with "invalid password" (that is how `inspect` tells `user` from `none`).
- Under Node/Bun the emscripten runtime sets `process.exitCode` to qpdf's status: `runQpdf` restores it (to 0 when unset, Bun ignores `undefined`), or `bun test` exits 2 with every test passing and CI fails. Check `echo $?`, not only the pass count.
- qpdf-wasm is CommonJS: `optimizeDeps.include` in `vite.config.ts` for the dev Worker. The build warns that `fs`/`path`/`crypto` are externalized (Node branch only; harmless).
- The worker must not use `/// <reference lib="webworker" />` (conflicts with the DOM lib in svelte-check): it types `self` by hand.
- FlateDecode is zlib, not raw deflate (`zlibSync`/`unzlibSync`); `compress.ts` falls back to raw inflate for broken writers.
- `docx` deduplicates identical pictures into one media file; count `<w:drawing` to count pictures.
- Headless checks: keep the tab in front (`Page.bringToFront` on every navigation) or timers are throttled and pdf.js work looks hung. Headless Edge ignores `Browser.setDownloadBehavior` for blob downloads here: the e2e script intercepts `HTMLAnchorElement.click` to read the blob. CDP `Runtime.evaluate` with `returnByValue` cannot always serialize DOM nodes: wait conditions must return booleans (`!!document.querySelector(…)`), or the wait silently times out.
- Git Bash heredocs eat backslashes (also `\b` → a literal backspace): write scripts with the Write tool.
- Not done (same as mai-docs): pdf.js CJK cmaps, standard font data and JPX/JBIG2 wasm decoders are not bundled (non-embedded fonts render with system fallbacks; JPX/JBIG2 images may not render in thumbnails, images or Word).

## Architecture inherited from `../mai-docs`

Modules are **copied and adapted**, not shared through a package (the repos stay independent):
- SvelteKit 3 SPA (`adapter-static`, `ssr = false`, fallback `404.html`) + Svelte 5 runes + TypeScript + Vite + Tailwind v4 + Bun 1.4.4 (pinned, same in CI).
- No `svelte.config.js`: Kit options live in `sveltekit({...})` in `vite.config.ts`. `BASE_PATH` env = site base (`/pidief` on Pages). Version = short `GITHUB_SHA`.
- Alias `#lib/*` via package.json `imports` (imports need file extensions). `withBase()` for every internal href, `goto` from `#lib/client/nav.ts`.
- Service worker registered by hand in prod, precaches every immutable asset (pdf.js worker and qpdf WASM included, so tools work offline). `tsconfig.json` excludes `src/service-worker.ts`.
- Tailwind color tokens (`--c-*` in `app.css`), light/dark/system theme toggle.
- i18n `lib/i18n/` `en.ts` (source, `Dict`) + `es.ts`; detection: any `navigator.languages` entry starting with `es` → `es`, else `en`; override `localStorage['pidief.lang']`. Parity test.
- Deploy: `.github/workflows/main.yml` (check, test, build with `BASE_PATH=/<repo>`, copy `404.html` → `index.html`, `.nojekyll`, push `build/` to `gh-pages`). Repo github.com/FS-Frost/pidief, site https://fs-frost.github.io/pidief/. License MIT.

## Decisions (durable, 2026-12-06)

- Stateless tools: pick files → options → process in the browser → download. No IndexedDB library, no history. Heavy work off the main thread where the library allows it.
- Routes: one page per tool with a slug in each language (`merge`/`unir`, `split`/`separar`, `compress`/`comprimir`, `pdf-to-word`/`pdf-a-word`, `pdf-to-images`/`pdf-a-imagenes`, `images-to-pdf`/`imagenes-a-pdf`, `sign`/`firmar`, `watermark`/`marca-de-agua`, `rotate`/`rotar`, `unlock`/`desbloquear`, `protect`/`proteger`). Both slugs open the same tool; the URL follows the active UI language (`history.replaceState` to the slug of the current language on load and on language change); internal links use the active language's slug.
- Libraries: `pdf-lib` (build/modify), `pdfjs-dist` (render, text extraction; lazy, worker as Vite `?url` asset), `docx` (PDF → Word), `fflate` (zips), qpdf compiled to WASM (encrypt/decrypt only; lazy, loaded only by unlock/protect).
- License rule: no AGPL/GPL dependencies (Ghostscript WASM and MuPDF are rejected for that reason).
- Compress: levels. Low/medium = recompress and downsample embedded images through canvas + object streams (text stays selectable; output kept only if smaller). High = rasterize pages to JPEG (loses selectable text; the UI warns).
- PDF → Word: flowing text (paragraphs, headings by font size, bold/italic when detectable) + images in reading order. No absolute layout, no tables, no OCR.
- Sign: visual signature only (drawn, typed or uploaded image), placed and resized on a chosen page. No certificate (PKCS#7) signatures.
- Unlock: a user (open) password must be typed by the user; owner-only restrictions are removed without a password. No password guessing.
- Protect: AES-256 via qpdf, user password + optional owner password and permissions.
- Split: ranges ("1-3, 5, 8-") → one PDF per range; one PDF per page; pick pages on thumbnails → one PDF. Several outputs → `.zip`.
- Merge: reorder files by drag + optional page range per file. Rotate: all pages or single pages on thumbnails (90/180/270).
- Watermark: text (standard font, size, color, opacity, rotation) or PNG/JPG image; 3×3 position grid or tiled; page range; live preview of the first page.
- PDF → images: PNG or JPG (quality), 72/150/300 DPI, all pages or a range, `.zip` when several. Images → PDF: JPG/PNG/WebP, reorder by drag, page A4/Letter/fit to image, orientation, margin.
- Supported browsers: Chrome, Edge, Firefox (Safari not supported, like mai-docs).
- Verification: `bun test` (pure logic over synthetic PDFs built with pdf-lib), `bun run check` with 0 errors/0 warnings, headless Edge over CDP on the prod build and the live site (offline included).
- Out of scope: backend/uploads, accounts, file library, OCR, editing the original text, certificate signatures, password cracking, Safari.
