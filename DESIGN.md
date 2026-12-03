# Design System: cora
**Project ID:** sin proyecto de Stitch. Fuente de verdad: `app/globals.css` (`@theme`).

## 1. Visual Theme & Atmosphere

Neumorfismo plano y tranquilo. La página entera es una sola lámina de color coral muy
pálido, y cada pieza (paneles, botones, pozos) está hecha del mismo material: no hay
degradados, brillos, bordes ni resplandores. La profundidad sale solo de dos sombras
suaves de una capa cada una, siempre con la misma luz: claridad arriba a la izquierda,
sombra abajo a la derecha. Es una interfaz de demostración para una feria de
mecatrónica: aireada en la portada, más densa en `/demo`, donde se opera en vivo.

El acento coral aparece solo cuando algo está encendido o activo, como relleno plano, y
en detalles pequeños (la etiqueta del botón principal, el anillo de foco).

## 2. Color Palette & Roles

- **Lámina coral pálida** (#ffe8e0) `surface`: fondo de la página y de todos los componentes.
- **Luz cálida casi blanca** (#fffcf9) `shine`: solo en la sombra de arriba a la izquierda.
- **Sombra coral apagada** (#e1a79d, al 55 %) `shade` / `shade-soft`: solo en la sombra de abajo a la derecha y en líneas tenues.
- **Coral vivo** (#f1735c) `accent`: relleno de estados activos (segmento elegido, interruptor encendido, nodo activo, botón encendido) y rampa de la matriz de confusión.
- **Coral profundo** (#ae3e2e) `accent-ink`: texto en color acento (botón principal) y anillo de foco. 5.1:1 sobre la lámina.
- **Tinta sobre acento** (#421c18) `on-accent`: texto encima de un relleno de acento. 5.2:1.
- **Tinta café rojiza** (#62332d) `ink`: títulos, cifras y texto principal. 8.9:1.
- **Tinta suave** (#82564f) `ink-soft`: texto secundario, etiquetas y la clase «vacío». 5.3:1.
- **Verde hoja** (#53be70) `organic`, **azul cielo** (#4fa8e1) `inorganic`: identidad de clase en barras y marcadores. Siempre con su nombre escrito al lado.
- **Ámbar** (#eab532) `warn`: estados de cuidado (objeto atorado, duda, sin probar). Siempre con texto.

## 3. Typography Rules

Geist para todo y Geist Mono para código, hashes y lecturas del puerto serie. Dos pesos:
regular (400) para texto y seminegrita (600) para títulos, cifras y etiquetas de
botones. Títulos grandes con tracking cerrado y `text-wrap: balance`. Las etiquetas de
sección son diminutas, en mayúsculas y con espaciado amplio, en tinta suave. Las cifras
usan números tabulares.

## 4. Component Stylings

* **Botones:** cápsulas de la misma lámina, elevadas con la sombra media. Etiqueta en
  tinta suave; el principal la lleva en coral profundo, sin relleno. Al pasar el cursor
  la sombra crece apenas; al presionar se hunde (sombra interior). Encendido
  (`aria-pressed`) es relleno plano de acento con tinta sobre acento.
* **Paneles:** esquinas muy redondeadas (36 px), lámina plana, sombra grande. Sin borde.
* **Pozos:** video, pantallas, pistas de barras y del deslizador, visor de código y
  listas. Misma lámina con sombra interior; las piezas pequeñas (fichas, zócalos) usan
  la sombra interior corta.
* **Cifras:** tarjetas elevadas planas, número en tinta y etiqueta en tinta suave.
* **Navegación:** pista hundida; la ruta activa es una pieza elevada plana.
* **Interruptores y segmentados:** pista hundida; encendido o elegido es relleno plano
  de acento. La perilla siempre es elevada y neutra.
* **Barras:** pista hundida con relleno plano del color de la clase y su valor escrito al lado.
* **Red de la portada:** nodos como discos pequeños elevados; los activos, círculos
  planos de acento. Conexiones finas y apagadas; las activas, acento con poca opacidad.

## 5. Layout Principles

Una columna de 72 rem como máximo, con márgenes de 16 a 24 px. Paneles en rejillas de
dos columnas que pasan a una sola en pantallas angostas. El espacio entre piezas lo dan
los `gap` de flex y grid. Radios fijos: cápsula para todo lo interactivo, 24 px para
pozos y tarjetas, 36 px para paneles. La regla de oro: lo elevado se sienta en la
lámina o en un pozo, y el color nunca es la única señal.
