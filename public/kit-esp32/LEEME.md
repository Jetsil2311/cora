# Kit Wi-Jean para ESP32

La misma red neuronal del bote clasificador Wi-Jean, empacada para correr en tu propia
ESP32 con cámara. Clasifica una foto en tres clases: **orgánico**, **inorgánico** y **vacío**.

> **Sin probar en placa.** Mientras no tengamos una ESP32 con cámara para probarlo, este
> kit se publica así. La memoria que necesita la red (el área de tensores) y su tiempo de
> inferencia son metas, no resultados: mídelos en tu placa.

## Qué trae

| Archivo | Qué es |
| --- | --- |
| `modelo_int8.tflite` | La red cuantizada a enteros de 8 bits |
| `esp32_clasificador/modelo.h` | La misma red como arreglo C, ya dentro del sketch |
| `etiquetas.txt` | Orden de las clases: organico, inorganico, vacio |
| `tarjeta.json` | Entrada 96×96×3 uint8, normalización incluida, precisión medida y versión |
| `esp32_clasificador/` | Sketch de ejemplo: cámara, red y una función `alResultado()` |
| `LEEME.md` | Este archivo |

## Cómo usarlo

1. Instala **Arduino IDE 2** y el paquete de placas **esp32** de Espressif, versión **2.0.17**
   (Herramientas → Placa → Gestor de placas). Las versiones 3.x cambian la API de la cámara y
   no son compatibles con la biblioteca de abajo.
2. Instala la biblioteca **TensorFlowLite_ESP32**, versión **1.0.0** (Herramientas → Gestionar
   bibliotecas). Usa exactamente esa versión.
3. Abre `esp32_clasificador/esp32_clasificador.ino`. En `config.h` elige tu placa
   (ESP32-S3 con PSRAM o una ESP32-CAM) y revisa los pines de la cámara.
4. En el menú Herramientas:
   - **PSRAM:** «Enabled» (en ESP32-S3: «OPI PSRAM»).
   - **Partition Scheme:** «Huge APP (3MB No OTA)», porque la red ocupa cerca de 1 MB.
5. Sube el programa y abre el monitor serie a **115200 baudios**. Verás una línea por foto:
   `[312 ms] organico    o 0.91  i 0.07  v 0.02`.
6. Cambia `alResultado()` para encender un LED, mover un servo o lo que quieras construir.

## Detalles que importan

- **Entrada:** 96×96×3, `uint8` de 0 a 255. La normalización a −1…1 está dentro del
  modelo; no la repitas.
- **Recorte:** el sketch recorta un cuadrado del cuadro QVGA (320×240) y lo reduce a 96×96.
  Ajusta `RECORTE_CX`, `RECORTE_CY` y `RECORTE_LADO` en `config.h` para que cubra solo lo
  que quieres clasificar, igual que el cuadro del sitio.
- **Área de tensores:** empieza en 600 KB dentro de la PSRAM. Al arrancar, el monitor serie
  imprime cuánto usa de verdad; ajusta `AREA_TENSORES_KB` con ese dato.
- **modelo.h:** lo genera el cuaderno de exportación como
  `alignas(16) const unsigned char modelo_int8_tflite[]`. Debe ser `const` para que quede en la
  flash y no en la RAM. Si lo generas tú con `xxd -i`, agrega `const` y `alignas(16)` a mano.

## Placas probadas

Ninguna todavía. La prueba prevista: compilar el sketch sin cambios, mostrarle 10 fotos de
prueba en pantalla y comprobar que da la misma clase que el sitio en al menos 9.

## Problemas conocidos

- Sin PSRAM, el área de tensores no cabe: usa una ESP32-S3 con PSRAM o una ESP32-CAM.
- Con el paquete esp32 3.x no compila (cambió `camera_config_t`). Usa 2.0.17.
- Si `AllocateTensors` falla, sube `AREA_TENSORES_KB`.
- La iluminación cambia mucho el resultado: luz estable y fondo mate, como en el bote.
