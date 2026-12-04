# Design System: Wi-Jean
**Fuente de verdad:** `app/globals.css` (`@theme static`). Los componentes solo usan
tokens; ningún color crudo fuera de ese archivo.

## 1. Tono

Producto técnico, limpio y confiable, hecho para que lo vea cualquiera en la feria, no
solo el equipo. Lienzo gris pálido, tarjetas casi blancas con un filete fino y una
sombra suave teñida del mismo gris. El coral de la marca es el **único acento**: botón
principal, estado activo, foco, enlaces y la red animada. Nada de degradados de fondo.

`/presentacion` usa un escenario oscuro (`tema-oscuro`) que reasigna los mismos tokens;
se puede cambiar a claro desde la barra superior.

## 2. Color

| Token | Valor (oklch) | Uso |
| --- | --- | --- |
| `canvas` | 0.967 0.002 265 | Fondo de la página |
| `surface` | 0.993 0.001 265 | Tarjetas, botones base, menús |
| `sunken` | 0.948 0.003 265 | Pistas, pozos, código, celdas vacías |
| `line` / `line-strong` | 0.91 / 0.85 | Filetes, divisores, bordes de controles |
| `ink` | 0.21 0.012 265 | Texto principal (16:1) |
| `ink-soft` | 0.46 | Texto secundario y rótulos (6.5:1) |
| `ink-faint` | 0.56 | Notas cortas (4.6:1 sobre surface) |
| `accent` | 0.65 0.175 33 | Coral: rellenos, gráficos, red |
| `accent-strong` | 0.56 0.17 32 | Relleno del botón principal |
| `accent-ink` | 0.52 0.16 31 | Texto y enlaces en coral (5.4:1) |
| `organic` / `organic-ink` | 0.64 0.15 150 / 0.47 | Clase orgánico |
| `inorganic` / `inorganic-ink` | 0.6 0.13 245 / 0.47 | Clase inorgánico |
| `empty` | 0.64 0.008 265 | Clase vacío |
| `warn` / `warn-ink` | 0.8 0.15 80 / 0.49 | Cuidado: atorado, en duda, sin probar |

Reglas:
- Verde, azul y gris **identifican clases**, nunca decoran. Siempre van con su nombre.
- Sobre rellenos `accent` y `warn` el texto va oscuro en el tema oscuro (el claro no llega a AA).
- Todos los pares texto/fondo pasan WCAG AA (medidos con culori).

## 3. Tipografía

Geist para todo y Geist Mono para cifras de lectura, código, hashes y el monitor serie.
Pesos 400 y 600. Títulos con tracking cerrado y `text-wrap: balance`. Las cifras usan
números tabulares. Los rótulos describen qué es el número o el botón
(«Tiempo por foto», «Aciertos con objetos nuevos», «Ajustar zona de análisis»), en vez de
párrafos de instrucciones.

## 4. Forma

- **Cápsula** para todo lo interactivo: botones, segmentados, interruptores, chips.
- **20 px** (`rounded-tarjeta`) para tarjetas y paneles.
- **12 px** (`rounded-xl`) para pozos, celdas, miniaturas y bloques de código.

Sombras: `shadow-tarjeta` (tarjetas), `shadow-boton` (botones y segmento elegido),
`shadow-flotante` (menús). Todas teñidas del gris del lienzo.

## 5. Componentes

- **Botones** (`components/ui.tsx`): `primario` (relleno coral, uno por vista),
  `base` (superficie con filete; `aria-pressed` lo tiñe de coral) y `fantasma`.
  Tamaños `sm` 36 px, `md` 44 px, `lg` 48 px e `icono` 36×36.
- **Placa:** tarjeta estándar. `CabeceraTarjeta` pone icono, título, detalle y acciones.
- **Segmentado e Interruptor** (`components/controles.tsx`): pista `sunken`; lo elegido
  es una pieza `surface` con sombra; encendido es coral. Navegables con flechas.
- **Barra:** pista hundida con relleno del color de la clase y su valor escrito al lado.
- **TiraCifras:** las tres cifras del modelo en una franja con divisores, cada una con
  su etiqueta «Medido» o «Meta».
- **Video demo** (`components/presentacion/video-demo.tsx`): botón `base` chico en la barra
  de `/presentacion`, fuera del grupo que se esconde, con su tecla (V) dibujada. Abre una
  ventana `surface` con `shadow-flotante` sobre un fondo `negro/70` con desenfoque. Capas:
  ventana `z-40`, botón `z-50` (queda encima para cerrar con el mismo botón).
- **Red neuronal** (`components/presentacion/red-neuronal.tsx`): canvas animado que
  responde a la lectura en vivo; en la portada se alimenta con lecturas simuladas.

## 6. Diseño de página

- Ancho máximo 80 rem (`max-w-7xl`) con márgenes de 16 a 32 px.
- Rejillas de 12 columnas en escritorio que bajan a una sola en el teléfono.
- Barra superior fija con menú desplegable en pantallas angostas.
- Nunca hay desplazamiento horizontal de página (`overflow-x: clip` en `html` y `body`
  como red de seguridad; la causa real se corrige con `min-w-0` y contenedores con
  scroll propio para código y tablas).
- `/presentacion` ocupa la pantalla completa en `lg` y se agranda con la variante
  `alto:` (pantallas de 900 px de alto o más).

## 7. Movimiento

Entradas cortas (`animate-entrar`; `animate-aparecer` y `animate-abrir` para la ventana del video), un latido para lo que está en vivo, la línea de
escaneo del visor y el anillo de la luz de decisión. Todo respeta
`prefers-reduced-motion`: las animaciones se apagan y la red se redibuja sin pulsos.
