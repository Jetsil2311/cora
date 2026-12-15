# Fotos de referencia de la placa vacía

Suelta aquí fotos de la placa **vacía** (`.jpg`, `.png`, `.webp`). El sitio las lee al
cargar la red y decide «vacío» cuando todas las zonas del cuadro se parecen a zonas de
estas fotos.

- Las mejores son las de `/capturar` con la clase **vacío**: ya vienen recortadas a
  96×96 con el mismo recorte que usa la demo. Otras fotos se recortan al cuadrado central.
- Sí: sombras de todo tipo, distintas luces y horas, pequeñas manchas o restos.
- **No: manos ni dedos.** La piel se parece a cartón, cáscaras o papel; con manos en
  estas fotos esos objetos pasan por placa vacía. (De la primera tanda se quitaron
  28 fotos con manos: vacio_0021, 0037–0040, 0046–0049, 0058–0062, 0093–0101, 0127–0129,
  0132 y 0133.)
- Si mueves la cámara o cambias la zona de análisis, vuelve a tomarlas. Las fotos actuales
  son `cam4_*.png` (140, de la última posición) y `cam3_*.png` (117) son de la posición de cámara del 15 de diciembre de 2026. Se quitaron
  vacio_0086 a vacio_0091 de esa tanda (dedo en la esquina) y la tanda anterior `cam2_*`,
  que tenía piel en la esquina inferior izquierda en todas sus fotos.
- Con menos de 8 fotos, cada una se multiplica con volteos, giros pequeños, brillo,
  contraste y recortes (`AUMENTAR_SI_HAY_MENOS_DE` en `lib/vacio.ts`).
- Después de agregar fotos: en `npm run dev` basta recargar; con `npm run build`
  hay que volver a compilar.

El umbral está en `lib/vacio.ts` → `UMBRAL_SIMILITUD_VACIO`. Calíbralo en
`/calibrar?debug=1`.
