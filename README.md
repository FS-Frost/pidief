# Pidief

Herramientas **PDF** gratuitas que funcionan completamente en el navegador. Es una PWA instalable que funciona sin conexión. Los archivos nunca salen del dispositivo: no hay servidor ni cuentas.

Free **PDF** tools that run entirely in the browser. It is an installable PWA that works offline. Files never leave the device: no server, no accounts.

## Herramientas

| Herramienta | Qué hace |
| --- | --- |
| Unir PDF | Combina varios PDF en uno. Se reordenan arrastrando y se puede elegir un rango de páginas por archivo. |
| Separar PDF | Separa por rangos (`1-3, 5, 8-`), en una página por archivo o en las páginas elegidas en miniaturas. Si salen varios archivos, se descargan en un `.zip`. |
| Rotar PDF | Gira todas las páginas o páginas sueltas en 90, 180 o 270°. |
| Comprimir PDF | Ligera y Recomendada recomprimen y reducen las imágenes, y el texto sigue seleccionable. Fuerte convierte las páginas en imágenes JPEG, y el texto ya no se puede seleccionar. Si el resultado no es más chico, se conserva el original. |
| PDF a Word | Convierte a `.docx` con texto fluido, títulos según el tamaño de fuente, negrita y cursiva, imágenes y un salto de página por página. No conserva el diseño exacto ni las tablas, y no hace OCR. |
| PDF a imágenes | Genera PNG o JPG (con calidad ajustable) a 72, 150 o 300 DPI, de todas las páginas o de un rango. |
| Imágenes a PDF | Acepta JPG, PNG y WebP. Las imágenes se reordenan y la página puede ser A4, Carta o del tamaño de la imagen, con orientación y margen. |
| Firmar PDF | Firma visual dibujada, escrita o subida como imagen. Se coloca, mueve y redimensiona en cualquier página. No es una firma con certificado. |
| Marca de agua | Texto (tamaño, color, negrita) o imagen, con opacidad, ángulo, posición en una grilla de 3×3 o repetida en mosaico, y rango de páginas. Tiene vista previa en vivo. |
| Desbloquear PDF | Quita las restricciones sin contraseña. Si el PDF pide contraseña para abrirse, hay que escribirla: no adivina contraseñas. |
| Proteger PDF | Cifra con AES-256 y una contraseña para abrir. Opcionalmente agrega una contraseña de propietario y permisos para imprimir, editar y copiar. |

- Interfaz en español o inglés. Cada herramienta tiene URL en los dos idiomas (`/unir` y `/merge`), y la URL sigue al idioma activo.
- Tema claro, oscuro o del sistema.
- Navegadores: Chrome, Edge y Firefox. Safari no se soporta.

## Stack

SvelteKit 3 (SPA estática) · Svelte 5 · TypeScript · Tailwind v4 · Vite · Bun · pdf-lib · pdf.js · qpdf (WASM) · docx · fflate.

## Desarrollo

Requiere [Bun](https://bun.sh) 1.4.4.

```sh
bun install
bun run dev      # servidor de desarrollo (http://localhost:5174)
bun run check    # svelte-check (0 errores, 0 advertencias)
bun test         # tests
bun run build    # sitio estático en build/
```

Para compilar con la base de GitHub Pages desde Git Bash: `MSYS_NO_PATHCONV=1 BASE_PATH=/pidief bun run build`.

## Deploy

Sitio: https://fs-frost.github.io/pidief/ · repo: https://github.com/FS-Frost/pidief

Cada push a `main` corre `.github/workflows/main.yml`. El workflow chequea los tipos, corre los tests, compila con `BASE_PATH=/<repo>` y publica `build/` en la rama `gh-pages`. En GitHub, Settings → Pages debe servir desde la rama `gh-pages`.

## Licencia

MIT.
