// config.h · ajustes del clasificador Wi-Jean para ESP32
// Revisa la placa y los pines antes de subir el programa.
#pragma once

// ───── 1. Elige tu placa (deja solo una línea sin comentar) ─────
#define PLACA_ESP32S3_EYE      // ESP32-S3-EYE y Freenove ESP32-S3 WROOM CAM (con PSRAM)
// #define PLACA_AI_THINKER    // ESP32-CAM AI-Thinker
// #define PLACA_XIAO_S3       // Seeed XIAO ESP32S3 Sense

// ───── 2. Recorte: el mismo cuadrado que en el sitio ─────
// Centro y lado relativos al cuadro de la cámara (QVGA, 320×240).
// cx y cy van de 0 a 1; el lado es relativo al lado corto (240 px).
#define RECORTE_CX   0.50f
#define RECORTE_CY   0.50f
#define RECORTE_LADO 0.80f

// ───── 3. Red ─────
#define LADO_ENTRADA 96          // la red espera 96×96×3, uint8 de 0 a 255
#define AREA_TENSORES_KB 600     // meta, a medir: el monitor serie imprime lo que usa de verdad
#define PERIODO_MS 200           // ~5 fotos por segundo, como en el sitio

// ───── Pines de la cámara (de camera_pins.h del ejemplo CameraWebServer) ─────
#if defined(PLACA_ESP32S3_EYE)
  #define PWDN_GPIO_NUM  -1
  #define RESET_GPIO_NUM -1
  #define XCLK_GPIO_NUM  15
  #define SIOD_GPIO_NUM  4
  #define SIOC_GPIO_NUM  5
  #define Y9_GPIO_NUM    16
  #define Y8_GPIO_NUM    17
  #define Y7_GPIO_NUM    18
  #define Y6_GPIO_NUM    12
  #define Y5_GPIO_NUM    10
  #define Y4_GPIO_NUM    8
  #define Y3_GPIO_NUM    9
  #define Y2_GPIO_NUM    11
  #define VSYNC_GPIO_NUM 6
  #define HREF_GPIO_NUM  7
  #define PCLK_GPIO_NUM  13
#elif defined(PLACA_AI_THINKER)
  #define PWDN_GPIO_NUM  32
  #define RESET_GPIO_NUM -1
  #define XCLK_GPIO_NUM  0
  #define SIOD_GPIO_NUM  26
  #define SIOC_GPIO_NUM  27
  #define Y9_GPIO_NUM    35
  #define Y8_GPIO_NUM    34
  #define Y7_GPIO_NUM    39
  #define Y6_GPIO_NUM    36
  #define Y5_GPIO_NUM    21
  #define Y4_GPIO_NUM    19
  #define Y3_GPIO_NUM    18
  #define Y2_GPIO_NUM    5
  #define VSYNC_GPIO_NUM 25
  #define HREF_GPIO_NUM  23
  #define PCLK_GPIO_NUM  22
#elif defined(PLACA_XIAO_S3)
  #define PWDN_GPIO_NUM  -1
  #define RESET_GPIO_NUM -1
  #define XCLK_GPIO_NUM  10
  #define SIOD_GPIO_NUM  40
  #define SIOC_GPIO_NUM  39
  #define Y9_GPIO_NUM    48
  #define Y8_GPIO_NUM    11
  #define Y7_GPIO_NUM    12
  #define Y6_GPIO_NUM    14
  #define Y5_GPIO_NUM    16
  #define Y4_GPIO_NUM    18
  #define Y3_GPIO_NUM    17
  #define Y2_GPIO_NUM    15
  #define VSYNC_GPIO_NUM 38
  #define HREF_GPIO_NUM  47
  #define PCLK_GPIO_NUM  13
#else
  #error "Elige una placa en config.h"
#endif
