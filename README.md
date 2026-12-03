# cora · sitio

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
| `/` | Red animada, tres cifras del modelo y los botones Probar y Descargar |
| `/demo` | Cámara con recorte, decisión en grande, barras de confianza, umbral, Arduino, simulador, los 7 estados e historial con CSV |
| `/modelo` | Datos, arquitectura, precisión con objetos nuevos, matriz de confusión, latencia (y medirla en el equipo) |
| `/descargas` | Kit para ESP32 con tamaño y SHA-256 de cada archivo, ZIP, sketch a la vista y tarjeta del modelo |
| `/capturar` | Fotos recortadas a 96×96 con clase, grupo (entrenar/probar) y número de objeto; se bajan en ZIP |

## Carpetas

```
app/                 rutas (una carpeta por página)
components/          piezas de plástico (ui.tsx, controles.tsx) y partes de /demo
lib/camara.ts        getUserMedia y recorte fijo a 96×96
lib/modelo.ts        carga TF.js (solo en /demo y al medir latencia) e inferencia
lib/decision.ts      máquina de estados de la demo: código puro, probado en pruebas/
lib/serial.ts        Web Serial al Arduino (O, I, S, C, P → FIN / LISTO)
lib/simulador.ts     la placa en pantalla, con los mismos tiempos que bote.ino
lib/tarjeta.ts       cifras del modelo, leídas de public/model/tarjeta.json
lib/kit.ts           tamaños, SHA-256 y ZIP de public/kit-esp32/ al compilar
public/model/        el modelo TF.js del sitio (lo llena exportar.ipynb)
public/kit-esp32/    archivos que se descargan para la ESP32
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

## Kit para ESP32

Cuando exista el modelo int8, copia `modelo_int8.tflite` a `public/kit-esp32/` y
`modelo.h` a `public/kit-esp32/esp32_clasificador/`. Al compilar, `/descargas` recalcula
tamaños, hashes y el ZIP. El kit sigue marcado «sin probar en placa» hasta probarlo.

## Lo que se guarda en el navegador

- `localStorage`: umbral, modo simulador, ciclo automático, recorte, historial de la demo
  (máx. 1000 filas) y la clase/grupo/objeto de `/capturar`.
- IndexedDB (`cora-capturas`): las fotos de `/capturar` hasta que las bajes y borres.

El recorte se comparte entre `/demo` y `/capturar`: la red ve en la demo exactamente lo
que vio al aprender.

## Diseño

Neumorfismo plano: una sola superficie para la página y todos los componentes, y la
profundidad sale solo de dos sombras suaves (luz arriba a la izquierda, sombra abajo a la
derecha). El acento coral aparece solo en estados activos, como relleno plano. Todos los
colores y sombras viven en `app/globals.css` (`@theme`), con la paleta por defecto de
Tailwind desactivada. Los componentes solo usan tokens (`bg-surface`, `text-ink`,
`shadow-raised`, `shadow-well`…) y las utilidades `neu-btn`, `neu-range`, `neu-scroll`;
nunca colores crudos. El detalle está en [DESIGN.md](DESIGN.md).

## Despliegue

- **Vercel:** importa el repositorio y pon *Root Directory* = `sitio`.
- **Sin internet en el evento:** `npm run build` antes de salir y luego `npm start` en la
  laptop. Web Serial funciona en `localhost` y el modelo vive en `public/model/`.

El nombre del evento y otros textos generales están en `lib/sitio.ts`.
