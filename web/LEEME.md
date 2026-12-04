# Web de Bloom Coffee

Web estática de una sola página. Para publicarla, sube **todo el contenido de esta carpeta `web/`** (incluido el archivo oculto `.htaccess`) a la carpeta pública de tu alojamiento (en Hostinger, `public_html`).

- `index.html`: la página.
- `styles.css` y `main.js`: diseño y animaciones.
- `lib/`: GSAP y ScrollTrigger (animaciones), ya incluidos.
- `assets/img/`: fotos optimizadas en WebP.
- `assets/fonts/`: Poppins y Bodoni Moda (sustituta de Athene).
- `assets/carta-bloom.pdf`: la carta (2 páginas). Para actualizarla, sustitúyela por la nueva con el mismo nombre.
- `aviso-legal.html`: falta completar los datos del titular.

## Cambios habituales
- **Carta:** reemplaza `assets/carta-bloom.pdf` por la real con el mismo nombre.
- **Horario:** está en `index.html`, en la sección «Abierto».
- **Athene:** si consigues el archivo `athene.woff2`, ponlo en `assets/fonts/` y añade su ruta en la regla `@font-face` de «Athene» al principio de `styles.css`.
- Tras cada cambio, sube el número `?v=20261203` de `index.html` para que los navegadores no muestren la versión anterior.
