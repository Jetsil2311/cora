# Fotos de referencia de la placa vacía

Suelta aquí fotos de la placa **vacía** (`.jpg`, `.png`, `.webp`). El sitio las lee al
cargar la red y decide «vacío» cuando la cámara ve algo muy parecido a alguna de ellas.

- Las mejores son las de `/capturar` con la clase **vacío**: ya vienen recortadas a
  96×96 con el mismo recorte que usa la demo.
- Otras fotos se recortan al cuadrado central: encuadra solo la placa.
- Varía la luz, la hora del día y pequeñas manchas o restos sobre la placa.
- Con menos de 8 fotos, cada una se multiplica con volteos, giros pequeños, brillo,
  contraste y recortes (`AUMENTAR_SI_HAY_MENOS_DE` en `lib/vacio.ts`).
- Después de agregar fotos: en `npm run dev` basta recargar; con `npm run build`
  hay que volver a compilar.

El umbral está en `lib/vacio.ts` → `UMBRAL_SIMILITUD_VACIO`. Calíbralo en
`/calibrar?debug=1`.
