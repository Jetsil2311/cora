# Wi-Jean · sitio

Sitio del bote clasificador de residuos con IA en el navegador. La red corre en la
laptop con TF.js, el Arduino solo recibe una letra por Web Serial y cualquiera puede
descargar la misma red para su propia ESP32.

Next.js 16 (App Router), TypeScript, Tailwind 4 y TF.js. Sin base de datos ni cuentas:
las fotos de la cámara nunca salen del navegador.

## Comandos

```powershell
npm install        # una vez
npm run dev        # desarrollo en http://localhost:3000
npm test           # pruebas de la máquina de estados (lib/decision.ts)
npm run lint
npm run build      # compila; todas las rutas salen estáticas
npm start          # sirve lo compilado en http://localhost:3000
```

Usa **Chrome o Edge**: Web Serial no existe en Firefox ni en Safari. La cámara y el
puerto serie solo funcionan en HTTPS o en `localhost`.

## Rutas

| Ruta | Qué muestra |
| --- | --- |
| `/` | Portada: qué hace el bote, la red animada, las tres cifras del modelo, cómo funciona y accesos a todo |
| `/demo` | Cámara con zona de análisis, decisión, probabilidad por clase, entrada de 96×96, ciclo de decisión, Arduino, placa simulada, umbral e historial con CSV |
| `/presentacion` | Pantalla completa para el stand (sin la barra del sitio): cámara, luz de decisión, probabilidad en vivo, red neuronal animada, ciclo, gráfica de 12 s, posición de la placa y cifras. Tema oscuro o claro, tecla F para pantalla completa y botón **Video demo** (tecla V) |
| `/modelo` | Cifras, resultados con objetos nuevos, matriz de confusión, tiempo por foto (y medirlo en el equipo), datos, arquitectura y paridad |
| `/descargas` | Kit para ESP32 y la red para el navegador, con tamaño y SHA-256 de cada archivo, ZIP, sketch a la vista y tarjeta del modelo |
| `/capturar` | Fotos recortadas a 96×96 con clase, grupo (entrenar/probar) y número de objeto; se bajan en ZIP |
| `/calibrar?debug=1` | Oculta (no está en la barra). Calibra el umbral de «vacío»: sube o toma fotos, mira su parecido con las referencias y copia el umbral sugerido |

## Carpetas

```
app/(sitio)/         páginas con barra y pie del sitio (el grupo no cambia las URL)
app/presentacion/    pantalla del stand, sin barra del sitio
components/          piezas base (ui.tsx, controles.tsx), partes de /demo y de /presentacion
lib/usar-demo.ts     motor compartido de /demo y /presentacion: cámara, red, ciclo, Arduino e historial
lib/camara.ts        getUserMedia y recorte fijo a 96×96
lib/modelo.ts        carga TF.js (solo en /demo y al medir latencia), inferencia y embedding
lib/vacio.ts         clase «vacío» por parecido: el umbral (UMBRAL_SIMILITUD_VACIO) y la regla
lib/referencias-vacio.ts  fotos de public/vacio_refs/ → aumentos → embeddings en memoria
lib/decision.ts      máquina de estados de la demo: código puro, probado en pruebas/
lib/serial.ts        Web Serial al Arduino (O, I, S, C, P → FIN / LISTO)
lib/simulador.ts     la placa en pantalla, con los mismos tiempos que bote.ino
lib/tarjeta.ts       cifras del modelo, leídas de public/model/tarjeta.json
lib/kit.ts           tamaños, SHA-256 y ZIP de public/kit-esp32/ al compilar
public/model/        el modelo TF.js del sitio (lo llena exportar.ipynb)
public/vacio_refs/   fotos de la placa vacía para la clase «vacío» (ver abajo)
public/kit-esp32/    archivos que se descargan para la ESP32
public/videos/       video de demostración del bote (MP4) y su poster
pruebas/             pruebas con node:test (npm test)
```

## Publicar el modelo

Copia la salida del cuaderno de exportación a `public/model/`:

- `model.json` y los `group1-shard*.bin` (graph model, float16).
- `tarjeta.json`: el sitio lee de aquí el orden de las clases, la normalización y todas
  las cifras de la portada y de `/modelo`. Mientras un valor sea `null`, el sitio muestra
  la meta marcada como meta, nunca un número inventado. Cuando tengas resultados, cambia
  `"estado"` a `"medido"` y llena `prueba_objetos_nuevos`, `latencia_ms`, `paridad`, etc.

Dos detalles que rompen la demo si se olvidan:

1. **Orden de clases.** `image_dataset_from_directory` ordena las carpetas por nombre
   (`inorganico`, `organico`, `vacio`). Pasa
   `class_names=["organico", "inorganico", "vacio"]` o escribe en `tarjeta.json → clases`
   el orden real de las salidas.
2. **Normalización.** La capa que lleva 0–255 a −1…1 va dentro del modelo
   (`normalizacion_incluida: true`). El sitio manda píxeles de 0 a 255.

**Plan B (Teachable Machine).** También acepta un `layers-model` con su `metadata.json`.
En ese caso pon `normalizacion_incluida: false` en `tarjeta.json` (o borra la tarjeta) y
el sitio normaliza a −1…1 y usa el tamaño de entrada del modelo (224).

Sin modelo, `/demo` lo avisa y ofrece la **entrada simulada** para ensayar estados,
servo, simulador e historial.

## Clase «vacío» sin reentrenar

La red publicada nunca vio una placa vacía: su tercera salida no sirve (llamaba
«inorgánico» a 146 de 153 fotos de la placa vacía). Para no reentrenar, el sitio compara
cada cuadro con fotos de la placa vacía **por zonas**:

1. Al cargar la red, cada foto de `public/vacio_refs/` pasa por la red y de una capa
   intermedia (`block_13_expand_relu`) salen 6×6 zonas de 192 números cada una,
   normalizadas (L2). Todas juntas forman el banco, que vive en la GPU.
2. En cada cuadro, la misma pasada de la red da las probabilidades y sus 6×6 zonas. Cada
   zona busca su zona más parecida del banco (similitud coseno). La similitud del cuadro
   es la de su zona **menos** parecida: basta una zona con un objeto para bajarla.
3. Si llega a `UMBRAL_SIMILITUD_VACIO` (`lib/vacio.ts`), el cuadro es «vacío»
   (probabilidades `[0, 0, 1]`). Si no, se usan las probabilidades de la red tal cual:
   orgánico/inorgánico no cambia. Sin fotos en la carpeta, todo funciona como antes.

Con 153 fotos reales de la placa y 600 objetos de TrashNet pegados encima, esto
reconoce el 92–93 % de las placas vacías con 1–2 % de objetos confundidos (el promedio
global de la red, el primer intento, solo el 50 %). Detalle en el comentario de
`UMBRAL_SIMILITUD_VACIO`.

La cámara se movió varias veces después de esa medición. Las referencias actuales son 355
fotos de la posición del 15 de diciembre de 2026, 9:30 (`cam5_*.png`, sin las 17 que tenían
un dedo). Con 240 de banco y 115 de prueba separadas por tiempo, las 115 vacías salieron con
parecido de 0.947 o más y 150 objetos de TrashNet pegados sobre la placa con 0.826 como
máximo; el umbral quedó en 0.86. **Si la cámara se mueve, hay que volver a tomar las fotos.**

**Aprender en vivo (lo más rápido).** En `/demo`, con la placa vacía y sin manos a la vista,
toca **«Aprender placa vacía»**: toma 10 cuadros con la cámara y la luz de ese momento, los suma
a las referencias y los guarda en ese navegador (localStorage), así que siguen ahí al recargar.
Úsalo cada vez que muevas la cámara. «Olvidar lo aprendido» los borra.

**Agregar fotos.** Lo mejor son fotos de `/capturar` con la clase «vacío» (ya vienen con el
recorte de la demo) o los recortes que baja `/calibrar`. Cópialas a `public/vacio_refs/`.
Con sombras de todo tipo sí; **sin manos ni dedos en la foto**: la piel se parece a
cartón, cáscaras o papel, y una mano en el banco hace que esos objetos pasen por placa
vacía. Una mano sobre la placa vacía se lee como «objeto» y no pasa nada: se va antes de
que el ciclo decida. Si mueves la cámara o el recorte, vuelve a tomarlas. En
`npm run dev` basta recargar; tras `npm run build`, vuelve a compilar (la lista
`/vacio_refs.json` se genera al compilar).

**Ajustar el umbral.** Abre `/calibrar?debug=1` (también en el celular; `?debug=0` la
apaga). Agrega fotos marcadas «Placa vacía» y «Con objeto» (mejor con la cámara del bote,
desplegando «Usar la cámara del bote»). Cada miniatura marca en coral las zonas que no
se parecen a la placa vacía. Mueve el umbral de prueba hasta que los dos grupos queden
de su lado (o usa el sugerido) y copia la línea a `lib/vacio.ts`. En `/demo` se ve el
parecido en vivo debajo de las barras.

## Kit para ESP32

Cuando exista el modelo int8, copia `modelo_int8.tflite` a `public/kit-esp32/` y
`modelo.h` a `public/kit-esp32/esp32_clasificador/`. Al compilar, `/descargas` recalcula
tamaños, hashes y el ZIP. El kit sigue marcado «sin probar en placa» hasta probarlo.

## Lo que se guarda en el navegador

- `localStorage`: umbral, modo simulador, ciclo automático, recorte, historial de la demo
  (máx. 1000 filas) y la clase/grupo/objeto de `/capturar`.
- IndexedDB (`cora-capturas`): las fotos de `/capturar` hasta que las bajes y borres.

Las claves conservan el prefijo `cora.` del nombre anterior del proyecto para no perder
lo que ya está guardado en las laptops.

El recorte se comparte entre `/demo` y `/capturar`: la red ve en la demo exactamente lo
que vio al aprender.

## Diseño

Lienzo gris pálido, tarjetas casi blancas con filete fino y sombra suave, y el coral de
la marca como único acento (botón principal, activo, foco, enlaces). Verde, azul y gris
solo identifican las tres clases. Todos los colores viven en `app/globals.css`
(`@theme`) y los componentes solo usan tokens (`bg-surface`, `text-ink`,
`text-accent-ink`…). `/presentacion` reasigna los mismos tokens con `tema-oscuro`.
El detalle está en [DESIGN.md](DESIGN.md).

## En el stand

1. Conecta el Arduino por USB y abre `/presentacion` en Chrome o Edge.
2. Pulsa **Conectar Arduino** y **Encender cámara**.
3. Pulsa **F** para pantalla completa; los controles se esconden solos tras unos segundos
   sin mover el mouse.
4. Sin cámara o sin modelo, **Simulación** deja elegir el objeto a mano.
5. **Video demo** (o la tecla **V**) abre la animación del bote encima de la pantalla. Se
   cierra con Esc, la X, un clic fuera, el mismo botón o V; el video se pausa y la demo
   sigue igual detrás.

## Video de demostración

La ruta vive en una sola constante, `VIDEO_DEMO` en `lib/sitio.ts`. El original es un AVI
sin comprimir de SolidWorks (~190 MB) y no va en el repositorio; el MP4 se genera así:

```powershell
ffmpeg -i demo_bote_clasificador_v2.avi -an -c:v libx264 -preset slow -crf 18 -profile:v high -pix_fmt yuv420p -g 15 -movflags +faststart public/videos/demo-bote.mp4
ffmpeg -i demo_bote_clasificador_v2.avi -vf "select=eq(n,0)" -frames:v 1 -q:v 3 public/videos/demo-bote-poster.jpg
```

Si cambia el tamaño del video, actualiza `ancho` y `alto` en `VIDEO_DEMO`.

## Despliegue

- **Vercel:** importa el repositorio y pon *Root Directory* = `sitio`.
- **Sin internet en el evento:** `npm run build` antes de salir y luego `npm start` en la
  laptop. Web Serial funciona en `localhost` y el modelo vive en `public/model/`.

El nombre del evento y otros textos generales están en `lib/sitio.ts`.
